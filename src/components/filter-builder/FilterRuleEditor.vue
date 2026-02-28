<script setup lang="ts">
import { computed } from 'vue'
import { gt } from '../../i18n'
import type { UiTextKey } from '../../i18n/uiTextKeys'
import type { FieldMeta, FilterRule } from '../../types/filter'
import { OPERATOR_OPTIONS, operatorRequiresValue } from '../../utils/filterTree'

const props = defineProps<{
  rule: FilterRule
  fields: FieldMeta[]
  errors: UiTextKey[]
}>()

const emit = defineEmits<{
  update: [rule: FilterRule]
  remove: []
  'drag-start': [ruleId: string]
  'drag-end': []
}>()

const selectedField = computed({
  get: () => (props.rule.field ? String(props.rule.field.featureId) : ''),
  set: (featureId: string) => {
    const nextField = props.fields.find((field) => String(field.featureId) === featureId) ?? null
    emit('update', {
      ...props.rule,
      field: nextField,
    })
  },
})

const selectedOperator = computed({
  get: () => props.rule.operator ?? '',
  set: (operator: string) => {
    const nextOperator = OPERATOR_OPTIONS.find((candidate) => candidate.value === operator)?.value ?? null

    emit('update', {
      ...props.rule,
      operator: nextOperator,
      value: operatorRequiresValue(nextOperator) ? props.rule.value ?? '' : null,
    })
  },
})

const valueModel = computed({
  get: () => props.rule.value ?? '',
  set: (value: string) => {
    emit('update', {
      ...props.rule,
      value: value.length === 0 ? null : value,
    })
  },
})

const showValueInput = computed(() => operatorRequiresValue(props.rule.operator))

const setRuleDragData = (dataTransfer: DataTransfer | null) => {
  if (!dataTransfer) {
    return
  }

  dataTransfer.setData('text/plain', props.rule.id)
  dataTransfer.setData('text', props.rule.id)
  dataTransfer.setData('Text', props.rule.id)
  dataTransfer.setData('application/x-filter-rule-id', props.rule.id)
  dataTransfer.effectAllowed = 'move'
}

const onDragStart = (event: DragEvent) => {
  setRuleDragData(event.dataTransfer)
  emit('drag-start', props.rule.id)
}

const onDragEnd = () => {
  emit('drag-end')
}
</script>

<template>
  <div
    class="rule-card"
    :class="{ 'has-errors': errors.length > 0 }"
    draggable="true"
    @dragstart="onDragStart"
    @dragend="onDragEnd"
  >
    <div class="rule-content">
      <div
        class="rule-grip"
        aria-hidden="true"
        draggable="true"
      ></div>

      <div class="rule-row">
        <label class="sr-only" :for="`field-${rule.id}`">{{ gt('LABEL_FIELD') }}</label>
        <select :id="`field-${rule.id}`" v-model="selectedField" class="control control-field">
          <option value="">{{ gt('PLACEHOLDER_SELECT_FIELD') }}</option>
          <option v-for="field in fields" :key="field.featureId" :value="String(field.featureId)">
            {{ field.featureName }}
          </option>
        </select>

        <label class="sr-only" :for="`operator-${rule.id}`">{{ gt('LABEL_OPERATOR') }}</label>
        <select :id="`operator-${rule.id}`" v-model="selectedOperator" class="control control-operator">
          <option value="">{{ gt('PLACEHOLDER_SELECT_OPERATOR') }}</option>
          <option v-for="operator in OPERATOR_OPTIONS" :key="operator.value" :value="operator.value">
            {{ gt(operator.labelKey) }}
          </option>
        </select>

        <label v-if="showValueInput" class="sr-only" :for="`value-${rule.id}`">{{ gt('LABEL_VALUE') }}</label>
        <input
          v-if="showValueInput"
          :id="`value-${rule.id}`"
          v-model="valueModel"
          type="text"
          class="control control-value"
          :placeholder="gt('PLACEHOLDER_ENTER_VALUE')"
        />
        <div v-else class="null-value-state">{{ gt('LABEL_NO_VALUE_NEEDED') }}</div>

        <button type="button" class="rule-remove" @click="emit('remove')">{{ gt('BUTTON_REMOVE_RULE') }}</button>
      </div>
    </div>

    <ul v-if="errors.length > 0" class="error-list">
      <li v-for="error in errors" :key="error">{{ gt(error) }}</li>
    </ul>
  </div>
</template>
