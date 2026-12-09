import { useState, useCallback, useEffect, useMemo } from 'react'
import PropTypes from 'prop-types'
import { LanguageContext } from './languageContextValue'
import {
  DEFAULT_LANGUAGE,
  STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  LANGUAGES,
  getStoredLanguage,
  setStoredLanguage,
  translate,
  translateInline,
} from '../i18n'

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => getStoredLanguage())

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const setLanguage = useCallback((nextLang) => {
    if (!SUPPORTED_LANGUAGES.includes(nextLang)) {
      console.warn(`[LanguageProvider] Unsupported language: "${nextLang}"`)
      return
    }
    setStoredLanguage(nextLang)
    setLanguageState(nextLang)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('castravision:languagechange', { detail: { language: nextLang } }))
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY && e.newValue && SUPPORTED_LANGUAGES.includes(e.newValue)) {
        setLanguageState(e.newValue)
      }
    }
    const handleCustom = (e) => {
      const next = e?.detail?.language
      if (next && SUPPORTED_LANGUAGES.includes(next)) {
        setLanguageState(next)
      }
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('castravision:languagechange', handleCustom)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('castravision:languagechange', handleCustom)
    }
  }, [])

  const t = useCallback(
    (key, params) => {
      return translate(language, key, params, DEFAULT_LANGUAGE)
    },
    [language]
  )

  const tx = useCallback(
    (viText, enText, params) => {
      return translateInline(language, viText, enText, params)
    },
    [language]
  )

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      tx,
      languages: LANGUAGES,
      isVietnamese: language === 'vi',
      isEnglish: language === 'en',
    }),
    [language, setLanguage, t, tx]
  )

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  )
}

LanguageProvider.propTypes = {
  children: PropTypes.node,
}

export default LanguageProvider
