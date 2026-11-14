
'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useState, useTransition } from 'react'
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
          alt="Farmer walking through a green field at harvest time"
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(38,54,29,.86),rgba(45,90,39,.45)_55%,rgba(40,29,22,.25))]" />
        <div className="relative z-10 p-10 xl:p-14">
          <BrandMark />
        </div>
        <div className="relative z-10 max-w-2xl p-10 pb-16 xl:p-14 xl:pb-20">
          <span className="mb-6 block h-1 w-14 rounded-full bg-[#E9B84A]" />
          <h1 className="font-serif text-5xl leading-[1.08] text-white xl:text-6xl">
            Connecting Caraga Harvests Directly to Local Buyers.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-white/75">
            Fair prices, shorter supply chains, and stronger communities—from farm gate to local
            table.
          </p>
          <div className="mt-10 flex items-center gap-7 border-t border-white/20 pt-6 text-white/80">
            <div>
              <b className="block text-2xl text-white">340+</b>
              <span className="text-[10px] uppercase tracking-widest">Verified growers</span>
            </div>
            <div className="h-9 w-px bg-white/20" />
            <div>
              <b className="block text-2xl text-white">18</b>
              <span className="text-[10px] uppercase tracking-widest">Caraga cities</span>
            </div>
            <div className="h-9 w-px bg-white/20" />
            <div>
              <b className="block text-2xl text-white">₱4.2M</b>
              <span className="text-[10px] uppercase tracking-widest">Local trade</span>
            </div>
          </div>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[480px]">
          <div className="mb-9 lg:hidden">
            <BrandMark dark />
          </div>

          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-[#6B8C61]">
            Welcome back
          </p>

          <h2 className="mt-2 font-serif text-4xl text-[#4D352B]">Sign in to CropFit</h2>

          <p className="mt-2 text-sm leading-6 text-[#7C7269]">
            Access your listings, requests, and best local matches.
          </p>

          <form action={action} className="mt-8 space-y-4">
            <label className="auth-label">
              <span>Email address</span>
              <input
                name="email"
                type="email"
                required
                placeholder="you@example.com"
                autoComplete="email"
              />
            </label>

            <label className="auth-label">
              <span>Password</span>
              <div className="relative">
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="pr-12!"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8B8178]"
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
            </label>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-[#6F665F]">
                <input name="remember" type="checkbox" className="accent-[#2D5A27]" />
                Remember me
              </label>

              <button type="button" className="font-bold text-[#5C4033] hover:underline">
                Forgot password?
              </button>
            </div>

            {state.error && (
              <p className="rounded-xl border border-[#E8C9C0] bg-[#FAECE8] p-3 text-xs text-[#8E4034]">
                {state.error}
              </p>
            )}

            <button disabled={pending} className="auth-primary w-full">
              {pending ? 'Signing in…' : 'Sign In'}
              <span>→</span>
            </button>
          </form>

          <p className="mt-7 text-center text-xs text-[#7C7269]">
            New to CropFit?{' '}
            <Link href="/signup" className="font-extrabold text-[#2D5A27] hover:underline">
              Create your account
            </Link>
          </p>
        </div>
      </section>
    </main>
  )
}

type Role = 'SELLER' | 'BUYER'

