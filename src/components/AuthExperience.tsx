//Login and registration interface

'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useState, useTransition } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageProvider'
import { translateServerMessage } from '@/lib/i18n/translations'
import {
  loginAction,
  signupAction,
  type AuthState,
} from '@/app/(frontend)/auth-actions'

const initialState: AuthState = { ok: false }

function BrandMark({ dark = false }: { dark?: boolean }) {
  return (
    <Link
      href="/"
      className={`inline-flex items-center gap-2.5 ${dark ? 'text-[#4D352B]' : 'text-white'}`}
    >
      <span className="grid size-10 place-items-center rounded-xl bg-[#E9B84A] text-[#2D5A27] shadow-sm">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        >
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 18 2 18 2s2 8-2.2 12.3C14.5 15.7 12.8 16.2 11 16" />
          <path d="M2 21c0-3 1.8-5.2 5.3-6.8" />
        </svg>
      </span>
      <span className="text-2xl font-extrabold tracking-tight">CropFit</span>
    </Link>
  )
}

function LanguageSelect() {
  const { language, setLanguage, t } = useLanguage()

  return (
    <label className="text-xs font-semibold text-[#6A5D54]">
      <span className="sr-only">{t('selectLanguage')}</span>
      <select
        value={language}
        onChange={(event) => setLanguage(event.target.value as typeof language)}
        aria-label={t('selectLanguage')}
        className="rounded-lg border border-[#DED6CD] bg-white px-3 py-2 outline-none"
      >
        <option value="en">English</option>
        <option value="ceb">Cebuano</option>
        <option value="tl">Tagalog</option>
      </select>
    </label>
  )
}

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
      {!open && <path d="m4 4 16 16" />}
    </svg>
  )
}

export function LoginView() {
  const { t } = useLanguage()
  const [showPassword, setShowPassword] = useState(false)
  const [state, action, pending] = useActionState(loginAction, initialState)
  const router = useRouter()

  useEffect(() => {
    if (state.ok) {
      router.push('/dashboard')
      router.refresh()
    }
  }, [router, state.ok])

  return (
    <main className="grid min-h-screen bg-[#FAF8F5] lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#34552F] lg:flex lg:flex-col lg:justify-between">
        <img
          src="https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1600&q=88"
          alt={t('farmerFieldImageAlt')}
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(38,54,29,.86),rgba(45,90,39,.45)_55%,rgba(40,29,22,.25))]" />
        <div className="relative z-10 p-10 xl:p-14">
          <BrandMark />
        </div>
        <div className="relative z-10 max-w-2xl p-10 pb-16 xl:p-14 xl:pb-20">
          <span className="mb-6 block h-1 w-14 rounded-full bg-[#E9B84A]" />
          <h1 className="font-serif text-5xl leading-[1.08] text-white xl:text-6xl">
            {t('connectingHarvests')}
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-white/75">
            {t('fairPrices')}
          </p>
          <div className="mt-10 flex items-center gap-7 border-t border-white/20 pt-6 text-white/80">
            <div>
              <b className="block text-2xl text-white">{t('post')}</b>
              <span className="text-[10px] uppercase tracking-widest">{t('sellersListCrops')}</span>
            </div>
            <div className="h-9 w-px bg-white/20" />
            <div>
              <b className="block text-2xl text-white">{t('match')}</b>
              <span className="text-[10px] uppercase tracking-widest">{t('buyersSeeMatches')}</span>
            </div>
            <div className="h-9 w-px bg-white/20" />
            <div>
              <b className="block text-2xl text-white">{t('connect')}</b>
              <span className="text-[10px] uppercase tracking-widest">{t('contactSellers')}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[480px]">
          <div className="mb-9 lg:hidden">
            <BrandMark dark />
          </div>

          <div className="mb-5 flex justify-end">
            <LanguageSelect />
          </div>

          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-[#6B8C61]">
            {t('welcomeBack')}
          </p>

          <h2 className="mt-2 font-serif text-4xl text-[#4D352B]">{t('signInToCropFit')}</h2>

          <p className="mt-2 text-sm leading-6 text-[#7C7269]">
            {t('accessYourAccount')}
          </p>

          <form action={action} className="mt-8 space-y-4">
            <label className="auth-label">
              <span>{t('emailAddress')}</span>
              <input
                name="email"
                type="email"
                required
                placeholder={t('emailPlaceholder')}
                autoComplete="email"
              />
            </label>

            <label className="auth-label">
              <span>{t('password')}</span>
              <div className="relative">
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder={t('enterPassword')}
                  autoComplete="current-password"
                  className="pr-12!"
                />
                <button
                  type="button"
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8B8178]"
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
            </label>

          
            {state.error && (
              <p className="rounded-xl border border-[#E8C9C0] bg-[#FAECE8] p-3 text-xs text-[#8E4034]">
                {translateServerMessage(state.error, t)}
              </p>
            )}

            <button disabled={pending} className="auth-primary w-full">
              {pending ? t('signingIn') : t('signIn')}
              <span>→</span>
            </button>
          </form>

          <p className="mt-7 text-center text-xs text-[#7C7269]">
            {t('newToCropFit')}{' '}
            <Link href="/signup" className="font-extrabold text-[#2D5A27] hover:underline">
              {t('createYourAccount')}
            </Link>
          </p>
        </div>
      </section>
    </main>
  )
}

