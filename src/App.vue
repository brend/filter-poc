<script setup lang="ts">
import { computed, ref } from 'vue'
import FilterBuilder from './components/filter-builder/FilterBuilder.vue'
import { gt } from './i18n'
import type { FieldMeta, FilterGroup, FilterGroupInput } from './types/filter'

const fields: FieldMeta[] = [
  { feature: 'productId', featureName: 'Produkt-ID', featureId: 11 },
  { feature: 'color', featureName: 'Farbe', featureId: 17 },
  { feature: 'brand', featureName: 'Marke', featureId: 23 },
]

const filterModel = ref<FilterGroupInput | null>(null)
const canSave = ref(false)
const savedSnapshot = ref<string | null>(null)

const liveJson = computed(() => {
  return JSON.stringify(filterModel.value, null, 2)
})

const savedAt = ref<string | null>(null)

const onModelUpdate = (value: FilterGroup) => {
  filterModel.value = value
}

const onValidChange = (next: boolean) => {
  canSave.value = next
}

const saveFilter = () => {
  if (!canSave.value) {
    return
  }

  savedSnapshot.value = liveJson.value
  savedAt.value = new Date().toLocaleTimeString()
}

const loadHydrationExample = () => {
  filterModel.value = {
    type: 'group',
    combinator: 'and',
    children: [
      {
        type: 'rule',
        field: fields[0],
        operator: 'startsWith',
        value: '89',
      },
      {
        type: 'group',
        combinator: 'or',
        children: [
          {
            type: 'rule',
            field: fields[1],
            operator: 'equals',
            value: 'blue',
          },
          {
            type: 'rule',
            field: fields[1],
            operator: 'equals',
            value: 'red',
          },
        ],
      },
    ],
  }
}

const resetDraft = () => {
  filterModel.value = null
}
</script>

<template>
  <main class="app-shell">
    <FilterBuilder :model-value="filterModel" :fields="fields" @update:model-value="onModelUpdate" @valid-change="onValidChange" />

    <aside class="output-panel">
      <section class="panel-block">
        <h2>{{ gt('TITLE_INTEGRATION_CONTROLS') }}</h2>
        <div class="button-row">
          <button type="button" class="primary-button" :disabled="!canSave" @click="saveFilter">{{ gt('BUTTON_SAVE_FILTER') }}</button>
          <button type="button" class="secondary-button" @click="loadHydrationExample">{{ gt('BUTTON_LOAD_EXISTING_JSON') }}</button>
          <button type="button" class="ghost-button" @click="resetDraft">{{ gt('BUTTON_RESET_DRAFT') }}</button>
        </div>
        <p class="meta-text">
          {{ gt('TEXT_SAVE_HINT') }}
        </p>
        <p v-if="savedAt" class="meta-text">{{ gt('TEXT_LAST_SAVE_AT') }} {{ savedAt }}</p>
      </section>

      <section class="panel-block">
        <h2>{{ gt('TITLE_LIVE_DRAFT_JSON') }}</h2>
        <pre>{{ liveJson }}</pre>
      </section>

      <section class="panel-block">
        <h2>{{ gt('TITLE_SAVED_SNAPSHOT') }}</h2>
        <pre>{{ savedSnapshot ?? gt('TEXT_NOTHING_SAVED_YET') }}</pre>
      </section>
    </aside>
  </main>
</template>