export function SignupView() {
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
          <p className="text-xs text-[#7D736B]">
            Already have an account?{' '}
            <Link href="/" className="font-bold text-[#2D5A27]">
              Sign in
            </Link>
          </p>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1100px] gap-10 px-5 py-10 lg:grid-cols-[280px_1fr] lg:py-14">
        <aside>
          <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#6D8D62]">
            Join the network
          </p>

          <h1 className="mt-3 font-serif text-4xl leading-tight text-[#4D352B]">
            Grow your local opportunities.
          </h1>

          <p className="mt-4 text-sm leading-6 text-[#7C7269]">
            Set up one account, then trade as a seller, buyer, or both.
          </p>

          <div className="mt-8 space-y-4">
            {[
              'Account & role',
              ...(roles.includes('SELLER') ? ['Seller profile'] : []),
              ...(roles.includes('BUYER') ? ['Buyer profile'] : []),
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
                Step {step} of {totalSteps}
              </p>

              <h2 className="mt-1 font-serif text-3xl text-[#4D352B]">
                {step === 1
                  ? 'Create your account'
                  : activeProfile === 'SELLER'
                    ? 'Tell us about your farm'
                    : 'Set up your buyer profile'}
              </h2>
            </div>

            <span className="rounded-full bg-[#F3EFE9] px-3 py-1.5 text-[9px] font-bold text-[#7F746B]">
              {Math.round((step / totalSteps) * 100)}% COMPLETE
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
              {state.error ?? Object.values(state.fieldErrors ?? {})[0]}
            </p>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-[#EEE8E1] pt-6">
            <button
              onClick={() => (step > 1 ? setStep(step - 1) : router.push('/'))}
              className="auth-secondary"
            >
              {step > 1 ? '← Back' : 'Cancel'}
            </button>

            {step < totalSteps ? (
              <button onClick={next} className="auth-primary">
                Continue →
              </button>
            ) : (
              <button disabled={pending} onClick={submit} className="auth-primary">
                {pending ? 'Creating account…' : 'Complete setup →'}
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
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <AuthField label="Full name">
        <input
          value={form.fullName ?? ''}
          onChange={(e) => set('fullName', e.target.value)}
          placeholder="Ramon Villanueva"
        />
      </AuthField>

      <AuthField label="Email address">
        <input
          value={form.email ?? ''}
          onChange={(e) => set('email', e.target.value)}
          type="email"
          placeholder="ramon@example.com"
        />
      </AuthField>

      <AuthField label="Phone number">
        <input
          value={form.phone ?? ''}
          onChange={(e) => set('phone', e.target.value)}
          placeholder="0917-555-0123"
        />
      </AuthField>

      <AuthField label="Password">
        <input
          value={form.password ?? ''}
          onChange={(e) => set('password', e.target.value)}
          type="password"
          placeholder="At least 8 characters"
        />
      </AuthField>

      <div className="sm:col-span-2">
        <p className="auth-field-title">
          How will you use CropFit? <span>*</span>
        </p>

        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <RoleCard
            title="I am a Seller / Farmer"
            sub="List crops and find buyers"
            selected={roles.length === 1 && roles[0] === 'SELLER'}
            onClick={() => chooseRole('SELLER')}
            icon="↗"
          />

          <RoleCard
            title="I am a Buyer"
            sub="Source crops and post requests"
            selected={roles.length === 1 && roles[0] === 'BUYER'}
            onClick={() => chooseRole('BUYER')}
            icon="◎"
          />

          <RoleCard
            title="Both (Dual Role)"
            sub="Buy and sell in one account"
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
  return (
    <div className="space-y-6">
      <AuthField label="Farm / Business display name">
        <input
          value={form.displayName ?? ''}
          onChange={(e) => set('displayName', e.target.value)}
          placeholder="Ampayon Rice & Corn Farm"
        />
      </AuthField>

      <Pills
        label="Seller type"
        values={['FARMER', 'COOPERATIVE', 'TRADER', 'OTHER']}
        selected={selected}
        onSelect={onType}
      />

      <LocationFields prefix="seller" form={form} set={set} title="Pickup location" />

      <AuthField label="About your farm / products">
        <textarea
          rows={4}
          value={form.about ?? ''}
          onChange={(e) => set('about', e.target.value)}
          placeholder="Share what you grow, your harvest practices, and what buyers can expect…"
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
  return (
    <div className="space-y-6">
      <Pills
        label="Buyer type"
        values={['INDIVIDUAL', 'BUSINESS', 'OTHER']}
        selected={selected}
        onSelect={onType}
      />

      <AuthField
        label={`Business / Organization name ${selected === 'INDIVIDUAL' ? '(optional)' : ''}`}
      >
        <input
          value={form.businessName ?? ''}
          onChange={(e) => set('businessName', e.target.value)}
          placeholder="Butuan Rice Mill Corp."
        />
      </AuthField>

      <LocationFields prefix="buyer" form={form} set={set} title="Default delivery location" />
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
            {v}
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
  return (
    <div>
      <p className="auth-field-title">{title}</p>

      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <select>
          <option>Caraga (Region XIII)</option>
        </select>

        <select
          value={form[`${prefix}Province`] ?? ''}
          onChange={(e) => set(`${prefix}Province`, e.target.value)}
        >
          <option value="">Select province</option>
          <option>Agusan del Norte</option>
          <option>Agusan del Sur</option>
          <option>Surigao del Norte</option>
        </select>

        <select
          value={form[`${prefix}City`] ?? ''}
          onChange={(e) => set(`${prefix}City`, e.target.value)}
        >
          <option value="">Select city / municipality</option>
          <option>Butuan City</option>
          <option>Cabadbaran City</option>
          <option>Bayugan City</option>
        </select>

        <select
          value={form[`${prefix}Barangay`] ?? ''}
          onChange={(e) => set(`${prefix}Barangay`, e.target.value)}
        >
          <option value="">Select barangay</option>
          <option>Ampayon</option>
          <option>Libertad</option>
          <option>Bading</option>
        </select>
      </div>
    </div>
  )
}
