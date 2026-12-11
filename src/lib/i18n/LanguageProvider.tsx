
'use client'

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { translations, type Language } from './translations'

type LanguageContextType = {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: string) => string
}

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
)

export function LanguageProvider({
  children,
  localizeDefaultDescription = false,
}: {
  children: ReactNode
  localizeDefaultDescription?: boolean
}) {
  const [language, setLanguage] = useState<Language>('en')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const savedLanguage = localStorage.getItem('cropfit-language')

    if (savedLanguage === 'en' || savedLanguage === 'ceb' || savedLanguage === 'tl') {
      setLanguage(savedLanguage)
    }

    setReady(true)
  }, [])

  useEffect(() => {
    if (ready) {
      localStorage.setItem('cropfit-language', language)
      document.documentElement.lang = language
    }
  }, [language, ready])

  useEffect(() => {
    if (!ready || !localizeDefaultDescription) return

    document
      .querySelectorAll<HTMLMetaElement>(
        'meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]',
      )
      .forEach((meta) => {
        meta.content = translations[language].metadataDescription
      })
  }, [language, ready, localizeDefaultDescription])

  const t = (key: string) => translations[language][key] ?? key

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const context = useContext(LanguageContext)

  if (!context) {
    throw new Error('useLanguage must be used inside LanguageProvider')
  }

  return context
}

export function SkipToContent() {
  const { t } = useLanguage()

  return (
    <a className="figma-bypass-link" href="#root">
      {t('skipToContent')}
    </a>
  )
}
