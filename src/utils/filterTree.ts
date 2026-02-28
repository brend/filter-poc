import type {
  FieldMeta,
  FilterCombinator,
  FilterGroup,
  FilterGroupInput,
  FilterNode,
  FilterNodeInput,
  FilterOperator,
  FilterRule,
  FilterRuleInput,
  FilterTemplate,
  ValidationResult,
} from '../types/filter'

export const OPERATOR_OPTIONS: Array<{ label: string; value: FilterOperator }> = [
  { label: 'is equal to', value: 'equals' },
  { label: 'starts with', value: 'startsWith' },
  { label: 'contains', value: 'contains' },
  { label: 'is null', value: 'isNull' },
  { label: 'is not null', value: 'isNotNull' },
]

export const COMBINATOR_OPTIONS: Array<{ label: string; value: FilterCombinator }> = [
  { label: 'all', value: 'and' },
  { label: 'any', value: 'or' },
]

const VALUE_OPERATORS = new Set<FilterOperator>(['equals', 'startsWith', 'contains'])

const hasCryptoRandomUuid = () => {
  return typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function'
}

export const createNodeId = () => {
  if (hasCryptoRandomUuid()) {
    return globalThis.crypto.randomUUID()
  }

  return `node_${Math.random().toString(36).slice(2, 11)}`
}

export const operatorRequiresValue = (operator: FilterOperator | null) => {
  return operator !== null && VALUE_OPERATORS.has(operator)
}

export const createRule = (field: FieldMeta | null = null): FilterRule => {
  return {
    type: 'rule',
    id: createNodeId(),
    field,
    operator: null,
    value: null,
  }
}

export const createGroup = (
  combinator: FilterCombinator = 'and',
  children: FilterNode[] = [],
): FilterGroup => {
  return {
    type: 'group',
    id: createNodeId(),
    combinator,
    children,
  }
}

export const cloneNode = (node: FilterNode): FilterNode => {
  if (node.type === 'rule') {
    return {
      ...node,
      field: node.field === null ? null : { ...node.field },
    }
  }

  return {
    ...node,
    children: node.children.map((child) => cloneNode(child)),
  }
}

export const cloneGroup = (group: FilterGroup): FilterGroup => {
  return cloneNode(group) as FilterGroup
}

const isKnownOperator = (value: unknown): value is FilterOperator => {
  return OPERATOR_OPTIONS.some((option) => option.value === value)
}

const isKnownCombinator = (value: unknown): value is FilterCombinator => {
  return COMBINATOR_OPTIONS.some((option) => option.value === value)
}

const findMatchingField = (field: FieldMeta, fields: FieldMeta[]) => {
  return (
    fields.find((candidate) => candidate.featureId === field.featureId) ??
    fields.find((candidate) => candidate.feature === field.feature) ??
    null
  )
}

const resolveField = (field: FieldMeta | null | undefined, fields: FieldMeta[]) => {
  if (!field) {
    return null
  }

  const match = findMatchingField(field, fields)
  if (match) {
    return match
  }

  return {
    feature: field.feature,
    featureName: field.featureName,
    featureId: field.featureId,
  }
}

const normalizeRule = (input: FilterRuleInput, fields: FieldMeta[]): FilterRule => {
  const operator = isKnownOperator(input.operator) ? input.operator : null
  const value = typeof input.value === 'string' ? input.value : input.value === null ? null : null

  return {
    type: 'rule',
    id: input.id ?? createNodeId(),
    field: resolveField(input.field, fields),
    operator,
    value: operatorRequiresValue(operator) ? value : null,
  }
}

const normalizeNode = (input: FilterNodeInput, fields: FieldMeta[]): FilterNode => {
  if (input.type === 'rule') {
    return normalizeRule(input, fields)
  }

  return normalizeGroup(input, fields)
}

export const normalizeGroup = (input: FilterGroupInput, fields: FieldMeta[]): FilterGroup => {
  const children = Array.isArray(input.children)
    ? input.children
        .filter((node): node is FilterNodeInput => !!node && (node.type === 'group' || node.type === 'rule'))
        .map((node) => normalizeNode(node, fields))
    : []

  return {
    type: 'group',
    id: input.id ?? createNodeId(),
    combinator: isKnownCombinator(input.combinator) ? input.combinator : 'and',
    children,
  }
}

export const normalizeRootGroup = (
  input: FilterGroupInput | null | undefined,
  fields: FieldMeta[],
): FilterGroup => {
  if (!input || input.type !== 'group') {
    return createGroup('and', [createRule(fields[0] ?? null)])
  }

  return normalizeGroup(input, fields)
}

const addError = (nodeErrors: Record<string, string[]>, nodeId: string, message: string) => {
  if (!nodeErrors[nodeId]) {
    nodeErrors[nodeId] = []
  }

  nodeErrors[nodeId].push(message)
}

const validateRule = (rule: FilterRule, nodeErrors: Record<string, string[]>) => {
  if (!rule.field) {
    addError(nodeErrors, rule.id, 'Choose a field.')
  }

  if (!rule.operator) {
    addError(nodeErrors, rule.id, 'Choose an operator.')
  }

  if (operatorRequiresValue(rule.operator) && (!rule.value || rule.value.trim().length === 0)) {
    addError(nodeErrors, rule.id, 'Enter a value.')
  }
}

const validateNode = (node: FilterNode, nodeErrors: Record<string, string[]>) => {
  if (node.type === 'rule') {
    validateRule(node, nodeErrors)
    return
  }

  if (node.children.length === 0) {
    addError(nodeErrors, node.id, 'Add at least one condition to this group.')
    return
  }

  node.children.forEach((child) => validateNode(child, nodeErrors))
}

export const validateGroup = (group: FilterGroup): ValidationResult => {
  const nodeErrors: Record<string, string[]> = {}
  validateNode(group, nodeErrors)

  return {
    valid: Object.keys(nodeErrors).length === 0,
    nodeErrors,
  }
}

const findByFeatureHint = (fields: FieldMeta[], hints: string[]) => {
  const loweredHints = hints.map((hint) => hint.toLowerCase())

  return (
    fields.find((field) => {
      const candidate = `${field.feature} ${field.featureName}`.toLowerCase()
      return loweredHints.every((hint) => candidate.includes(hint))
    }) ?? null
  )
}

const createRuleWith = (
  field: FieldMeta | null,
  operator: FilterOperator,
  value: string | null = null,
): FilterRule => {
  return {
    ...createRule(field),
    operator,
    value: operatorRequiresValue(operator) ? value : null,
  }
}

export const FILTER_TEMPLATES: FilterTemplate[] = [
  {
    id: 'empty-group',
    name: 'Blank builder',
    description: 'Start with one empty rule in an AND group.',
    create: (fields) => createGroup('and', [createRule(fields[0] ?? null)]),
  },
  {
    id: 'color-blue-red',
    name: 'Color blue or red',
    description: 'Creates a nested OR group for two color values.',
    create: (fields) => {
      const colorField = findByFeatureHint(fields, ['color']) ?? fields[0] ?? null

      return createGroup('and', [
        createGroup('or', [
          createRuleWith(colorField, 'equals', 'blue'),
          createRuleWith(colorField, 'equals', 'red'),
        ]),
      ])
    },
  },
  {
    id: 'product-id-89',
    name: 'Product ID starts with 89',
    description: 'Adds one rule commonly used for product prefixes.',
    create: (fields) => {
      const productField = findByFeatureHint(fields, ['product', 'id']) ?? fields[0] ?? null

      return createGroup('and', [createRuleWith(productField, 'startsWith', '89')])
    },
  },
]
