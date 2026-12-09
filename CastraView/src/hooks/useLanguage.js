import { useContext } from 'react'
import { LanguageContext } from '../contexts/languageContextValue'
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  SUPPORTED_LANGUAGES,
  getStoredLanguage,
  setStoredLanguage,
  translate,
  translateInline,
} from '../i18n'

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (context) {
    return context
  }
  const lang = getStoredLanguage()
  return {
    language: lang,
    setLanguage: (nextLang) => {
      if (!SUPPORTED_LANGUAGES.includes(nextLang)) return
      setStoredLanguage(nextLang)
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('castravision:languagechange', { detail: { language: nextLang } }))
      }
    },
    t: (key, params) => translate(lang, key, params, DEFAULT_LANGUAGE),
    tx: (viText, enText, params) => translateInline(lang, viText, enText, params),
    languages: LANGUAGES,
    isVietnamese: lang === 'vi',
    isEnglish: lang === 'en',
  }
}

export default useLanguage
