'use client'

import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageProvider'

/**
 * Custom not-found page for the frontend.
 * This renders when `notFound()` is called from any page in the (frontend) route group.
 *
 * Customize this component to match your app's design and provide helpful navigation.
 */
export default function NotFound() {
  const { t } = useLanguage()

  return (
    <main className="mx-auto flex min-h-[50vh] max-w-2xl flex-col items-center justify-center px-8 py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">{t('pageNotFound')}</h1>
      <p className="mt-4 text-zinc-600">
        {t('pageNotFoundDescription')}
      </p>
      <Link className="mt-6 font-medium text-blue-600 underline-offset-4 hover:underline" href="/">
        {t('backToHome')}
      </Link>
    </main>
  )
}
