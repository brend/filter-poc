<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18nUi } from '../../i18n'
import type { SupportedLanguage } from '../../i18n'
import FilterGroupEditor from './FilterGroupEditor.vue'
import type { FieldMeta, FilterGroup, FilterGroupInput } from '../../types/filter'
import { FILTER_TEMPLATES, cloneGroup, moveRuleToGroup, normalizeRootGroup, validateGroup } from '../../utils/filterTree'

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

const { gt, language, setLanguage, languageOptions } = useI18nUi()

const selectedLanguage = computed({
  get: () => language.value,
  set: (nextLanguage: SupportedLanguage) => {
    setLanguage(nextLanguage)
  },
})

const draft = ref<FilterGroup>(normalizeRootGroup(props.modelValue, props.fields))
const skipDraftEmit = ref(false)
const lastEmittedValid = ref<boolean | null>(null)
const draggedRuleId = ref<string | null>(null)
const dropTargetGroupId = ref<string | null>(null)
const dropTargetIndex = ref<number | null>(null)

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

const onRuleDragStart = (ruleId: string) => {
  draggedRuleId.value = ruleId
}

const onRuleDragEnd = () => {
  draggedRuleId.value = null
  dropTargetGroupId.value = null
  dropTargetIndex.value = null
}

const onDragOverInsertPosition = (groupId: string, index: number) => {
  if (!draggedRuleId.value) {
    return
  }

  dropTargetGroupId.value = groupId
  dropTargetIndex.value = index
}

const onDropRuleToPosition = (groupId: string, index: number) => {
  if (!draggedRuleId.value) {
    return
  }

  setDraft(moveRuleToGroup(draft.value, draggedRuleId.value, groupId, index))
  onRuleDragEnd()
}

const validityLabel = computed(() => {
  return validation.value.valid ? gt('STATUS_READY_TO_SAVE') : gt('STATUS_INCOMPLETE_FILTER')
})
</script>

<template>
  <section class="builder-shell">
    <header class="builder-header">
      <div>
        <h1>{{ gt('TITLE_FILTER_BUILDER') }}</h1>
        <p>{{ gt('DESCRIPTION_FILTER_BUILDER') }}</p>
      </div>

      <div class="builder-header-side">
        <label class="language-select-wrap">
          <span>{{ gt('LABEL_LANGUAGE') }}</span>
          <select v-model="selectedLanguage" class="language-select">
            <option v-for="option in languageOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>

        <div class="status-pill" :class="{ valid: validation.valid, invalid: !validation.valid }">
          {{ validityLabel }}
        </div>
      </div>
    </header>

    <section class="template-panel">
      <div class="template-title-wrap">
        <h2>{{ gt('TITLE_QUICK_TEMPLATES') }}</h2>
        <p>{{ gt('DESCRIPTION_QUICK_TEMPLATES') }}</p>
      </div>
      <div class="template-grid">
        <button
          v-for="template in FILTER_TEMPLATES"
          :key="template.id"
          type="button"
          class="template-card"
          @click="applyTemplate(template.id)"
        >
          <strong>{{ gt(template.nameKey) }}</strong>
          <span>{{ gt(template.descriptionKey) }}</span>
        </button>
      </div>
    </section>

    <div v-if="fields.length === 0" class="empty-fields-state">
      {{ gt('EMPTY_FIELDS_STATE') }}
    </div>

    <FilterGroupEditor
      v-else
      :group="draft"
      :fields="fields"
      :node-errors="validation.nodeErrors"
      :depth="0"
      :removable="false"
      :dragged-rule-id="draggedRuleId"
      :drop-target-group-id="dropTargetGroupId"
      :drop-target-index="dropTargetIndex"
      @update="setDraft"
      @start-rule-drag="onRuleDragStart"
      @end-rule-drag="onRuleDragEnd"
      @drag-over-insert-position="onDragOverInsertPosition"
      @drop-rule-to-position="onDropRuleToPosition"
    />
  </section>
</template>