type Role = 'SELLER' | 'BUYER'

export function SignupView() {
  const { t } = useLanguage()
  const [step, setStep] = useState(1)
  const [roles, setRoles] = useState<Role[]>([])
  const [sellerType, setSellerType] = useState('FARMER')
  const [buyerType, setBuyerType] = useState('BUSINESS')
  const [form, setForm] = useState<Record<string, string>>({})
  const [state, setState] = useState<AuthState>(initialState)
  const [pending, startTransition] = useTransition()
  const router = useRouter()
  const totalSteps = 1 + Number(roles.includes('SELLER')) + Number(roles.includes('BUYER'))

  const set = (key: string, value: string) =>
    setForm((current) => ({ ...current, [key]: value }))

  const chooseRole = (value: 'SELLER' | 'BUYER' | 'BOTH') =>
    setRoles(value === 'BOTH' ? ['SELLER', 'BUYER'] : [value])

  const activeProfile = step === 2 && roles.includes('SELLER') ? 'SELLER' : 'BUYER'

  const next = () => {
    if (
      step === 1 &&
      (!form.fullName || !form.email || !form.phone || !form.password || !roles.length)
    ) {
      setState({ ok: false, error: 'Complete your account details and choose a role.' })
      return
    }

    setState(initialState)
    setStep((current) => Math.min(totalSteps, current + 1))
  }

  const submit = () =>
    startTransition(async () => {
      const result = await signupAction({ ...form, roles, sellerType, buyerType })
      setState(result)

      if (result.fieldErrors) {
        setStep(1)
      }

      if (result.ok) {
        router.push('/dashboard')
        router.refresh()
      }
    })

  return (
    <main className="min-h-screen bg-[#FAF8F5]">
      <header className="border-b border-[#E6DFD5] bg-white/80 px-5 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between">
          <BrandMark dark />
          <div className="flex items-center gap-4">
            <LanguageSelect />
            <p className="text-xs text-[#7D736B]">
              {t('alreadyHaveAccount')}{' '}
              <Link href="/" className="font-bold text-[#2D5A27]">
                {t('signIn')}
              </Link>
            </p>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1100px] gap-10 px-5 py-10 lg:grid-cols-[280px_1fr] lg:py-14">
        <aside>
          <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#6D8D62]">
            {t('joinNetwork')}
          </p>

          <h1 className="mt-3 font-serif text-4xl leading-tight text-[#4D352B]">
            {t('growLocalOpportunities')}
          </h1>

          <p className="mt-4 text-sm leading-6 text-[#7C7269]">
            {t('setupOneAccount')}
          </p>

          <div className="mt-8 space-y-4">
            {[
              t('accountAndRole'),
              ...(roles.includes('SELLER') ? [t('sellerProfile')] : []),
              ...(roles.includes('BUYER') ? [t('buyerProfile')] : []),
            ].map((label, i) => (
              <div
                key={label}
                className={`flex items-center gap-3 ${step >= i + 1 ? 'text-[#2D5A27]' : 'text-[#A79D94]'}`}
              >
                <span
                  className={`grid size-8 place-items-center rounded-full border text-[10px] font-extrabold ${step > i + 1 ? 'border-[#2D5A27] bg-[#2D5A27] text-white' : step === i + 1 ? 'border-[#2D5A27] bg-[#EAF2E7]' : 'border-[#D8D0C7]'}`}
                >
                  {step > i + 1 ? '✓' : `0${i + 1}`}
                </span>
                <b className="text-xs">{label}</b>
              </div>
            ))}
          </div>
        </aside>

        <section className="rounded-2xl border border-[#E0D8CE] bg-white p-6 shadow-[0_16px_50px_rgba(74,51,41,.07)] sm:p-9">
          <div className="mb-7 flex items-start justify-between border-b border-[#EEE8E1] pb-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#7B946F]">
                {t('stepOf')} {step} {t('of')} {totalSteps}
              </p>

              <h2 className="mt-1 font-serif text-3xl text-[#4D352B]">
                {step === 1
                  ? t('createYourAccount')
                  : activeProfile === 'SELLER'
                    ? t('tellUsAboutFarm')
                    : t('setupBuyerProfile')}
              </h2>
            </div>

            <span className="rounded-full bg-[#F3EFE9] px-3 py-1.5 text-[9px] font-bold text-[#7F746B]">
              {Math.round((step / totalSteps) * 100)}% {t('complete')}
            </span>
          </div>

          {step === 1 ? (
            <AccountStep form={form} set={set} roles={roles} chooseRole={chooseRole} />
          ) : activeProfile === 'SELLER' ? (
            <SellerStep form={form} set={set} selected={sellerType} onType={setSellerType} />
          ) : (
            <BuyerStep form={form} set={set} selected={buyerType} onType={setBuyerType} />
          )}

          {(state.error || state.fieldErrors) && (
            <p className="mt-5 rounded-xl border border-[#E8C9C0] bg-[#FAECE8] p-3 text-xs text-[#8E4034]">
              {translateServerMessage(state.error ?? Object.values(state.fieldErrors ?? {})[0] ?? '', t)}
            </p>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-[#EEE8E1] pt-6">
            <button
              onClick={() => (step > 1 ? setStep(step - 1) : router.push('/'))}
              className="auth-secondary"
            >
              {step > 1 ? t('back') : t('cancelSetup')}
            </button>

            {step < totalSteps ? (
              <button onClick={next} className="auth-primary">
                {t('continue')}
              </button>
            ) : (
              <button disabled={pending} onClick={submit} className="auth-primary">
                {pending ? t('creatingAccount') : t('completeSetup')}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}

function AccountStep({
  form,
  set,
  roles,
  chooseRole,
}: {
  form: Record<string, string>
  set: (k: string, v: string) => void
  roles: Role[]
  chooseRole: (r: 'SELLER' | 'BUYER' | 'BOTH') => void
}) {
  const { t } = useLanguage()
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <AuthField label={t('fullName')}>
        <input
          value={form.fullName ?? ''}
          onChange={(e) => set('fullName', e.target.value)}
          placeholder={t('nameExample')}
        />
      </AuthField>

      <AuthField label={t('emailAddress')}>
        <input
          value={form.email ?? ''}
          onChange={(e) => set('email', e.target.value)}
          type="email"
          placeholder={t('emailExample')}
        />
      </AuthField>

      <AuthField label={t('phoneNumber')}>
        <input
          value={form.phone ?? ''}
          onChange={(e) => set('phone', e.target.value)}
          placeholder={t('phoneExample')}
        />
      </AuthField>

      <AuthField label={t('password')}>
        <input
          value={form.password ?? ''}
          onChange={(e) => set('password', e.target.value)}
          type="password"
          placeholder={t('passwordHint')}
        />
      </AuthField>

      <div className="sm:col-span-2">
        <p className="auth-field-title">
          {t('howUseCropFit')} <span>*</span>
        </p>

        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <RoleCard
            title={t('sellerFarmerRole')}
            sub={t('listCropsFindBuyers')}
            selected={roles.length === 1 && roles[0] === 'SELLER'}
            onClick={() => chooseRole('SELLER')}
            icon="↗"
          />

          <RoleCard
            title={t('buyerRole')}
            sub={t('sourceCropsPostRequests')}
            selected={roles.length === 1 && roles[0] === 'BUYER'}
            onClick={() => chooseRole('BUYER')}
            icon="◎"
          />

          <RoleCard
            title={t('dualRole')}
            sub={t('buySellOneAccount')}
            selected={roles.length === 2}
            onClick={() => chooseRole('BOTH')}
            icon="⇄"
          />
        </div>
      </div>
    </div>
  )
}

function SellerStep({
  form,
  set,
  selected,
  onType,
}: {
  form: Record<string, string>
  set: (k: string, v: string) => void
  selected: string
  onType: (v: string) => void
}) {
  const { t } = useLanguage()
  return (
    <div className="space-y-6">
      <AuthField label={t('farmBusinessDisplayName')}>
        <input
          value={form.displayName ?? ''}
          onChange={(e) => set('displayName', e.target.value)}
          placeholder={t('sellerBusinessExample')}
        />
      </AuthField>

      <Pills
        label={t('sellerType')}
        values={['FARMER', 'COOPERATIVE', 'TRADER', 'OTHER']}
        selected={selected}
        onSelect={onType}
      />

      <LocationFields prefix="seller" form={form} set={set} title={t('pickupLocation')} />

      <AuthField label={t('aboutFarmProducts')}>
        <textarea
          rows={4}
          value={form.about ?? ''}
          onChange={(e) => set('about', e.target.value)}
          placeholder={t('farmAboutPlaceholder')}
        />
      </AuthField>
    </div>
  )
}

function BuyerStep({
  form,
  set,
  selected,
  onType,
}: {
  form: Record<string, string>
  set: (k: string, v: string) => void
  selected: string
  onType: (v: string) => void
}) {
  const { t } = useLanguage()
  return (
    <div className="space-y-6">
      <Pills
        label={t('buyerType')}
        values={['INDIVIDUAL', 'BUSINESS', 'OTHER']}
        selected={selected}
        onSelect={onType}
      />

      <AuthField
        label={`${t('businessOrganizationName')} ${selected === 'INDIVIDUAL' ? t('optional') : ''}`}
      >
        <input
          value={form.businessName ?? ''}
          onChange={(e) => set('businessName', e.target.value)}
          placeholder={t('buyerBusinessExample')}
        />
      </AuthField>

      <LocationFields prefix="buyer" form={form} set={set} title={t('defaultDeliveryLocation')} />
    </div>
  )
}

function AuthField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="auth-label">
      <span>{label}</span>
      {children}
    </label>
  )
}

function RoleCard({
  title,
  sub,
  selected,
  onClick,
  icon,
}: {
  title: string
  sub: string
  selected: boolean
  onClick: () => void
  icon: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border p-4 text-left transition ${selected ? 'border-[#2D5A27] bg-[#EEF4EB] shadow-[0_0_0_1px_#2D5A27]' : 'border-[#E1D9CF] hover:border-[#AFC1A7]'}`}
    >
      <span
        className={`grid size-9 place-items-center rounded-lg text-lg ${selected ? 'bg-[#2D5A27] text-white' : 'bg-[#F2EEE8] text-[#6A4B3C]'}`}
      >
        {icon}
      </span>

      <b className="mt-3 block text-xs text-[#4C4038]">{title}</b>
      <span className="mt-1 block text-[9px] leading-4 text-[#8C827A]">{sub}</span>
    </button>
  )
}

function Pills({
  label,
  values,
  selected,
  onSelect,
}: {
  label: string
  values: string[]
  selected: string
  onSelect: (v: string) => void
}) {
  const { t } = useLanguage()
  const optionKeys: Record<string, string> = {
    FARMER: 'farmerType',
    COOPERATIVE: 'cooperativeType',
    TRADER: 'traderType',
    INDIVIDUAL: 'individualType',
    BUSINESS: 'businessType',
    OTHER: 'otherType',
  }

  return (
    <div>
      <p className="auth-field-title">{label}</p>

      <div className="mt-2 flex flex-wrap gap-2">
        {values.map((v) => (
          <button
            type="button"
            key={v}
            onClick={() => onSelect(v)}
            className={`rounded-full border px-4 py-2 text-[10px] font-extrabold ${selected === v ? 'border-[#2D5A27] bg-[#EAF2E7] text-[#2D5A27]' : 'border-[#DDD5CC] text-[#756B63]'}`}
          >
            {t(optionKeys[v] ?? v)}
          </button>
        ))}
      </div>
    </div>
  )
}

function LocationFields({
  prefix,
  form,
  set,
  title,
}: {
  prefix: string
  form: Record<string, string>
  set: (k: string, v: string) => void
  title: string
}) {
  const { t } = useLanguage()
  return (
    <div>
      <p className="auth-field-title">{title}</p>

      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <select aria-label={t('region')}>
          <option>Caraga (Region XIII)</option>
        </select>

        <select
          aria-label={t('province')}
          value={form[`${prefix}Province`] ?? ''}
          onChange={(e) => set(`${prefix}Province`, e.target.value)}
        >
          <option value="">{t('selectProvince')}</option>
          <option>Agusan del Norte</option>
          <option>Agusan del Sur</option>
          <option>Surigao del Norte</option>
        </select>

        <select
          aria-label={t('cityMunicipality')}
          value={form[`${prefix}City`] ?? ''}
          onChange={(e) => set(`${prefix}City`, e.target.value)}
        >
          <option value="">{t('selectCityMunicipalityAuth')}</option>
          <option>Butuan City</option>
          <option>Cabadbaran City</option>
          <option>Bayugan City</option>
        </select>

        <select
          aria-label={t('barangay')}
          value={form[`${prefix}Barangay`] ?? ''}
          onChange={(e) => set(`${prefix}Barangay`, e.target.value)}
        >
          <option value="">{t('selectBarangayAuth')}</option>
          <option>Ampayon</option>
          <option>Libertad</option>
          <option>Bading</option>
        </select>
      </div>
    </div>
  )
}
