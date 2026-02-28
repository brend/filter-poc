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
import type { UiTextKey } from '../i18n/uiTextKeys'

export const OPERATOR_OPTIONS: Array<{ labelKey: UiTextKey; value: FilterOperator }> = [
  { labelKey: 'OPERATOR_EQUALS', value: 'equals' },
  { labelKey: 'OPERATOR_STARTS_WITH', value: 'startsWith' },
  { labelKey: 'OPERATOR_CONTAINS', value: 'contains' },
  { labelKey: 'OPERATOR_IS_NULL', value: 'isNull' },
  { labelKey: 'OPERATOR_IS_NOT_NULL', value: 'isNotNull' },
]

export const COMBINATOR_OPTIONS: Array<{ labelKey: UiTextKey; value: FilterCombinator }> = [
  { labelKey: 'COMBINATOR_ALL', value: 'and' },
  { labelKey: 'COMBINATOR_ANY', value: 'or' },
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

const removeRuleById = (
  group: FilterGroup,
  ruleId: string,
): {
  group: FilterGroup
  removedRule: FilterRule | null
  sourceGroupId: string | null
  sourceIndex: number | null
} => {
  let removedRule: FilterRule | null = null
  let sourceGroupId: string | null = null
  let sourceIndex: number | null = null
  const nextChildren: FilterNode[] = []

  for (const [index, child] of group.children.entries()) {
    if (!removedRule && child.type === 'rule' && child.id === ruleId) {
      removedRule = child
      sourceGroupId = group.id
      sourceIndex = index
      continue
    }

    if (!removedRule && child.type === 'group') {
      const next = removeRuleById(child, ruleId)
      if (next.removedRule) {
        removedRule = next.removedRule
        sourceGroupId = next.sourceGroupId
        sourceIndex = next.sourceIndex
      }
      nextChildren.push(next.group)
      continue
    }

    nextChildren.push(child)
  }

  return {
    group: {
      ...group,
      children: nextChildren,
    },
    removedRule,
    sourceGroupId,
    sourceIndex,
  }
}

const insertRuleIntoGroup = (
  group: FilterGroup,
  targetGroupId: string,
  rule: FilterRule,
  targetIndex: number,
): { group: FilterGroup; inserted: boolean } => {
  if (group.id === targetGroupId) {
    const nextIndex = Math.max(0, Math.min(targetIndex, group.children.length))
    const nextChildren = [...group.children]
    nextChildren.splice(nextIndex, 0, rule)

    return {
      group: {
        ...group,
        children: nextChildren,
      },
      inserted: true,
    }
  }

  let inserted = false
  const nextChildren = group.children.map((child) => {
    if (inserted || child.type === 'rule') {
      return child
    }

    const next = insertRuleIntoGroup(child, targetGroupId, rule, targetIndex)
    if (next.inserted) {
      inserted = true
    }
    return next.group
  })

  return {
    group: {
      ...group,
      children: nextChildren,
    },
    inserted,
  }
}

export const moveRuleToGroup = (
  root: FilterGroup,
  ruleId: string,
  targetGroupId: string,
  targetIndex?: number,
): FilterGroup => {
  if (!ruleId || !targetGroupId) {
    return root
  }

  const removal = removeRuleById(root, ruleId)
  if (!removal.removedRule) {
    return root
  }

  const fallbackTargetIndex = Number.MAX_SAFE_INTEGER
  const requestedTargetIndex = Number.isInteger(targetIndex) ? (targetIndex as number) : fallbackTargetIndex

  let adjustedTargetIndex = requestedTargetIndex
  if (
    removal.sourceGroupId === targetGroupId &&
    removal.sourceIndex !== null &&
    removal.sourceIndex < requestedTargetIndex
  ) {
    adjustedTargetIndex = requestedTargetIndex - 1
  }

  const insertion = insertRuleIntoGroup(removal.group, targetGroupId, removal.removedRule, adjustedTargetIndex)
  if (!insertion.inserted) {
    return root
  }

  return insertion.group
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

const addError = (nodeErrors: Record<string, UiTextKey[]>, nodeId: string, messageKey: UiTextKey) => {
  if (!nodeErrors[nodeId]) {
    nodeErrors[nodeId] = []
  }

  nodeErrors[nodeId].push(messageKey)
}

const validateRule = (rule: FilterRule, nodeErrors: Record<string, UiTextKey[]>) => {
  if (!rule.field) {
    addError(nodeErrors, rule.id, 'ERROR_CHOOSE_FIELD')
  }

  if (!rule.operator) {
    addError(nodeErrors, rule.id, 'ERROR_CHOOSE_OPERATOR')
  }

  if (operatorRequiresValue(rule.operator) && (!rule.value || rule.value.trim().length === 0)) {
    addError(nodeErrors, rule.id, 'ERROR_ENTER_VALUE')
  }
}

const validateNode = (node: FilterNode, nodeErrors: Record<string, UiTextKey[]>) => {
  if (node.type === 'rule') {
    validateRule(node, nodeErrors)
    return
  }

  if (node.children.length === 0) {
    addError(nodeErrors, node.id, 'ERROR_GROUP_NEEDS_CONDITION')
    return
  }

  node.children.forEach((child) => validateNode(child, nodeErrors))
}

export const validateGroup = (group: FilterGroup): ValidationResult => {
  const nodeErrors: Record<string, UiTextKey[]> = {}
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
    nameKey: 'TEMPLATE_BLANK_NAME',
    descriptionKey: 'TEMPLATE_BLANK_DESCRIPTION',
    create: (fields) => createGroup('and', [createRule(fields[0] ?? null)]),
  },
  {
    id: 'color-blue-red',
    nameKey: 'TEMPLATE_COLOR_NAME',
    descriptionKey: 'TEMPLATE_COLOR_DESCRIPTION',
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
    nameKey: 'TEMPLATE_PRODUCT_ID_NAME',
    descriptionKey: 'TEMPLATE_PRODUCT_ID_DESCRIPTION',
    create: (fields) => {
      const productField = findByFeatureHint(fields, ['product', 'id']) ?? fields[0] ?? null

      return createGroup('and', [createRuleWith(productField, 'startsWith', '89')])
    },
  },
]
