<script setup lang="ts">
import { computed } from 'vue'
import type { FieldMeta, FilterRule } from '../../types/filter'
import { OPERATOR_OPTIONS, operatorRequiresValue } from '../../utils/filterTree'

const props = defineProps<{
  rule: FilterRule
  fields: FieldMeta[]
  errors: string[]
}>()

const emit = defineEmits<{
  update: [rule: FilterRule]
  remove: []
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
</script>

<template>
  <div class="rule-card" :class="{ 'has-errors': errors.length > 0 }">
    <div class="rule-row">
      <label class="sr-only" :for="`field-${rule.id}`">Field</label>
      <select :id="`field-${rule.id}`" v-model="selectedField" class="control control-field">
        <option value="">Select field</option>
        <option v-for="field in fields" :key="field.featureId" :value="String(field.featureId)">
          {{ field.featureName }}
        </option>
      </select>

      <label class="sr-only" :for="`operator-${rule.id}`">Operator</label>
      <select :id="`operator-${rule.id}`" v-model="selectedOperator" class="control control-operator">
        <option value="">Select operator</option>
        <option v-for="operator in OPERATOR_OPTIONS" :key="operator.value" :value="operator.value">
          {{ operator.label }}
        </option>
      </select>

      <label v-if="showValueInput" class="sr-only" :for="`value-${rule.id}`">Value</label>
      <input
        v-if="showValueInput"
        :id="`value-${rule.id}`"
        v-model="valueModel"
        type="text"
        class="control control-value"
        placeholder="Enter value"
      />
      <div v-else class="null-value-state">No value needed</div>

      <button type="button" class="rule-remove" @click="emit('remove')">Remove</button>
    </div>

    <ul v-if="errors.length > 0" class="error-list">
      <li v-for="error in errors" :key="error">{{ error }}</li>
    </ul>
  </div>
</template>
