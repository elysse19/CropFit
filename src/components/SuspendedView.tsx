'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { logoutAction } from '@/app/(frontend)/auth-actions'
import { useLanguage } from '@/lib/i18n/LanguageProvider'

export function SuspendedView({ name, email }: { name: string; email: string }) {
  const { t } = useLanguage()
  const [pending, startTransition] = useTransition()
  const router = useRouter()
  const logout = () =>
    startTransition(async () => {
      await logoutAction()
      router.push('/')
      router.refresh()
    })

  return (
    <main className="grid min-h-screen place-items-center bg-[#FAF8F5] px-5 py-12">
      <div className="w-full max-w-[620px] overflow-hidden rounded-2xl border border-[#DECBA7] bg-white shadow-[0_24px_70px_rgba(92,64,51,.12)]">
        <div className="h-2 bg-[linear-gradient(90deg,#5C4033,#D29A35)]" />
        <div className="p-7 sm:p-10">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-[#FFF0CF] text-xl font-bold text-[#986315]">
              !
            </span>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#A16B1E]">
                {t('accountNotice')}
              </p>
              <h1 className="mt-1 font-serif text-3xl text-[#5C4033]">{t('accountSuspended')}</h1>
            </div>
          </div>
          <p className="mt-6 text-sm leading-7 text-[#70665E]">
            {t('suspendedGreeting')} {name}, <b>{email}</b> {t('suspendedAccountMessage')}
          </p>
          <div className="mt-6 rounded-xl border border-[#E8D8B9] bg-[#FFF9EC] p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#8A5A16]">
              {t('whatToDoNext')}
            </p>
            <p className="mt-2 text-xs leading-6 text-[#77634B]">
              {t('suspendedSupportMessage')}
            </p>
          </div>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="mailto:support@cropfit.ph" className="auth-primary flex-1 text-center">
              {t('contactSupport')}
            </a>
            <button disabled={pending} onClick={logout} className="auth-secondary flex-1">
              {pending ? t('loggingOut') : t('logout')}
            </button>
          </div>
        </div>
      </div>
    </main>
  )
}
