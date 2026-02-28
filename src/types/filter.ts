import type { UiTextKey } from '../i18n/uiTextKeys'

export type FilterOperator = 'equals' | 'startsWith' | 'contains' | 'isNull' | 'isNotNull'

export type FilterCombinator = 'and' | 'or'

export type FieldMeta = {
  feature: string
  featureName: string
  featureId: number
}

export type FilterRule = {
  type: 'rule'
  id: string
  field: FieldMeta | null
  operator: FilterOperator | null
  value: string | null
}

export type FilterGroup = {
  type: 'group'
  id: string
  combinator: FilterCombinator
  children: FilterNode[]
}

export type FilterNode = FilterGroup | FilterRule

export type FilterRuleInput = {
  type: 'rule'
  id?: string
  field?: FieldMeta | null
  operator?: FilterOperator | null
  value?: string | null
}

export type FilterGroupInput = {
  type: 'group'
  id?: string
  combinator?: FilterCombinator
  children?: FilterNodeInput[]
}

export type FilterNodeInput = FilterGroupInput | FilterRuleInput

export type ValidationResult = {
  valid: boolean
  nodeErrors: Record<string, UiTextKey[]>
}

export type FilterTemplate = {
  id: string
  nameKey: UiTextKey
  descriptionKey: UiTextKey
  create: (fields: FieldMeta[]) => FilterGroup
}
