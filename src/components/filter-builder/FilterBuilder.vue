<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FilterGroupEditor from './FilterGroupEditor.vue'
import type { FieldMeta, FilterGroup, FilterGroupInput } from '../../types/filter'
import { FILTER_TEMPLATES, cloneGroup, normalizeRootGroup, validateGroup } from '../../utils/filterTree'

const props = withDefaults(
  defineProps<{
    modelValue?: FilterGroupInput | null
    fields: FieldMeta[]
  }>(),
  {
    modelValue: null,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: FilterGroup]
  'valid-change': [value: boolean]
}>()

const draft = ref<FilterGroup>(normalizeRootGroup(props.modelValue, props.fields))
const skipDraftEmit = ref(false)
const lastEmittedValid = ref<boolean | null>(null)

watch(
  () => [props.modelValue, props.fields] as const,
  ([nextModelValue, nextFields]) => {
    skipDraftEmit.value = true
    draft.value = normalizeRootGroup(nextModelValue, nextFields)
  },
  { deep: true, immediate: true },
)

watch(
  draft,
  (nextDraft) => {
    if (skipDraftEmit.value) {
      skipDraftEmit.value = false
      return
    }

    emit('update:modelValue', cloneGroup(nextDraft))
  },
  { deep: true },
)

const validation = computed(() => validateGroup(draft.value))

watch(
  () => validation.value.valid,
  (nextIsValid) => {
    if (lastEmittedValid.value === nextIsValid) {
      return
    }

    lastEmittedValid.value = nextIsValid
    emit('valid-change', nextIsValid)
  },
  { immediate: true },
)

const setDraft = (nextDraft: FilterGroup) => {
  draft.value = nextDraft
}

const applyTemplate = (templateId: string) => {
  const template = FILTER_TEMPLATES.find((item) => item.id === templateId)
  if (!template) {
    return
  }

  setDraft(template.create(props.fields))
}

const validityLabel = computed(() => {
  return validation.value.valid ? 'Ready to save' : 'Incomplete filter'
})
</script>

<template>
  <section class="builder-shell">
    <header class="builder-header">
      <div>
        <h1>Filter Builder</h1>
        <p>Compose nested filters visually and export the predicate tree as JSON.</p>
      </div>
      <div class="status-pill" :class="{ valid: validation.valid, invalid: !validation.valid }">
        {{ validityLabel }}
      </div>
    </header>

    <section class="template-panel">
      <div class="template-title-wrap">
        <h2>Quick templates</h2>
        <p>Start from common filter patterns and then customize.</p>
      </div>
      <div class="template-grid">
        <button
          v-for="template in FILTER_TEMPLATES"
          :key="template.id"
          type="button"
          class="template-card"
          @click="applyTemplate(template.id)"
        >
          <strong>{{ template.name }}</strong>
          <span>{{ template.description }}</span>
        </button>
      </div>
    </section>

    <div v-if="fields.length === 0" class="empty-fields-state">
      Add at least one field in `fields` to start building rules.
    </div>

    <FilterGroupEditor
      v-else
      :group="draft"
      :fields="fields"
      :node-errors="validation.nodeErrors"
      :depth="0"
      :removable="false"
      @update="setDraft"
    />
  </section>
</template>
