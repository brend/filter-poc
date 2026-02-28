<script setup lang="ts">
import { computed } from 'vue'
import { gt } from '../../i18n'
import type { UiTextKey } from '../../i18n/uiTextKeys'
import FilterRuleEditor from './FilterRuleEditor.vue'
import type { FieldMeta, FilterGroup, FilterNode, FilterRule } from '../../types/filter'
import { COMBINATOR_OPTIONS, createGroup, createRule } from '../../utils/filterTree'

defineOptions({
  name: 'FilterGroupEditor',
})

const props = defineProps<{
  group: FilterGroup
  fields: FieldMeta[]
  nodeErrors: Record<string, UiTextKey[]>
  depth: number
  removable: boolean
}>()

const emit = defineEmits<{
  update: [group: FilterGroup]
  remove: []
}>()

const groupErrors = computed(() => props.nodeErrors[props.group.id] ?? [])

const combinatorModel = computed({
  get: () => props.group.combinator,
  set: (nextCombinator: string) => {
    if (nextCombinator !== 'and' && nextCombinator !== 'or') {
      return
    }

    emit('update', {
      ...props.group,
      combinator: nextCombinator,
    })
  },
})

const updateChildren = (children: FilterNode[]) => {
  emit('update', {
    ...props.group,
    children,
  })
}

const updateChild = (childId: string, nextNode: FilterNode) => {
  updateChildren(props.group.children.map((child) => (child.id === childId ? nextNode : child)))
}

const removeChild = (childId: string) => {
  updateChildren(props.group.children.filter((child) => child.id !== childId))
}

const addRule = () => {
  updateChildren([...props.group.children, createRule(props.fields[0] ?? null)])
}

const addGroup = () => {
  updateChildren([...props.group.children, createGroup('and', [createRule(props.fields[0] ?? null)])])
}

const isRule = (node: FilterNode): node is FilterRule => {
  return node.type === 'rule'
}

const toGroup = (node: FilterNode) => {
  return node as FilterGroup
}
</script>

<template>
  <section class="group-card" :style="{ '--depth': String(depth) }">
    <div class="group-header">
      <div class="group-title-wrap">
        <span class="group-title">{{ gt('LABEL_GROUP_MATCHES_PREFIX') }}</span>
        <label class="sr-only" :for="`combinator-${group.id}`">{{ gt('LABEL_COMBINATOR') }}</label>
        <select :id="`combinator-${group.id}`" v-model="combinatorModel" class="combinator-select">
          <option v-for="combinator in COMBINATOR_OPTIONS" :key="combinator.value" :value="combinator.value">
            {{ gt(combinator.labelKey) }}
          </option>
        </select>
        <span class="group-title">{{ gt('LABEL_GROUP_MATCHES_SUFFIX') }}</span>
      </div>

      <button v-if="removable" type="button" class="group-remove" @click="emit('remove')">
        {{ gt('BUTTON_REMOVE_GROUP') }}
      </button>
    </div>

    <ul v-if="groupErrors.length > 0" class="error-list">
      <li v-for="error in groupErrors" :key="error">{{ gt(error) }}</li>
    </ul>

    <div class="group-children">
      <template v-for="child in group.children" :key="child.id">
        <FilterRuleEditor
          v-if="isRule(child)"
          :rule="child"
          :fields="fields"
          :errors="nodeErrors[child.id] ?? []"
          @update="updateChild(child.id, $event)"
          @remove="removeChild(child.id)"
        />

        <FilterGroupEditor
          v-else
          :group="toGroup(child)"
          :fields="fields"
          :node-errors="nodeErrors"
          :depth="depth + 1"
          :removable="true"
          @update="updateChild(child.id, $event)"
          @remove="removeChild(child.id)"
        />
      </template>
    </div>

    <div class="group-actions">
      <button type="button" class="secondary-action" @click="addRule">{{ gt('BUTTON_ADD_RULE') }}</button>
      <button type="button" class="secondary-action" @click="addGroup">{{ gt('BUTTON_ADD_GROUP') }}</button>
    </div>
  </section>
</template>
