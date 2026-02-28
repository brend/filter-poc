import { computed, ref } from 'vue'
import de from './de.json'
import en from './en.json'
import type { UiTextKey } from './uiTextKeys'

export type SupportedLanguage = 'en' | 'de'

const dictionaries: Record<SupportedLanguage, Record<UiTextKey, string>> = {
  en,
  de,
}

const language = ref<SupportedLanguage>('en')

export const gt = (key: UiTextKey) => {
  return dictionaries[language.value][key] ?? key
}

export const useI18nUi = () => {
  const setLanguage = (nextLanguage: SupportedLanguage) => {
    language.value = nextLanguage
  }

  const languageOptions = computed(() => [
    { value: 'en' as const, label: gt('LANGUAGE_ENGLISH') },
    { value: 'de' as const, label: gt('LANGUAGE_GERMAN') },
  ])

  return {
    gt,
    language,
    setLanguage,
    languageOptions,
  }
}
