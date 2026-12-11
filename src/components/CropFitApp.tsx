'use client'
import { useLanguage } from '@/lib/i18n/LanguageProvider'
import { translateServerMessage } from '@/lib/i18n/translations'
import type { Language as CropFitLanguage } from '@/lib/i18n/translations'
import { useCallback, useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { logoutAction } from '@/app/(frontend)/auth-actions'
import {
  createCodOrderAction,
  getMyPurchasesAction,
  getSellerOrdersAction,
  setSellerOrderStatusAction,
} from '@/app/(frontend)/checkout-actions'

import {
  createListingAction,
  getCatalogAction,
  getDraftListingAction,
  saveListingImagesAction,
  updateDraftListingAction,
  type CatalogData,
  type DraftListingData,
  type ListingState,
} from '@/app/(frontend)/listing-actions'
import { createClient as createBrowserSupabaseClient } from '@/lib/supabase/client'
import {
  LISTING_IMAGES_BUCKET,
  LISTING_IMAGE_TYPES,
  MAX_LISTING_IMAGES,
  MAX_LISTING_IMAGE_BYTES,
} from '@/lib/listing-images'


import {
  cancelRequestAction,
  createRequestAction,
  getBuyerRequestsAction,
  getMarketplaceAction,
  getMatchDashboardAction,
  getMyListingsAction,
  getMyOpenRequestsAction,
  getMyRequestsAction,
  getSellerContactAction,
  getSellerFitAction,
  requestMatchAction,
  setListingStatusAction,
  setMatchStatusAction,
  type ActionState,
  type BuyerRequestView,
  type FitItem,
  type Loaded,
  type MarketListing,
  type MatchItem,
  type MyRequest,
  type OpenRequest,
  type SellerContact,
} from '@/app/(frontend)/data-actions'

type Page =
  | 'matches'
  | 'marketplace'
  | 'requests'
  | 'create'
  | 'profile'
  | 'purchases'
  | 'sales'
type IconName =
  | 'leaf'
  | 'chevron'
  | 'map'
  | 'box'
  | 'calendar'
  | 'eye'
  | 'message'
  | 'x'
  | 'search'
  | 'filter'
  | 'plus'
  | 'user'
  | 'bell'
  | 'arrow'
  | 'upload'
  | 'edit'
  | 'more'
  | 'check'
  | 'sliders'

function Icon({
  name,
  size = 18,
  className = '',
}: {
  name: IconName
  size?: number
  className?: string
}) {
  const paths: Record<IconName, React.ReactNode> = {
    leaf: (
      <>
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 18 2 18 2s2 8-2.2 12.3C14.5 15.7 12.8 16.2 11 16" />
        <path d="M2 21c0-3 1.8-5.2 5.3-6.8" />
      </>
    ),
    chevron: <path d="m6 9 6 6 6-6" />,
    map: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    box: (
      <>
        <path d="m21 8-9 5-9-5 9-5 9 5Z" />
        <path d="m3 8 1 10 8 4 8-4 1-10M12 13v9" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
    message: <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" />,
    x: <path d="m6 6 12 12M18 6 6 18" />,
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    filter: <path d="M4 5h16M7 12h10M10 19h4" />,
    plus: <path d="M12 5v14M5 12h14" />,
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    arrow: <path d="m9 18 6-6-6-6" />,
    upload: (
      <>
        <path d="M12 16V4m0 0L7 9m5-5 5 5" />
        <path d="M4 15v5h16v-5" />
      </>
    ),
    edit: (
      <>
        <path d="m14 4 6 6L9 21H3v-6Z" />
        <path d="m12 6 6 6" />
      </>
    ),
    more: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    sliders: (
      <>
        <path d="M4 6h16M4 18h16M4 12h16" />
        <circle cx="8" cy="6" r="2" />
        <circle cx="16" cy="12" r="2" />
        <circle cx="10" cy="18" r="2" />
      </>
    ),
  }
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}

const pageNames: Record<Page, string> = {
  matches: 'Buyer Matches',
  marketplace: 'Crop Marketplace',
  requests: 'Buyer Requests',
  create: 'Post Crop / Request',
  profile: 'My Profile',
  purchases: 'My Purchases',
  sales: 'Orders Received',
}

type CropFitUser = {
  fullName: string
  email: string
  phone?: string
  roles: ('SELLER' | 'BUYER' | 'ADMIN')[]
  sellerName?: string
  buyerName?: string
  sellerType?: string
  buyerType?: string
}


function App({ user }: { user: CropFitUser }) {
  const { language, setLanguage, t } = useLanguage()
  const hasSeller = user.roles.includes('SELLER')
  const hasBuyer = user.roles.includes('BUYER')

  const [activeRole, setActiveRole] = useState<'SELLER' | 'BUYER'>(hasSeller ? 'SELLER' : 'BUYER')
  const [page, setPage] = useState<Page>(activeRole === 'SELLER' ? 'profile' : 'matches')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [editingListingId, setEditingListingId] = useState<number | null>(null)
  const [pending, startTransition] = useTransition()
  const router = useRouter()
  const initials = user.fullName
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  const navItems: { page: Page; label: string }[] =
    activeRole === 'SELLER'
      ? [
            { page: 'profile', label: t('myCropListings') },
            { page: 'sales', label: 'Orders Received' },
            { page: 'requests', label: t('browseBuyerRequests') },
            { page: 'create', label: t('postAvailableCrop') },
        ]
      : [
    { page: 'profile', label: t('myCropRequests') },
    { page: 'matches', label: t('recommendedMatches') },
    { page: 'marketplace', label: t('browseMarketplace') },
    { page: 'create', label: t('submitCropRequest') },
        ]

        const switchRole = (role: 'SELLER' | 'BUYER') => {
        setEditingListingId(null)
        setActiveRole(role)
        setPage(role === 'SELLER' ? 'profile' : 'matches')
      }

      const handleEditDraft = (listingId: number) => {
        setEditingListingId(listingId)
        setPage('create')
      }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#302E2A]">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#50372c] text-white shadow-sm">
        <div className="mx-auto flex h-18 max-w-[1440px] items-center gap-6 px-5 lg:px-8">
          <button
            onClick={() => setPage(activeRole === 'SELLER' ? 'profile' : 'matches')}
            className="flex shrink-0 items-center gap-2"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-[#F0B94A] text-[#2D5A27]">
              <Icon name="leaf" size={23} />
            </span>
            <span className="text-xl font-bold tracking-tight">CropFit</span>
          </button>
          <nav className="hidden h-full flex-1 items-center justify-center gap-1 xl:flex">
            {navItems.map((item, i) => (
              <button
                key={item.label}
                onClick={() => setPage(item.page)}
                className={`relative h-full px-4 text-sm font-semibold transition ${page === item.page ? 'text-white' : 'text-white/65 hover:text-white'}`}
              >
                <span className="mr-1.5 text-[11px] opacity-60">0{i + 1}</span>
                {item.label}
                {page === item.page && (
                  <span className="absolute inset-x-4 bottom-0 h-[3px] rounded-t bg-[#F0B94A]" />
                )}
              </button>
            ))}
          </nav>
          <div className="ml-auto hidden items-center gap-3 md:flex">

           <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as CropFitLanguage)}
              className="rounded-lg border border-white/20 bg-[#76594d] px-3 py-2 text-xs font-semibold text-white outline-none"
              aria-label={t('selectLanguage')}
            >
              <option value="en">English</option>
              <option value="ceb">Cebuano</option>
              <option value="tl">Tagalog</option>
            </select>

            {hasSeller && hasBuyer ? (
              <div className="flex items-center rounded-full border border-white/15 bg-white/10 p-1">
                {(['SELLER', 'BUYER'] as const).map((role) => (
                  <button
                    key={role}
                    onClick={() => switchRole(role)}
                    className={`rounded-full px-3 py-1.5 text-[10px] font-bold transition ${activeRole === role ? 'bg-[#F0B94A] text-[#4A3329]' : 'text-white/65'}`}
                  >
                    {t('viewingAs')} {role === 'SELLER' ? t('seller') : t('buyer')}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-left">
                <span className="grid size-7 place-items-center rounded-full bg-[#E7B84C] text-[11px] font-bold text-[#4a3329]">
                  {initials}
                </span>
                <span className="max-w-45">
                  <span className="block text-[10px] font-bold uppercase tracking-widest text-[#F0D08B]">
                    {activeRole === 'SELLER' ? t('sellerAccount') : t('buyerAccount')}
                  </span>
                  <span className="block truncate text-xs font-medium">
                    {activeRole === 'SELLER' ? user.sellerName : user.buyerName}
                  </span>
                </span> 
              </div>
            )}


            <button
              onClick={() => setPage('profile')}
              className={`grid size-9 place-items-center rounded-full border text-sm font-bold ${page === 'profile' ? 'border-[#F0B94A] bg-[#2D5A27]' : 'border-white/20 bg-[#76594d]'}`}
            >
              {user.fullName
                .split(' ')
                .map((part) => part[0])
                .slice(0, 2)
                .join('')}
            </button>
            <button
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await logoutAction()
                  router.push('/')
                  router.refresh()
                })
              }
              className="text-[10px] font-bold text-white/65 hover:text-white"
            >
              {pending ? t('loggingOut') : t('logout')}
            </button>
          </div>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="ml-auto grid size-10 place-items-center rounded-lg border border-white/20 xl:hidden"
          >
            <Icon name={mobileOpen ? 'x' : 'more'} />
          </button>
        </div>
        {mobileOpen && (
          <div className="border-t border-white/10 p-3 xl:hidden">
            {navItems.map((item) => (
              <button
                key={item.label}
                onClick={() => {
                  setPage(item.page)
                  setMobileOpen(false)
                }}
                className={`block w-full rounded-lg px-4 py-3 text-left text-sm font-semibold ${page === item.page ? 'bg-white/10 text-[#F0D08B]' : 'text-white/75'}`}
              >
                                {item.label}
              </button>
            ))}
            <div className="mt-2 border-t border-white/10 pt-2 md:hidden">
              <label className="mb-2 block px-4 text-[11px] text-white/55">
                {t('selectLanguage')}
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as CropFitLanguage)}
                  className="mt-1 w-full rounded-lg border border-white/20 bg-[#76594d] px-3 py-2 text-xs font-semibold text-white outline-none"
                >
                  <option value="en">English</option>
                  <option value="ceb">Cebuano</option>
                  <option value="tl">Tagalog</option>
                </select>
              </label>
              {hasSeller && hasBuyer && (
                <div className="mb-2 flex gap-2 px-1">
                  {(['SELLER', 'BUYER'] as const).map((role) => (
                    <button
                      key={role}
                      onClick={() => {
                        switchRole(role)
                        setMobileOpen(false)
                      }}
                      className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold ${activeRole === role ? 'bg-[#F0B94A] text-[#4A3329]' : 'bg-white/10 text-white/75'}`}
                    >
                      {role === 'SELLER' ? t('seller') : t('buyer')}
                    </button>
                  ))}
                </div>
              )}
              <p className="px-4 pb-1 text-[11px] text-white/55">
                {t('signedInAs')} {user.fullName}
              </p>
              <button
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    await logoutAction()
                    router.push('/')
                    router.refresh()
                  })
                }
                className="block w-full rounded-lg px-4 py-3 text-left text-sm font-semibold text-white/75"
              >
                {pending ? t('loggingOut') : t('logout')}
              </button>
            </div>
          </div>
        )}
      </header>

      <main>
        {page === 'matches' && <MatchDashboard onSubmitRequest={() => setPage('create')} />}
        {page === 'marketplace' && <Marketplace onSubmitRequest={() => setPage('create')} />}
        {page === 'requests' && <RequestsBoard />}
        {page === 'purchases' && <PurchasesPage />}
        {page === 'sales' && <SellerOrdersPage />}
        {page === 'create' && (
              <CreateForms
                initialRole={activeRole}
                editingListingId={editingListingId}
                key={activeRole}
              />
            )}
        {page === 'profile' && (
          <Profile
            user={user}
            role={activeRole}
            onEditListing={handleEditDraft}
            key={activeRole}
          />
)}
      </main>
      <footer className="mt-16 border-t border-[#E6DFD5] py-7 text-center text-xs text-[#83796F]">
        {t('appFooter')}
      </footer>
    </div>
  )
}

function PageHeader({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string
  title: string
  subtitle: string
  children?: React.ReactNode
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[.2em] text-[#6A8B5E]">
          {eyebrow}
        </p>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-[#4E382F] md:text-[38px]">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#776E67]">{subtitle}</p>
      </div>
      {children}
    </div>
  )
}

const peso = (n: number) =>
  '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const amount = (n: number) => n.toLocaleString('en-PH', { maximumFractionDigits: 3 })
const localeForLanguage = (language: CropFitLanguage) =>
  language === 'ceb' ? 'ceb-PH' : language === 'tl' ? 'fil-PH' : 'en-PH'

const longDate = (d: string | null, locale = 'en-PH') =>
  d
    ? new Date(`${d}T00:00:00`).toLocaleDateString(locale, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—'
const shortDate = (d: string | null, locale = 'en-PH') =>
  d
    ? new Date(`${d}T00:00:00`).toLocaleDateString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '—'
const daysAgo = (stamp: string) =>
  Math.max(0, Math.floor((Date.now() - new Date(stamp).getTime()) / 86400000))

function localizedStatus(status: string, t: (key: string) => string) {
  const keys: Record<string, string> = {
    ACTIVE: 'active',
    OPEN: 'openStatus',
    NEW: 'newStatus',
    VIEWED: 'viewedStatus',
    DISMISSED: 'dismissedStatus',
    DRAFT: 'draftStatus',
    WITHDRAWN: 'withdrawnStatus',
    EXPIRED: 'expiredStatus',
    CLOSED: 'closedStatus',
  }
  const key = keys[status]
  return key ? t(key) : status
}

// Loads data from a server action and keeps loading / error / data state.
function useRemote<T>(load: () => Promise<Loaded<T>>, deps: unknown[] = []) {
  const [state, setState] = useState<{ loading: boolean; error: string; data: T | null }>({
    loading: true,
    error: '',
    data: null,
  })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setState((current) => ({ ...current, loading: true, error: '' }))
    load()
      .then((res) => {
        if (cancelled) return
        setState(
          res.ok
            ? { loading: false, error: '', data: res.data }
            : { loading: false, error: res.error, data: null },
        )
      })
      .catch(() => {
        if (!cancelled)
          setState({ loading: false, error: 'Connection problem. Please try again.', data: null })
      })
    return () => {
      cancelled = true
    }
  }, [tick, ...deps])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { ...state, reload }
}

function Notice({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'ok'
  children: React.ReactNode
}) {
  return (
    <p
      className={`rounded-xl border p-3 text-xs ${
        tone === 'ok'
          ? 'border-[#BFD3B8] bg-[#EEF4EB] text-[#2D5A27]'
          : 'border-[#E8C9C0] bg-[#FAECE8] text-[#8E4034]'
      }`}
    >
      {children}
    </p>
  )
}

function LoadingBlock({ text }: { text?: string }) {
  const { t } = useLanguage()
  return <div className="p-10 text-center text-sm text-[#81776F]">{text ?? t('loading')}</div>
}

function EmptyBlock({
  title,
  text,
  action,
}: {
  title: string
  text: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#D8CFC4] bg-white p-10 text-center">
      <h2 className="font-serif text-xl font-bold text-[#4B362D]">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#776E67]">{text}</p>
      {action && (
        <button onClick={action.onClick} className="btn-primary mt-5 px-5">
          {action.label}
        </button>
      )}
    </div>
  )
}

// Neutral fallback artwork for listings without an uploaded image.
function CropArt({ className = '' }: { className?: string }) {
  return (
    <div
      className={`grid place-items-center bg-[linear-gradient(135deg,#E4EFDF,#F3EBD8)] text-[#2D5A27] ${className}`}
    >
      <Icon name="leaf" size={40} />
    </div>
  )
}

function ListingPhoto({
  src,
  alt,
  className = '',
}: {
  src?: string
  alt: string
  className?: string
}) {
  const [failedUrl, setFailedUrl] = useState('')

  if (!src || failedUrl === src) {
    return <CropArt className={className} />
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailedUrl(src)}
      className={`h-full w-full object-cover ${className}`}
    />
  )
}

function MatchDashboard({ onSubmitRequest }: { onSubmitRequest: () => void }) {
  const { t } = useLanguage()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [status, setStatus] = useState('All')
  const [note, setNote] = useState('')
  const [busy, startTransition] = useTransition()
  const { loading, error, data, reload } = useRemote(
    () => getMatchDashboardAction(selectedId),
    [selectedId],
  )

  const matches = data?.matches ?? []
  const countOf = (s: string) => matches.filter((m) => m.status === s).length
  const shown = matches.filter((m) =>
    status === 'All' ? m.status !== 'DISMISSED' : m.status === status,
  )

  const mark = (matchId: number, next: string) =>
    startTransition(async () => {
      const res = await setMatchStatusAction(matchId, next)
      if (res.ok) {
        setNote('')
        reload()
      } else setNote(res.error ?? 'Could not update the match.')
    })

  return (
    <div className="mx-auto max-w-[1280px] px-5 py-9 lg:px-8">
      <PageHeader
        eyebrow={t('smartRecommendations')}
        title={t('yourBestBuyerMatches')}
        subtitle={t('matchRankingDescription')}
      >
        <div className="rounded-xl border border-[#DCD4C9] bg-white px-4 py-3 text-xs text-[#746A62]">
          <b className="text-[#2D5A27]">{matches.length}</b> {t('compatibleListingsFound')}
        </div>
      </PageHeader>

      {loading && !data && <LoadingBlock text={t('findingMatches')} />}
      {error && <Notice>{translateServerMessage(error, t)}</Notice>}
      {note && <Notice>{translateServerMessage(note, t)}</Notice>}

      {data && data.requests.length === 0 && (
        <EmptyBlock
          title={t('noOpenRequestsTitle')}
          text={t('noOpenRequestsDescription')}
          action={{ label: t('submitCropRequestButton'), onClick: onSubmitRequest }}
        />
      )}

      {data && data.requests.length > 0 && (
        <>
          <section className="mb-7 overflow-hidden rounded-2xl border border-[#E1D9CF] bg-white shadow-[0_8px_30px_rgba(77,54,42,.05)]">
            <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#EEF3EA] text-[#2D5A27]">
                <Icon name="search" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#91877E]">
                  {t('activeBuyerRequest')}
                </p>
                <select
                  value={data.selectedId ?? ''}
                  onChange={(e) => setSelectedId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#DED6CD] bg-[#FAF8F5] px-3 py-2 text-sm font-semibold text-[#45352D]"
                >
                  {data.requests.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <span className="w-fit rounded-full bg-[#E2F0DD] px-3 py-1 text-[10px] font-extrabold tracking-wider text-[#2D6B29]">
                {t('openStatus')}
              </span>
            </div>
            <div className="flex gap-1 border-t border-[#EEE8E0] px-5">
              {['All', 'NEW', 'VIEWED', 'DISMISSED'].map((s) => (
                <button
                  onClick={() => setStatus(s)}
                  key={s}
                  className={`border-b-2 px-4 py-3 text-xs font-bold ${status === s ? 'border-[#2D5A27] text-[#2D5A27]' : 'border-transparent text-[#91877E]'}`}
                >
                  {t(
                    s === 'All'
                      ? 'all'
                      : s === 'NEW'
                        ? 'newStatus'
                        : s === 'VIEWED'
                          ? 'viewedStatus'
                          : 'dismissedStatus',
                  )}
                  {s !== 'All' && countOf(s) > 0 && (
                    <span className="ml-1.5 rounded-full bg-[#E7B84C] px-1.5 py-0.5 text-[9px] text-[#4D382E]">
                      {countOf(s)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>

          {shown.length === 0 ? (
            <EmptyBlock
              title={t('noListingsFitView')}
              text={t('noListingsFitDescription')}
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {shown.map((m, i) => (
                <MatchCard
                  key={m.matchId}
                  item={m}
                  rank={i + 1}
                  busy={busy}
                  onMark={(next) => mark(m.matchId, next)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}


function MatchCard({
  item,
  rank,
  busy,
  onMark,
}: {
  item: MatchItem
  rank: number
  busy: boolean
  onMark: (status: string) => void
}) {
  const { language, t } = useLanguage()
  const l = item.listing
  const [contact, setContact] = useState<SellerContact | null>(null)
  const [contactError, setContactError] = useState('')
  const [loadingContact, startContact] = useTransition()

  const connect = () =>
    startContact(async () => {
      const res = await getSellerContactAction(l.id)
      if (res.ok) {
        setContact(res.data)
        setContactError('')
      } else setContactError(res.error)
    })

  const bars = [item.quantityScore, item.priceScore, item.locationScore].map((v) =>
    Math.max(0, Math.min(100, Math.round(v))),
  )

  const score = Math.max(0, Math.min(100, item.score))

  const matchLevel =
    score >= 90
      ? { label: t('excellentMatch'), style: 'bg-[#2D5A27]' }
      : score >= 80
        ? { label: t('goodMatch'), style: 'bg-[#527A45]' }
        : score >= 60
          ? { label: t('fairMatch'), style: 'bg-[#A07836]' }
          : { label: t('lowMatch'), style: 'bg-[#745245]' }

  return (
    <article
      className={`group overflow-hidden rounded-2xl border bg-white transition hover:-translate-y-0.5 hover:shadow-xl ${rank === 1 ? 'border-[#B9CDAF] shadow-[0_8px_32px_rgba(45,90,39,.1)]' : 'border-[#E4DCD2]'}`}
    >
      <div className="relative h-40 overflow-hidden">
        <CropArt className="h-full w-full" />

        <div className="absolute right-4 top-4 flex flex-col items-end gap-1">
          <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#2D5A27] shadow">
            {score.toFixed(1)}%
          </span>
          <span
            className={`rounded-full px-3 py-1.5 text-xs font-extrabold text-white shadow ${matchLevel.style}`}
          >
            {matchLevel.label}
          </span>
        </div>

        <p className="absolute bottom-3 left-5 text-[11px] font-bold uppercase tracking-widest text-[#5C6B55]">
          {t('recommendedListing')} #{rank} · {t(item.status.toLowerCase() + 'Status')}
        </p>
      </div>

      <div className="p-5">
        <h2 className="font-serif text-2xl font-bold text-[#4B362D]">{l.title}</h2>

        <p className="mt-1 text-sm font-semibold text-[#5E554F]">
          {l.sellerName}{' '}
          <span className="ml-1 text-[9px] font-bold tracking-wider text-[#7C9872]">
            · {l.sellerType}
          </span>
        </p>

        <div className="mt-4 flex items-center gap-2 text-xs text-[#776E67]">
          <Icon name="map" size={16} className="text-[#8A674F]" />
          {l.place} <span className="text-[#ACA299]">·</span>{' '}
          <b className="text-[#2D5A27]">
            {item.distanceKm !== null
              ? `${item.distanceKm.toFixed(1)} ${t('kmAway')}`
              : t('distanceNotAvailable')}
          </b>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-[#FAF8F5] p-4">
          <div>
            <p className="flex items-center gap-2 text-[11px] font-bold text-[#534A44]">
              <Icon name="box" size={15} />
              {amount(l.quantity)} {l.unitCode} {t('quantityAvailableShort')}
            </p>
            <p className="mt-1 pl-6 text-[10px] text-[#938980]">
              {l.minOrder !== null
                ? `${t('minimumOrderShort')} ${amount(l.minOrder)} ${l.unitCode}`
                : t('noMinimumOrder')}
            </p>
          </div>

          <div className="border-l border-[#E4DDD4] pl-4">
            <p className="text-xl font-extrabold text-[#2D5A27]">
              {peso(l.price)}{' '}
              <span className="text-[11px] font-medium text-[#837A72]">
                / {l.unitCode}
              </span>
            </p>
            <p className="mt-1 text-[10px] text-[#938980]">{t('sellerAskingPrice')}</p>
          </div>
        </div>

        <p className="mt-4 flex items-center gap-2 text-xs text-[#776E67]">
          <Icon name="calendar" size={15} className="text-[#8A674F]" />
          {t('available')} {shortDate(l.availableFrom, localeForLanguage(language))}
          {l.availableUntil
            ? ` – ${shortDate(l.availableUntil, localeForLanguage(language))}`
            : ` ${t('onwards')}`}
        </p>

        <div className="my-5 border-t border-[#EEE9E3] pt-4">
          <div className="mb-3 flex flex-wrap justify-between gap-2">
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#81766D]">
              {t('scoreBreakdown')}
            </p>
            <p className="text-[10px] text-[#A0968E]">
              {t('quantity')} 35% · {t('price')} 35% · {t('location')} 30%
            </p>
          </div>

          {[t('quantity'), t('price'), t('location')].map((x, i) => (
            <div
              key={x}
              className="mb-2 grid grid-cols-[58px_1fr_36px] items-center gap-2 text-[10px]"
            >
              <span>{x}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-[#ECE6DE]">
                <span
                  className="block h-full rounded-full bg-[#72966A]"
                  style={{ width: `${bars[i]}%` }}
                />
              </span>
              <b>{bars[i]}%</b>
            </div>
          ))}
        </div>

        {contact && (
          <div className="mb-4 rounded-xl border border-[#DED6CD] bg-[#FAF8F5] p-3 text-xs text-[#4C423B]">
            <p className="text-[9px] font-bold uppercase tracking-wider text-[#8F857C]">
              {t('sellerContact')}
            </p>
            <p className="mt-1 font-bold">{contact.displayName}</p>
            <p>
              {contact.fullName} · {contact.phone || t('noPhoneNumber')}
            </p>
          </div>
        )}

        {contactError && (
          <div className="mb-4">
            <Notice>{translateServerMessage(contactError, t)}</Notice>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            disabled={busy || item.status === 'VIEWED'}
            onClick={() => onMark('VIEWED')}
            className="btn-secondary flex-1"
          >
            <Icon name="eye" size={15} />
            {item.status === 'VIEWED' ? t('viewed') : t('markViewed')}
          </button>

          <button
            disabled={loadingContact}
            onClick={connect}
            className="btn-primary flex-[1.2]"
          >
            <Icon name="message" size={15} />
            {loadingContact ? t('loading') : contact ? t('contactShown') : t('connect')}
          </button>

          <button
            disabled={busy || item.status === 'DISMISSED'}
            onClick={() => onMark('DISMISSED')}
            className="grid size-10 place-items-center rounded-lg border border-[#DED5CB] text-[#897E75] hover:bg-[#F5F1EC]"
            title={t('dismiss')}
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      </div>
    </article>
  )
}

function Marketplace({ onSubmitRequest }: { onSubmitRequest: () => void }) {
  const { t } = useLanguage()
  const { loading, error, data, reload } = useRemote(() => getMarketplaceAction())
  const [selected, setSelected] = useState<MarketListing | null>(null)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(true)
  const [cats, setCats] = useState<string[]>([])
  const [units, setUnits] = useState<string[]>([])
  const [province, setProvince] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState<'new' | 'low' | 'high'>('new')

  const all = data ?? []
  const categories = [...new Set(all.map((l) => l.category).filter(Boolean))].sort()
  const provinces = [...new Set(all.map((l) => l.province).filter(Boolean))].sort()
  const unitCodes = [...new Set(all.map((l) => l.unitCode).filter(Boolean))].sort()
  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
  const limit = maxPrice === '' ? null : Number(maxPrice)

  const filtered = all.filter(
    (l) =>
      (l.title + ' ' + l.crop).toLowerCase().includes(query.toLowerCase()) &&
      (cats.length === 0 || cats.includes(l.category)) &&
      (units.length === 0 || units.includes(l.unitCode)) &&
      (province === '' || l.province === province) &&
      (limit === null || Number.isNaN(limit) || l.price <= limit),
  )
  const shown =
    sort === 'new'
      ? filtered
      : [...filtered].sort((a, b) => (sort === 'low' ? a.price - b.price : b.price - a.price))

  const reset = () => {
    setQuery('')
    setCats([])
    setUnits([])
    setProvince('')
    setMaxPrice('')
  }

  return (
    <div className="mx-auto max-w-[1440px] px-5 py-9 lg:px-8">
      <PageHeader
        eyebrow={t('caragaHarvestExchange')}
        title={t('exploreMarketplace')}
        subtitle={t('activeCropListings')}
      >
        <div className="flex gap-2">
          <div className="flex w-64 items-center gap-2 rounded-xl border border-[#DDD5CB] bg-white px-3">
            <Icon name="search" size={17} className="text-[#8C837B]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent py-3 text-sm outline-none"
              placeholder={t('searchCrops')}
            />
          </div>
          <button
            onClick={() => setFilters(!filters)}
            className="grid size-11 place-items-center rounded-xl border border-[#DDD5CB] bg-white text-[#5C4033] lg:hidden"
          >
            <Icon name="filter" />
          </button>
        </div>
      </PageHeader>
      <div className="flex gap-7">
        {filters && (
          <aside className="absolute z-20 w-[260px] rounded-2xl border border-[#E3DBD1] bg-white p-5 shadow-xl lg:static lg:block lg:shrink-0 lg:shadow-none">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-[#4B362D]">{t('refineListings')}</h2>
              <button onClick={() => setFilters(false)} className="lg:hidden">
                <Icon name="x" />
              </button>
              <button
                onClick={reset}
                className="hidden text-[10px] font-bold text-[#6C8B62] lg:block"
              >
                {t('reset')}
              </button>
            </div>
            <FilterGroup title={t('cropCategory')}>
              {categories.length === 0 && <p className="text-xs text-[#938980]">{t('noCategoriesYet')}</p>}
              {categories.map((x) => (
                <label key={x} className="check-row">
                  <input
                    type="checkbox"
                    checked={cats.includes(x)}
                    onChange={() => setCats(toggle(cats, x))}
                  />
                  <span>{x}</span>
                  <em>{all.filter((l) => l.category === x).length}</em>
                </label>
              ))}
            </FilterGroup>
            <FilterGroup title={t('location')}>
              <select
                className="field-sm"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
              >
                <option value="">{t('allProvinces')}</option>
                {provinces.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </FilterGroup>
            <FilterGroup title={t('unitType')}>
              <div className="flex flex-wrap gap-1.5">
                {unitCodes.map((x) => (
                  <button
                    key={x}
                    onClick={() => setUnits(toggle(units, x))}
                    className={`rounded-full border px-3 py-1.5 text-[10px] font-bold ${units.includes(x) ? 'border-[#2D5A27] bg-[#EDF3EA] text-[#2D5A27]' : 'border-[#E2DBD2] text-[#7F756D]'}`}
                  >
                    {x}
                  </button>
                ))}
              </div>
            </FilterGroup>
            <FilterGroup title={t('maximumPricePerUnit')}>
              <div className="flex items-center rounded-lg border border-[#DED6CD] px-3">
                <span className="text-sm font-bold text-[#5C4033]">₱</span>
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full px-2 py-2 text-sm outline-none"
                  placeholder={t('anyPrice')}
                />
              </div>
            </FilterGroup>
          </aside>
        )}
        <section className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-xs text-[#81776F]">
              <b className="text-[#413832]">{shown.length} {t('listings')}</b> {t('availableLabel')}
            </p>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'new' | 'low' | 'high')}
              className="rounded-lg border border-[#DDD5CB] bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="new">{t('newestFirst')}</option>
              <option value="low">{t('priceLowToHigh')}</option>
              <option value="high">{t('priceHighToLow')}</option>
            </select>
          </div>
          {loading && !data && <LoadingBlock text={t('loadingListings')} />}
          {error && (
            <div className="mb-4">
              <Notice>{translateServerMessage(error, t)}</Notice>
              <button onClick={reload} className="btn-secondary mt-3 px-4">
                Try again
              </button>
            </div>
          )}
          {data && shown.length === 0 && (
            <EmptyBlock
              title={t('noListingsFound')}
              text={
                all.length === 0
                  ? t('noActiveListings')
                  : t('noListingsMatchFilters')
              }
            />
          )}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((l) => (
              <ListingCard key={l.id} item={l} onClick={() => setSelected(l)} />
            ))}
          </div>
        </section>
      </div>
      {selected && (
        <ListingDrawer
          item={selected}
          onClose={() => setSelected(null)}
          onSubmitRequest={onSubmitRequest}
        />
      )}
    </div>
  )
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-[#EEE9E3] py-5 first:border-0 first:pt-0">
      <h3 className="mb-3 text-[10px] font-extrabold uppercase tracking-[.15em] text-[#675B52]">
        {title}
      </h3>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function ListingCard({
  item,
  onClick,
}: {
  item: MarketListing
  onClick: () => void
}) {
  const { language, t } = useLanguage()
  return (
    <button
      onClick={onClick}
      className="group overflow-hidden rounded-2xl border border-[#E3DBD1] bg-white text-left transition hover:-translate-y-1 hover:shadow-[0_14px_35px_rgba(77,54,42,.12)]"
    >
      <div className="relative h-45 overflow-hidden">
        <ListingPhoto
          src={item.imageUrls[0]}
          alt={item.crop || item.title}
          className="h-full w-full"
        />

        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[9px] font-extrabold tracking-wide text-[#5C4033] backdrop-blur">
          {item.category}
        </span>
      </div>

      <div className="p-4">
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#78906F]">
          {item.sellerType}
        </p>

        <h3 className="mt-1 font-serif text-xl font-bold text-[#4B362D]">
          {item.title}
        </h3>

        <p className="mt-3 text-xl font-extrabold text-[#2D5A27]">
          {peso(item.price)}
          <span className="text-[11px] font-medium text-[#81776F]">
            {' '}/ {item.unitCode}
          </span>
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-[#EEE8E1] pt-3 text-[10px] text-[#7C736B]">
          <span className="flex items-center gap-1 truncate">
            <Icon name="map" size={12} />
            {item.place}
          </span>

          <span className="font-bold">
            {amount(item.quantity)} {item.unitCode}
          </span>
        </div>

        <div className="mt-3 border-t border-[#EEE8E1] pt-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#78906F]">
            <Icon name="calendar" size={13} />
            {t('availability')}
          </p>

          <p className="mt-1 text-xs font-semibold text-[#5C4033]">
            {longDate(item.availableFrom, localeForLanguage(language))}
            {' – '}
            {item.availableUntil
              ? longDate(item.availableUntil, localeForLanguage(language))
              : t('noEndDate')}
          </p>
        </div>
      </div>
    </button>
  )
}


type WeatherDay = {
  date: string
  summary: string
  minC: number
  maxC: number
  rainChance: number | null
}

type WeatherState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ok'; place: string; days: WeatherDay[] }

function ListingDrawer({
  item,
  onClose,
  onSubmitRequest,
}: {
  item: MarketListing
  onClose: () => void
  onSubmitRequest: () => void
}) {
  const { language, t } = useLanguage()
  const [contact, setContact] = useState<SellerContact | null>(null)
  const [contactError, setContactError] = useState('')
  const [loadingContact, startContact] = useTransition()
  const [matchOpen, setMatchOpen] = useState(false)
  const [requests, setRequests] = useState<OpenRequest[] | null>(null)
  const [requestId, setRequestId] = useState('')
  const [outcome, setOutcome] = useState<{
    tone: 'ok' | 'error'
    message: string
    score?: number
  } | null>(null)
  const [matching, startMatch] = useTransition()
  const [orderQuantity, setOrderQuantity] = useState(() =>
    String(
      Math.min(
        item.quantity,
        item.minOrder && item.minOrder > 0 ? item.minOrder : Math.min(1, item.quantity),
      ),
    ),
  )
  const orderQuantityValue = orderQuantity.trim() === '' ? Number.NaN : Number(orderQuantity)
  const minimumOrder = item.minOrder && item.minOrder > 0 ? item.minOrder : 0.01
  const validOrderQuantity =
    Number.isFinite(orderQuantityValue) &&
    orderQuantityValue >= minimumOrder &&
    orderQuantityValue <= item.quantity &&
    Math.abs(orderQuantityValue * 100 - Math.round(orderQuantityValue * 100)) <= 1e-8
  const [orderError, setOrderError] = useState('')
  const [orderSuccess, setOrderSuccess] = useState('')
  const [ordering, startOrdering] = useTransition()
  const [weather, setWeather] = useState<WeatherState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    fetch(`/api/weather?listingId=${item.id}`)
      .then(async (res) => {
        const body = await res.json().catch(() => null)
        if (cancelled) return
        if (res.ok && body && Array.isArray(body.days)) {
          setWeather({ status: 'ok', place: String(body.place ?? ''), days: body.days })
        } else {
          setWeather({
            status: 'error',
            message: body?.error ?? 'The forecast is not available right now.',
          })
        }
      })
      .catch(() => {
        if (!cancelled)
          setWeather({ status: 'error', message: 'The forecast is not available right now.' })
      })
    return () => {
      cancelled = true
    }
  }, [item.id])

  const loadContact = () =>
    startContact(async () => {
      const res = await getSellerContactAction(item.id)
      if (res.ok) {
        setContact(res.data)
        setContactError('')
      } else       setContactError(res.error)
    })

  const openMatch = async () => {
    setMatchOpen(true)
    if (requests) return
    const res = await getMyOpenRequestsAction()
    if (res.ok) {
      setRequests(res.data)
      setRequestId(res.data[0] ? String(res.data[0].id) : '')
    } else setOutcome({ tone: 'error', message: res.error })
  }

  const runMatch = () =>
    startMatch(async () => {
      const res = await requestMatchAction(item.id, Number(requestId))
      if (!res.ok) setOutcome({ tone: 'error', message: res.error ?? 'Could not run the matching.' })
      else if (res.matched)
        setOutcome({
          tone: 'ok',
          message: 'matchSaved',
          score: res.score ?? 0,
        })
      else
        setOutcome({
          tone: 'error',
          message: 'listingDoesNotFit',
        })
    })


  const placeOrder = () =>
    startOrdering(async () => {
      setOrderError('')
      const result = await createCodOrderAction(item.id, orderQuantityValue)
      if (!result.ok) {
        setOrderError(result.error)
        return
      }
      setOrderSuccess(
        `Order #${result.orderId} placed. ${peso(result.totalAmount)} is due to the seller on delivery.`,
      )
    })

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#34251e]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-[560px] overflow-y-auto bg-[#FAF8F5] shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E4DDD4] bg-[#FAF8F5]/95 px-6 py-4 backdrop-blur">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#7A926F]">
              {t('listingDetails')}
            </p>
            <h2 className="font-serif text-xl font-bold text-[#4B362D]">{item.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="grid size-9 place-items-center rounded-full border border-[#DED6CD]"
          >
            <Icon name="x" />
          </button>
        </div>
        <div className="p-6">
          <ListingPhoto
            src={item.imageUrls[0]}
            alt={item.crop || item.title}
            className="h-56 w-full rounded-2xl"
          />
          <div className="mt-7 flex justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#7A926F]">
                {item.category}
              </p>
              <h3 className="mt-1 font-serif text-2xl font-bold text-[#4B362D]">{item.crop}</h3>
            </div>
            <p className="text-2xl font-extrabold text-[#2D5A27]">
              {peso(item.price)}
              <span className="block text-right text-[11px] font-medium text-[#81776F]">
                {t('per')} {item.unitName || item.unitCode}
              </span>
            </p>
          </div>
          <p className="mt-5 text-sm leading-7 text-[#6F665F]">
            {item.description || t('sellerDidNotAddDescription')}
          </p>
          <div className="my-6 grid grid-cols-2 gap-3">
            <InfoBox label={t('availableStock')} value={`${amount(item.quantity)} ${item.unitCode}`} />
            <InfoBox
              label={t('minimumOrder')}
              value={item.minOrder !== null ? `${amount(item.minOrder)} ${item.unitCode}` : t('none')}
            />
            <InfoBox
              label={t('availableFrom')}
              value={longDate(item.availableFrom, localeForLanguage(language))}
            />
            <InfoBox label={t('until')} value={item.availableUntil             ? longDate(item.availableUntil, localeForLanguage(language)) : t('openStatus')} />
          </div>
          <div className="rounded-xl border border-[#DED6CD] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#91877E]">{t('seller')}</p>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-full bg-[#E4EFDF] font-bold text-[#2D5A27]">
                {item.sellerName
                  .split(' ')
                  .map((x) => x[0])
                  .slice(0, 2)
                  .join('')}
              </span>
              <div>
                <b className="text-sm text-[#4B3B33]">{item.sellerName}</b>
                <p className="text-[11px] text-[#7D746C]">
                  {item.sellerType} · {item.place}
                </p>
              </div>
            </div>
            {contact && (
              <p className="mt-3 border-t border-[#EEE8E1] pt-3 text-xs text-[#4C423B]">
                <b>{contact.fullName}</b> · {contact.phone || t('noPhoneNumber')}
              </p>
            )}
          </div>

          {contactError && (
            <div className="mt-4">
              <Notice>{translateServerMessage(contactError, t)}</Notice>
            </div>
          )}

          <section className="mt-4 rounded-xl border border-[#D5E2CF] bg-[#F4F8F1] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#527347]">
              Checkout · Cash on delivery
            </p>
            <p className="mt-2 text-xs leading-5 text-[#6F665F]">
              Place your order now and pay the seller when your crops are delivered.
            </p>
            <label className="mt-4 block text-[10px] font-bold text-[#62574F]">
              Quantity ({item.unitCode})
              <input
                type="number"
                min={minimumOrder}
                max={item.quantity}
                step="0.01"
                value={orderQuantity}
                onChange={(event) => {
                  setOrderQuantity(event.target.value)
                  setOrderError('')
                }}
                aria-describedby="order-quantity-hint"
                className="mt-2 w-full rounded-lg border border-[#DCD3C9] bg-white px-3 py-2 text-sm"
              />
            </label>
            <p id="order-quantity-hint" className="mt-1 text-[11px] text-[#81766D]">
              Choose {amount(minimumOrder)} to {amount(item.quantity)} {item.unitCode} (up to 2 decimal places).
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-[#DDE7D8] pt-3 text-sm">
              <span className="text-[#6F665F]">Total due on delivery</span>
              <b className="text-lg text-[#2D5A27]">
                {Number.isFinite(orderQuantityValue) && orderQuantityValue > 0
                  ? peso(orderQuantityValue * item.price)
                  : '—'}
              </b>
            </div>
            {orderError && (
              <p role="alert" className="mt-3 text-xs text-red-700">{orderError}</p>
            )}
            {orderSuccess && (
              <p role="status" className="mt-3 text-xs font-semibold text-[#2D5A27]">
                {orderSuccess}
              </p>
            )}
            <button
              onClick={placeOrder}
              disabled={
                ordering ||
                Boolean(orderSuccess) ||
                item.quantity <= 0 ||
                !validOrderQuantity
              }
              className="btn-primary mt-4 w-full"
            >
              {ordering ? 'Placing order…' : orderSuccess ? 'Order placed' : 'Place COD order'}
            </button>
          </section>

          
          <div className="mt-4 rounded-xl border border-[#DED6CD] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#91877E]">
              {t('pickupWeather')}{weather.status === 'ok' && weather.place ? ` · ${weather.place}` : ''}
            </p>
            {weather.status === 'loading' && (
              <p className="mt-3 text-xs text-[#81776F]">{t('loadingForecast')}</p>
            )}
            {weather.status === 'error' && (
              <p className="mt-3 text-xs text-[#81776F]">
                {translateServerMessage(weather.message, t)}
              </p>
            )}
            {weather.status === 'ok' && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {weather.days.map((d) => (
                  <div
                    key={d.date}
                    className="rounded-lg bg-[#F7F4EF] p-2 text-center text-[11px] text-[#4C423B]"
                  >
                    <b className="block">
                      {new Date(`${d.date}T00:00:00`).toLocaleDateString(localeForLanguage(language), {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </b>
                    <span className="block text-[#7A6F67]">{d.summary}</span>
                    <span className="block font-semibold">
                      {Math.round(d.minC)}–{Math.round(d.maxC)}°C
                    </span>
                    <span className="block text-[#2D5A27]">
                      {d.rainChance === null ? t('rainUnavailable') : `${t('rain')} ${d.rainChance}%`}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 text-[9px] text-[#A0968E]">{t('weatherCredit')}</p>
          </div>

          {matchOpen && (
            <div className="mt-4 rounded-xl border border-[#DED6CD] bg-white p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#91877E]">
                {t('matchListingToRequest')}
              </p>
              {requests === null && !outcome && <p className="mt-3 text-xs text-[#81776F]">{t('loading')}</p>}
              {requests !== null && requests.length === 0 && (
                <div className="mt-3 text-xs text-[#6F665F]">
                  <p>{t('noOpenRequestsYet')}</p>
                  <button onClick={onSubmitRequest} className="btn-primary mt-3 px-4">
                    {t('submitCropRequestButton')}
                  </button>
                </div>
              )}
              {requests !== null && requests.length > 0 && (
                <div className="mt-3 flex flex-col gap-3">
                  <select
                    value={requestId}
                    onChange={(e) => setRequestId(e.target.value)}
                    className="w-full rounded-lg border border-[#DED6CD] bg-[#FAF8F5] px-3 py-2 text-xs font-semibold"
                  >
                    {requests.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <button disabled={matching || !requestId} onClick={runMatch} className="btn-primary">
                    {matching ? t('matching') : t('checkFitSaveMatch')}
                  </button>
                </div>
              )}
              {outcome && (
                <div className="mt-3">
                  <Notice tone={outcome.tone}>
                    {outcome.message === 'matchSaved'
                      ? `${t('matchSaved')} ${outcome.score?.toFixed(1)}% ${t('forYourRequest')}`
                      : outcome.message === 'listingDoesNotFit'
                        ? t('listingDoesNotFit')
                        : translateServerMessage(outcome.message, t)}
                  </Notice>
                </div>
              )}
            </div>
          )}

          <div className="sticky bottom-0 mt-6 flex gap-3 bg-[#FAF8F5] py-3">
            <button disabled={loadingContact} onClick={loadContact} className="btn-secondary flex-1">
              <Icon name="message" size={16} /> {loadingContact ? t('loading') : t('contactSeller')}
            </button>
            <button onClick={openMatch} className="btn-primary flex-1">
              {t('requestMatch')} <Icon name="arrow" size={16} />
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#F0ECE6] p-3">
      <p className="text-[9px] font-bold uppercase tracking-wider text-[#8F857C]">{label}</p>
      <p className="mt-1 text-xs font-bold text-[#4C423B]">{value}</p>
    </div>
  )
}

function PurchasesPage() {
  const { loading, error, data, reload } = useRemote(() => getMyPurchasesAction())

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') reload()
    }, 10000)
    return () => window.clearInterval(timer)
  }, [reload])

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-9 lg:px-8">
      <PageHeader
        eyebrow="Buyer activity"
        title="My purchases"
        subtitle="Review your orders and cash-on-delivery payment status. Seller updates appear automatically."
      />
      {loading && !data && <LoadingBlock text="Loading your purchases…" />}
      {error && (
        <div>
          <Notice>{error}</Notice>
          <button onClick={reload} className="btn-secondary mt-3 px-4">Try again</button>
        </div>
      )}
      {data && data.length === 0 && (
        <EmptyBlock
          title="No purchases yet"
          text="Orders you place from the marketplace will appear here."
        />
      )}
      {data && data.length > 0 && (
        <section>
          <div className="mb-3 flex justify-end">
            <button disabled={loading} onClick={reload} className="btn-secondary px-4">
              {loading ? 'Refreshing…' : 'Refresh status'}
            </button>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-[#DED6CC] bg-white">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Crop</th>
                  <th>Seller</th>
                  <th>Quantity</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Order tracking</th>
                </tr>
              </thead>
              <tbody>
                {data.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <b>#{order.id}</b>
                      <span>{new Date(order.createdAt).toLocaleDateString('en-PH')}</span>
                    </td>
                    <td><b>{order.listingTitle}</b><span>{order.cropName}</span></td>
                    <td>{order.sellerName}</td>
                    <td>{amount(order.quantity)} {order.unitCode}</td>
                    <td><b>{peso(order.totalAmount)}</b></td>
                    <td>{order.paymentStatus} · COD</td>
                    <td><BuyerOrderTracking status={order.orderStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}

function BuyerOrderTracking({ status }: { status: string }) {
  if (status === 'CANCELLED') {
    return (
      <div className="min-w-48">
        <span className="status cancelled">Order cancelled</span>
        <p className="mt-1 text-[10px] text-[#81766D]">Tracking ended</p>
      </div>
    )
  }

  const stages = ['Order placed', 'Seller confirmed', 'Delivered', 'Complete']
  const currentStep =
    status === 'CONFIRMED' ? 1
      : status === 'DELIVERED' ? 2
        : status === 'COMPLETED' ? 3
          : 0
  const currentMessage =
    status === 'CONFIRMED' ? 'Seller confirmed this order'
      : status === 'DELIVERED' ? 'Order delivered'
        : status === 'COMPLETED' ? 'Order complete'
          : 'Waiting for seller confirmation'

  return (
    <div className="min-w-64">
      <p className="mb-2 text-[10px] font-bold text-[#2D5A27]" role="status">
        {currentMessage}
      </p>
      <ol
        aria-label={`Order progress: ${currentMessage}`}
        className="flex items-start"
      >
        {stages.map((stage, index) => {
          const complete = index < currentStep
          const current = index === currentStep
          const checked = complete || (current && status === 'COMPLETED')
          return (
            <li
              key={stage}
              aria-current={current ? 'step' : undefined}
              className="flex flex-1 items-start last:flex-none"
            >
              <div className="flex w-14 flex-col items-center text-center">
                <span
                  className={`grid size-5 place-items-center rounded-full text-[9px] font-bold ${
                    checked || current
                      ? 'bg-[#2D5A27] text-white'
                      : 'border border-[#D8D0C7] bg-white text-[#81766D]'
                  }`}
                >
                  {checked ? '✓' : index + 1}
                </span>
                <span className={`mt-1 text-[9px] leading-3 ${checked || current ? 'font-bold text-[#4E382F]' : 'text-[#81766D]'}`}>
                  {stage}
                </span>
              </div>
              {index < stages.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`mt-2 h-px flex-1 ${complete ? 'bg-[#2D5A27]' : 'bg-[#D8D0C7]'}`}
                />
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function SellerOrdersPage() {
  const { loading, error, data, reload } = useRemote(() => getSellerOrdersAction())
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState('')
  const [messageTone, setMessageTone] = useState<'error' | 'ok'>('error')

  const updateStatus = (orderId: number, status: string) =>
    startTransition(async () => {
      setMessage('')
      const result = await setSellerOrderStatusAction(orderId, status)
      if (!result.ok) {
        setMessageTone('error')
        setMessage(result.error ?? 'Could not update this order.')
        return
      }
      const statusLabel =
        status === 'CONFIRMED' ? 'confirmed'
          : status === 'DELIVERED' ? 'delivered'
            : status === 'COMPLETED' ? 'completed'
              : 'cancelled'
      setMessageTone('ok')
      setMessage(`Order #${orderId} marked ${statusLabel}. The buyer’s tracking will update automatically.`)
      reload()
    })

  return (
    <div className="mx-auto max-w-[1440px] px-5 py-9 lg:px-8">
      <PageHeader
        eyebrow="Seller activity"
        title="Orders received"
        subtitle="View and fulfill COD orders placed for your listings."
      />
      {message && <Notice tone={messageTone}>{message}</Notice>}
      {loading && !data && <LoadingBlock text="Loading your orders…" />}
      {error && (
        <div>
          <Notice>{error}</Notice>
          <button onClick={reload} className="btn-secondary mt-3 px-4">
            Try again
          </button>
        </div>
      )}
      {data && data.length === 0 && (
        <EmptyBlock
          title="No orders yet"
          text="Orders placed for your active crop listings will appear here."
        />
      )}
      {data && data.length > 0 && (
        <section className="overflow-x-auto rounded-2xl border border-[#DED6CC] bg-white">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Buyer</th>
                <th>Registered area</th>
                <th>Crop</th>
                <th>Quantity</th>
                <th>Total due</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Update</th>
              </tr>
            </thead>
            <tbody>
              {data.map((order) => {
                const nextStatuses =
                  order.orderStatus === 'PENDING'
                    ? ['CONFIRMED', 'CANCELLED']
                    : order.orderStatus === 'CONFIRMED'
                      ? ['DELIVERED', 'CANCELLED']
                      : order.orderStatus === 'DELIVERED'
                        ? ['COMPLETED']
                        : []

                return (
                  <tr key={order.id}>
                    <td>
                      <b>#{order.id}</b>
                      <span>{new Date(order.createdAt).toLocaleDateString('en-PH')}</span>
                    </td>
                    <td>
                      <b>{order.buyerName}</b>
                      <span>
                        {order.buyerPhone ? (
                          <a href={`tel:${encodeURIComponent(order.buyerPhone)}`}>
                            {order.buyerPhone}
                          </a>
                        ) : (
                          'No phone provided'
                        )}
                      </span>
                    </td>
                    <td>{order.buyerLocation}</td>
                    <td>
                      <b>{order.listingTitle}</b>
                      <span>{order.cropName}</span>
                    </td>
                    <td>
                      {amount(order.quantity)} {order.unitCode}
                    </td>
                    <td>
                      <b>{peso(order.totalAmount)}</b>
                    </td>
                    <td>{order.paymentStatus} · COD</td>
                    <td>
                      <span className={`status ${order.orderStatus.toLowerCase()}`}>
                        {order.orderStatus}
                      </span>
                    </td>
                    <td>
                      <div className="flex min-w-36 flex-col items-start gap-1">
                        {nextStatuses.map((status) => (
                          <button
                            key={status}
                            disabled={pending}
                            onClick={() => updateStatus(order.id, status)}
                            aria-label={`${status === 'CONFIRMED'
                              ? 'Confirm'
                              : status === 'DELIVERED'
                                ? 'Mark delivered'
                                : status === 'COMPLETED'
                                  ? 'Mark complete and record COD payment'
                                  : 'Cancel'} order ${order.id}`}
                            className="table-action"
                          >
                            {status === 'CONFIRMED'
                              ? 'Confirm order'
                              : status === 'DELIVERED'
                                ? 'Mark delivered'
                                : status === 'COMPLETED'
                                  ? 'Mark complete / COD received'
                                  : 'Cancel order'}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
      <p className="mt-4 text-xs text-[#81776F]">
        Completing an order records the COD payment as received. Cancelling an order restores its stock.
      </p>
    </div>
  )
}

function RequestsBoard() {
  const { t } = useLanguage()
  const { loading, error, data, reload } = useRemote(() => getBuyerRequestsAction())
  const requests = data ?? []

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-9 lg:px-8">
      <PageHeader
        eyebrow={t('openDemand')}
        title={t('activeBuyerRequests')}
        subtitle={t('buyerRequestsDescription')}
      >
        <div className="rounded-xl border border-[#DCD4C9] bg-white px-4 py-3 text-xs text-[#746A62]">
          <b className="text-[#2D5A27]">{requests.length}</b> {t('openRequests')}
        </div>
      </PageHeader>

      {loading && !data && (
        <LoadingBlock text={t('loadingBuyerRequests')} />
      )}

      {error && (
        <div className="mb-4">
          <Notice>{translateServerMessage(error, t)}</Notice>
          <button onClick={reload} className="btn-secondary mt-3 px-4">
            {t('tryAgain')}
          </button>
        </div>
      )}

      {data && requests.length === 0 && (
        <EmptyBlock
          title={t('noOpenBuyerRequests')}
          text={t('buyerRequestsEmpty')}
        />
      )}

      <div className="space-y-4">
        {requests.map((r) => (
          <BuyerRequestCard key={r.id} r={r} />
        ))}
      </div>
    </div>
  )
}


function BuyerRequestCard({ r }: { r: BuyerRequestView }) {
  const { language, t } = useLanguage()
  const [fit, setFit] = useState<FitItem[] | null>(null)
  const [fitError, setFitError] = useState('')
  const [pending, startTransition] = useTransition()
  const age = daysAgo(r.createdAt)

  const check = () =>
    startTransition(async () => {
      const res = await getSellerFitAction(r.id)
      if (res.ok) {
        setFit(res.data)
        setFitError('')
      } else setFitError(res.error)
    })

  return (
    <article className="overflow-hidden rounded-2xl border border-[#E3DBD1] bg-white transition hover:border-[#BCCDB4] hover:shadow-lg">
      <div className="grid md:grid-cols-[1fr_210px]">
        <div className="p-5 md:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#E5F0E1] px-2.5 py-1 text-[9px] font-extrabold tracking-wider text-[#2D6B29]">
              {t('openStatus')}
            </span>
            <span className="text-[10px] text-[#948A82]">
              {age === 0
                ? t('postedToday')
                : `${t('posted')} ${age} ${age === 1 ? t('dayAgo') : t('daysAgo')}`}
            </span>
          </div>

          <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#4B362D]">{r.crop}</h2>
              <p className="mt-1 text-sm font-semibold text-[#665A52]">
                {r.buyerName} <span className="text-[9px] font-bold text-[#7A936F]">· {r.buyerType}</span>
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#8D837B]">
                {t('maximumBudget')}
              </p>
              <p className="mt-1 text-lg font-extrabold text-[#2D5A27]">
                {peso(r.budget)} / {r.unitCode}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 border-y border-[#EEE8E1] py-4 sm:grid-cols-4">
            <ReqStat
              icon="box"
              label={t('quantityNeeded')}
              value={`${amount(r.quantity)} ${r.unitCode}`}
              sub={r.minQuantity !== null ? `${t('minimum')} ${amount(r.minQuantity)} ${r.unitCode}` : undefined}
            />
            <ReqStat
              icon="map"
              label={t('deliveryTo')}
              value={r.place}
              sub={r.maxDistanceKm !== null ? `${t('within')} ${amount(r.maxDistanceKm)} km` : undefined}
            />
            <ReqStat
              icon="calendar"
              label={t('neededBy')}
              value={shortDate(r.neededBy, localeForLanguage(language))}
            />
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-[#958A81]">
                {t('buyerNote')}
              </p>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#61574F]">
                {r.notes ? `“${r.notes}”` : '—'}
              </p>
            </div>
          </div>

          {fitError && (
            <div className="mt-4">
              <Notice>{translateServerMessage(fitError, t)}</Notice>
            </div>
          )}

          {fit && (
            <div className="mt-4 rounded-xl bg-[#F7F4EF] p-3 text-xs text-[#4C423B]">
              {fit.length === 0 ? (
                <p>{t('noFittingListings')}</p>
              ) : (
                <ul className="space-y-1">
                  {fit.map((f) => (
                    <li key={f.listingId} className="flex justify-between gap-3">
                      <span className="font-semibold">{f.title}</span>
                      <b className="text-[#2D5A27]">
                        {f.score.toFixed(1)}% {t('fit')}
                      </b>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-row items-center justify-between gap-4 border-t border-[#E9E2DA] bg-[#F7F4EF] p-5 md:flex-col md:justify-center md:border-l md:border-t-0">
          <div className="text-center">
            <p className="text-2xl font-extrabold text-[#5C4033]">{r.fittingListings}</p>
            <p className="text-[9px] font-bold uppercase tracking-wider text-[#8C8178]">
              {t('ofYourListingsFit')}
            </p>
          </div>
          <button disabled={pending} onClick={check} className="btn-primary whitespace-nowrap">
            {pending ? t('checking') : t('showFittingListings')}
            {' '}<Icon name="arrow" size={15} />
          </button>
        </div>
      </div>
    </article>
  )
}



function ReqStat({
  icon,
  label,
  value,
  sub,
}: {
  icon: IconName
  label: string
  value: string
  sub?: string
}) {
  return (
    <div className="flex gap-2">
      <Icon name={icon} size={16} className="mt-0.5 text-[#8A674F]" />
      <div>
        <p className="text-[9px] font-bold uppercase tracking-wider text-[#958A81]">{label}</p>
        <p className="mt-1 text-xs font-bold text-[#4C423B]">{value}</p>
        {sub && <p className="mt-0.5 text-[10px] text-[#8B8178]">{sub}</p>}
      </div>
    </div>
  )
}


function CreateForms({
  initialRole = 'SELLER',
  editingListingId = null,
}: {
  initialRole?: 'SELLER' | 'BUYER'
  editingListingId?: number | null
}) {
  const { t } = useLanguage()
  const [tab, setTab] = useState<'seller' | 'buyer'>(
    initialRole === 'SELLER' ? 'seller' : 'buyer'
  )

  return (
    <div className="mx-auto max-w-[880px] px-5 py-9">
      <PageHeader
        eyebrow={t('createOpportunity')}
        title={
          tab === 'seller'
            ? t('postYourHarvest')
            : t('tellSellersWhatYouNeed')
        }
        subtitle={
          tab === 'seller'
            ? t('sellerFormDescription')
            : t('buyerFormDescription')
        }
      />

      <div className="overflow-hidden rounded-2xl border border-[#DED6CC] bg-white shadow-[0_12px_40px_rgba(77,54,42,.08)]">
        <div className="grid grid-cols-2 border-b border-[#E6DFD6] bg-[#F5F1EC] p-2">
          <button
            onClick={() => setTab('seller')}
            className={`rounded-xl py-3 text-sm font-bold transition ${
              tab === 'seller'
                ? 'bg-white text-[#2D5A27] shadow-sm'
                : 'text-[#897E75]'
            }`}
          >
            {t('sellerPostCropListing')}
          </button>

          <button
            onClick={() => setTab('buyer')}
            className={`rounded-xl py-3 text-sm font-bold transition ${
              tab === 'buyer'
                ? 'bg-white text-[#2D5A27] shadow-sm'
                : 'text-[#897E75]'
            }`}
          >
            {t('buyerSubmitRequest')}
          </button>
        </div>

        {tab === 'seller' ? (
          <SellerForm editingListingId={editingListingId} />
        ) : (
          <BuyerForm />
        )}
      </div>
    </div>
  )
}





function SellerForm({

  editingListingId = null,
}: {
  editingListingId?: number | null
}) {
  const { t } = useLanguage()
  const [catalog, setCatalog] = useState<CatalogData | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [loadMessage, setLoadMessage] = useState('')
  const [loadingDraft, setLoadingDraft] = useState(editingListingId !== null)
  const [form, setForm] = useState<Record<string, string>>({})
  const [result, setResult] = useState<ListingState | null>(null)
  const [pending, startTransition] = useTransition()
  const [savedImages, setSavedImages] = useState<{ path: string; url: string }[]>([])
  const [newImages, setNewImages] = useState<File[]>([])
  const [pendingImageUploads, setPendingImageUploads] = useState<
    { signature: string; path: string }[]
  >([])
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([])
  const [imagesChanged, setImagesChanged] = useState(false)
  const [uploadingImages, setUploadingImages] = useState(false)
  const [imageErrorKeys, setImageErrorKeys] = useState<string[]>([])
  const [createdListingId, setCreatedListingId] = useState<number | null>(null)

  useEffect(() => {
    const previewUrls = newImages.map((file) => URL.createObjectURL(file))
    setNewImagePreviews(previewUrls)

    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [newImages])

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const catalogData = await getCatalogAction()

        if (cancelled) return

        if (!catalogData) {
          setLoadFailed(true)
          return
        }

        setCatalog(catalogData)

        if (editingListingId !== null) {
          setLoadingDraft(true)

          const draftResult = await getDraftListingAction(editingListingId)

          if (cancelled) return

          if (!draftResult.ok) {
            setLoadMessage(draftResult.error)
            return
          }

          const draft = draftResult.data
          setSavedImages(draft.images)
          setImagesChanged(false)
          const locations = catalogData.locations
          const isCustomBarangay = Boolean(draft.customBarangay)

          const savedLocation = locations.find(
            (l) => l.id === draft.locationId,
          )

          const city = isCustomBarangay
            ? savedLocation
            : locations.find((l) => l.id === savedLocation?.parentId)

          const province = locations.find(
            (l) => l.id === city?.parentId,
          )

          setForm({
            title: draft.title,
            cropTypeId: String(draft.cropTypeId),
            customCropName: draft.customCropName,
            unitId: String(draft.unitId),
            quantity: String(draft.quantity),
            minOrder: draft.minOrder === null ? '' : String(draft.minOrder),
            price: String(draft.price),
            provinceId: province ? String(province.id) : '',
            cityId: city ? String(city.id) : '',
            barangayId: isCustomBarangay
              ? 'other'
              : String(draft.locationId),
            customBarangay: draft.customBarangay,
            availableFrom: draft.availableFrom,
            availableUntil: draft.availableUntil,
            description: draft.description,
          })
        }
      } catch {
        if (!cancelled) setLoadFailed(true)
      } finally {
        if (!cancelled) setLoadingDraft(false)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [editingListingId])

  const setMany = (patch: Record<string, string>) =>
    setForm((c) => ({ ...c, ...patch }))

  const set = (key: string, value: string) => setMany({ [key]: value })

  const crops = catalog?.crops ?? []
  const locations = catalog?.locations ?? []
  const selectedCrop = crops.find((c) => String(c.id) === form.cropTypeId)
  const categories = [...new Set(crops.map((c) => c.category))]
  const regionName =
    locations.find((l) => l.type === 'REGION')?.name ?? 'Caraga (Region XIII)'

  const provinces = locations.filter((l) => l.type === 'PROVINCE')
  const cities = locations.filter((l) => String(l.parentId) === form.provinceId)
  const barangays = locations.filter((l) => String(l.parentId) === form.cityId)

  const isOtherBarangay = form.barangayId === 'other'

  const addImages = (files: File[]) => {
    const errors: string[] = []
    const additions: File[] = []
    const existingSignatures = new Set(
      newImages.map((file) => `${file.name}:${file.size}:${file.lastModified}`),
    )

    for (const file of files) {
      if (!(LISTING_IMAGE_TYPES as readonly string[]).includes(file.type)) {
        errors.push('imageTypeInvalid')
        continue
      }

      if (file.size > MAX_LISTING_IMAGE_BYTES) {
        errors.push('imageTooLarge')
        continue
      }

      if (file.size === 0) {
        errors.push('imageEmpty')
        continue
      }

      if (savedImages.length + newImages.length + additions.length >= MAX_LISTING_IMAGES) {
        errors.push('imageLimitReached')
        continue
      }

      const signature = `${file.name}:${file.size}:${file.lastModified}`
      if (!existingSignatures.has(signature)) {
        existingSignatures.add(signature)
        additions.push(file)
      }
    }

    if (additions.length > 0) {
      setNewImages((current) => [...current, ...additions])
      setImagesChanged(true)
    }
    setImageErrorKeys([...new Set(errors)])
  }

  const removeNewImage = (index: number) => {
    const file = newImages[index]
    if (!file) return

    const signature = `${file.name}:${file.size}:${file.lastModified}`
    const pendingUpload = pendingImageUploads.find(
      (upload) => upload.signature === signature,
    )
    setNewImages((current) => current.filter((_, currentIndex) => currentIndex !== index))
    setPendingImageUploads((current) =>
      current.filter((upload) => upload.signature !== signature),
    )
    setImagesChanged(true)
    setImageErrorKeys([])

    if (pendingUpload) {
      void (async () => {
        try {
          const { error } = await createBrowserSupabaseClient()
            .storage.from(LISTING_IMAGES_BUCKET)
            .remove([pendingUpload.path])
          if (error) {
            console.error('LISTING IMAGE REMOVE ERROR:', error.message, error.name)
            setImageErrorKeys(['imageCleanupFailed'])
          }
        } catch (error) {
          console.error('LISTING IMAGE REMOVE ERROR:', error)
          setImageErrorKeys(['imageCleanupFailed'])
        }
      })()
    }
  }

  const saveImages = async (listingId: number) => {
    setImageErrorKeys([])
    setUploadingImages(newImages.length > 0)
    const uploadsBySignature = new Map(
      pendingImageUploads.map((upload) => [upload.signature, upload.path]),
    )
    let failureKey = 'imageUploadFailed'

    try {
      const supabase = createBrowserSupabaseClient()
      for (const file of newImages) {
        const signature = `${file.name}:${file.size}:${file.lastModified}`
        if (uploadsBySignature.has(signature)) continue

        const extension =
          file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp'
        const path = `${listingId}/${crypto.randomUUID()}.${extension}`
        const { error } = await supabase.storage
          .from(LISTING_IMAGES_BUCKET)
          .upload(path, file, {
            cacheControl: '3600',
            contentType: file.type,
            upsert: false,
          })

        if (error) {
          console.error('LISTING IMAGE UPLOAD ERROR:', error.message, error.name)
          throw new Error('upload')
        }
        uploadsBySignature.set(signature, path)
        setPendingImageUploads(
          Array.from(uploadsBySignature, ([fileSignature, imagePath]) => ({
            signature: fileSignature,
            path: imagePath,
          })),
        )
      }

      const uploadedPaths = newImages.map((file) =>
        uploadsBySignature.get(`${file.name}:${file.size}:${file.lastModified}`),
      ).filter((path): path is string => Boolean(path))
      failureKey = 'imageSyncFailed'
      const result = await saveListingImagesAction(listingId, [
        ...savedImages.map((image) => image.path),
        ...uploadedPaths,
      ])

      if (!result.ok) {
        console.error('LISTING IMAGE REFERENCE SAVE ERROR:', result.error)
        throw new Error('sync')
      }

      const publicClient = createBrowserSupabaseClient()
      setSavedImages((current) => [
        ...current,
        ...uploadedPaths.map((path) => ({
          path,
          url: publicClient.storage.from(LISTING_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl,
        })),
      ])
      setNewImages([])
      setPendingImageUploads([])
      setImagesChanged(false)
      return true
    } catch (error) {
      console.error('LISTING IMAGE SAVE ERROR:', error)
      setPendingImageUploads(
        Array.from(uploadsBySignature, ([signature, path]) => ({ signature, path })),
      )
      setImageErrorKeys([failureKey])
      return false
    } finally {
      setUploadingImages(false)
    }
  }

  const submit = (status: 'DRAFT' | 'ACTIVE') => {
    setResult(null)

    startTransition(async () => {
      const input = {
        ...form,
        locationId: isOtherBarangay
          ? form.cityId ?? ''
          : form.barangayId ?? '',
        customBarangay: isOtherBarangay
          ? form.customBarangay ?? ''
          : '',
        status,
      }

      let listingId = editingListingId ?? createdListingId
      let res: ListingState

      if (listingId !== null) {
        res = await updateDraftListingAction(listingId, input)

        if (res.ok && status === 'ACTIVE') {
          res = await setListingStatusAction(listingId, 'ACTIVE')
        }
      } else {
        res = await createListingAction(input)
        if (res.ok) listingId = res.listingId ?? null
      }

      setResult(res)

      if (!res.ok) return

      if (listingId !== null && imagesChanged) {
        if (editingListingId === null) setCreatedListingId(listingId)
        const imagesSaved = await saveImages(listingId)
        if (!imagesSaved) return
      }

      if (editingListingId === null) {
        setForm({})
        setSavedImages([])
        setNewImages([])
        setImagesChanged(false)
        setImageErrorKeys([])
        setCreatedListingId(null)
      }
    })
  }

  const message =
    result?.error ?? Object.values(result?.fieldErrors ?? {})[0]

  return (
    <form
      className="p-6 md:p-8"
      onSubmit={(e) => {
        e.preventDefault()
        submit('ACTIVE')
      }}
    >
      {loadFailed && (
        <p className="mb-5 rounded-xl border border-[#E8C9C0] bg-[#FAECE8] p-3 text-xs text-[#8E4034]">
          {t('loadCropsError')}
        </p>
      )}

      {loadMessage && (
        <p className="mb-5 rounded-xl border border-[#E8C9C0] bg-[#FAECE8] p-3 text-xs text-[#8E4034]">
      {translateServerMessage(loadMessage, t)}
        </p>
      )}

      {loadingDraft && (
        <p className="mb-5 text-xs text-[#81766D]">
          {t('loadingSavedDraft')}
        </p>
      )}

      <FormSection n="01" title={t('cropBasics')}>
        <Field label={t('listingTitle')} wide>
          <input
            value={form.title ?? ''}
            onChange={(e) => set('title', e.target.value)}
            placeholder={t('cropTitlePlaceholder')}
          />
        </Field>

        <Field label={t('cropType')}>
          <select
            value={form.cropTypeId ?? ''}
            onChange={(e) =>
              setMany({
                cropTypeId: e.target.value,
                unitId: '',
                customCropName: '',
              })
            }
          >
            <option value="">{t('selectCropType')}</option>
            {categories.map((category) => (
              <optgroup key={category} label={category}>
                {crops
                  .filter((c) => c.category === category)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </Field>

        {form.cropTypeId === '11' && (
          <Field label={t('enterCropName')}>
            <input
              type="text"
              maxLength={150}
              value={form.customCropName ?? ''}
              onChange={(e) => set('customCropName', e.target.value)}
              placeholder={t('customCropPlaceholder')}
            />
          </Field>
        )}

        <Field label={t('sellingUnit')}>
          <select
            value={form.unitId ?? ''}
            onChange={(e) => set('unitId', e.target.value)}
            disabled={!selectedCrop}
          >
            <option value="">
              {selectedCrop ? t('selectUnit') : t('chooseCropFirst')}
            </option>
            {(selectedCrop?.units ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.code})
              </option>
            ))}
          </select>
        </Field>
      </FormSection>

      <FormSection n="02" title={t('quantityPricing')}>
        <Field label={t('quantityAvailable')}>
          <input
            type="number"
            min="0"
            step="any"
            value={form.quantity ?? ''}
            onChange={(e) => set('quantity', e.target.value)}
            placeholder={t('quantityPlaceholder')}
          />
        </Field>

        <Field label={t('minimumOrderQuantity')}>
          <input
            type="number"
            min="0"
            step="any"
            value={form.minOrder ?? ''}
            onChange={(e) => set('minOrder', e.target.value)}
            placeholder={t('minimumOrderPlaceholder')}
          />
        </Field>

        <Field label={t('pricePerUnit')}>
          <input
            type="number"
            min="0"
            step="any"
            value={form.price ?? ''}
            onChange={(e) => set('price', e.target.value)}
            placeholder={t('pricePlaceholder')}
          />
        </Field>
      </FormSection>

      <FormSection n="03" title={t('locationAvailability')}>
        <Field label={t('region')}>
          <select disabled value="region">
            <option value="region">{regionName}</option>
          </select>
        </Field>

        <Field label={t('province')}>
          <select
            value={form.provinceId ?? ''}
            onChange={(e) =>
              setMany({
                provinceId: e.target.value,
                cityId: '',
                barangayId: '',
                customBarangay: '',
              })
            }
          >
            <option value="">{t('selectProvince')}</option>
            {provinces.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('cityMunicipality')}>
          <select
            value={form.cityId ?? ''}
            onChange={(e) =>
              setMany({
                cityId: e.target.value,
                barangayId: '',
                customBarangay: '',
              })
            }
            disabled={!form.provinceId}
          >
            <option value="">{t('selectCityMunicipality')}</option>
            {cities.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('barangay')}>
          <select
            value={form.barangayId ?? ''}
            onChange={(e) =>
              setMany({
                barangayId: e.target.value,
                customBarangay: '',
              })
            }
            disabled={!form.cityId}
          >
            <option value="">{t('selectBarangay')}</option>
            {barangays.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
            <option value="other">{t('otherBarangay')}</option>
          </select>
        </Field>

        {isOtherBarangay && (
         <Field label={t('enterBarangayName')}>
            <input
              type="text"
              maxLength={150}
              value={form.customBarangay ?? ''}
              onChange={(e) => set('customBarangay', e.target.value)}
              placeholder={t('enterBarangayName')}
            />
          </Field>
        )}

        <Field label={t('availableFrom')}>
          <input
            type="date"
            value={form.availableFrom ?? ''}
            onChange={(e) => set('availableFrom', e.target.value)}
          />
        </Field>

        <Field label={t('availableUntil')}>
          <input
            type="date"
            value={form.availableUntil ?? ''}
            onChange={(e) => set('availableUntil', e.target.value)}
          />
        </Field>
      </FormSection>

      <FormSection n="04" title={t('storyPhotos')}>
        <Field label={t('description')} wide>
          <textarea
            rows={4}
            value={form.description ?? ''}
            onChange={(e) => set('description', e.target.value)}
            placeholder={t('sellerDescriptionPlaceholder')}
          />
        </Field>

        <div className="col-span-full">
          <p className="form-label">{t('listingImages')}</p>
          <div className="mt-2 rounded-xl border border-dashed border-[#BFB3A8] bg-[#FAF8F5] p-4 text-xs text-[#81766D]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="btn-secondary inline-flex cursor-pointer items-center gap-2 px-4 py-2">
                <Icon name="upload" size={15} />
                {t('addCropImages')}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={pending || savedImages.length + newImages.length >= MAX_LISTING_IMAGES}
                  onChange={(event) => {
                    addImages(Array.from(event.currentTarget.files ?? []))
                    event.currentTarget.value = ''
                  }}
                  className="sr-only"
                />
              </label>
              <span className="text-[10px]">{savedImages.length + newImages.length}/{MAX_LISTING_IMAGES}</span>
            </div>
            <p className="mt-2 text-[10px] leading-5">{t('imageUploadHelp')}</p>

            {uploadingImages && (
              <p className="mt-3 font-semibold text-[#5C4033]">{t('uploadingImages')}</p>
            )}

            {imageErrorKeys.map((key) => (
              <p key={key} className="mt-2 text-xs font-semibold text-[#8E4034]">
                {t(key)}
              </p>
            ))}

            {(savedImages.length > 0 || newImages.length > 0) && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {savedImages.map((image, index) => (
                  <div key={image.path} className="relative overflow-hidden rounded-lg border border-[#DED6CD] bg-white">
                    <ListingPhoto
                      src={image.url}
                      alt={`${t('listingImageAlt')} ${index + 1}`}
                      className="h-32 w-full"
                    />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setSavedImages((current) => current.filter((entry) => entry.path !== image.path))
                        setImagesChanged(true)
                        setImageErrorKeys([])
                      }}
                      aria-label={`${t('removeImage')} ${index + 1}`}
                      className="absolute right-2 top-2 rounded-md bg-white/95 px-2 py-1 text-[10px] font-bold text-[#8E4034] shadow"
                    >
                      {t('removeImage')}
                    </button>
                  </div>
                ))}
                {newImages.map((file, index) => (
                  <div key={`${file.name}:${file.size}:${file.lastModified}`} className="relative overflow-hidden rounded-lg border border-[#DED6CD] bg-white">
                    <ListingPhoto
                      src={newImagePreviews[index]}
                      alt={`${t('listingImageAlt')} ${savedImages.length + index + 1}`}
                      className="h-32 w-full"
                    />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => removeNewImage(index)}
                      aria-label={`${t('removeImage')} ${savedImages.length + index + 1}`}
                      className="absolute right-2 top-2 rounded-md bg-white/95 px-2 py-1 text-[10px] font-bold text-[#8E4034] shadow"
                    >
                      {t('removeImage')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </FormSection>

      {message && (
        <p
          className={`mb-5 rounded-xl border p-3 text-xs ${
            result?.ok
              ? 'border-[#BFD3B8] bg-[#EEF4EB] text-[#2D5A27]'
              : 'border-[#E8C9C0] bg-[#FAECE8] text-[#8E4034]'
          }`}
        >
          {message && translateServerMessage(message, t)}
        </p>
      )}
{result?.ok && (
  <p className="mb-5 rounded-xl border border-[#BFD3B8] bg-[#EEF4EB] p-3 text-xs text-[#2D5A27]">
    {editingListingId !== null
      ? `${t('listingDraftUpdated')} ${editingListingId}).`
      : `${t('listingSaved')} ${result.listingId}).`}
  </p>
)}

      <div className="flex justify-end gap-3 border-t border-[#ECE6DF] pt-6">
        <button
          type="button"
          disabled={pending || !catalog || loadingDraft}
          onClick={() => submit('DRAFT')}
          className="btn-secondary px-5"
        >
          {pending && editingListingId !== null ? t('saving'): t('saveAsDraft')}
        </button>

        <button
          type="submit"
          disabled={pending || !catalog || loadingDraft}
          className="btn-primary px-5"
        >
          {pending ? t('saving') : t('publishActiveListing')}{' '}
          <Icon name="arrow" size={15} />
        </button>
      </div>
    </form>
  )
}



function BuyerForm() {
  const { t } = useLanguage()
  const [catalog, setCatalog] = useState<CatalogData | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [form, setForm] = useState<Record<string, string>>({})
  const [result, setResult] = useState<ActionState | null>(null)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    let cancelled = false
    getCatalogAction()
      .then((data) => {
        if (cancelled) return
        if (data) setCatalog(data)
        else setLoadFailed(true)
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const setMany = (patch: Record<string, string>) => setForm((c) => ({ ...c, ...patch }))
  const set = (key: string, value: string) => setMany({ [key]: value })

  const crops = catalog?.crops ?? []
  const locations = catalog?.locations ?? []
  const selectedCrop = crops.find((c) => String(c.id) === form.cropTypeId)
  const categories = [...new Set(crops.map((c) => c.category))]
  const regionName = locations.find((l) => l.type === 'REGION')?.name ?? 'Caraga (Region XIII)'
  const provinces = locations.filter((l) => l.type === 'PROVINCE')
  const cities = locations.filter((l) => String(l.parentId) === form.provinceId)
  const barangays = locations.filter((l) => String(l.parentId) === form.cityId)
  const distance = form.maxDistance ?? '50'
  const isOtherBarangay = form.barangayId === 'other'

  const submit = () => {
    setResult(null)
    startTransition(async () => {
      const res = await createRequestAction({
        ...form,
        maxDistance: distance,
        locationId: isOtherBarangay
          ? form.cityId ?? ''
          : form.barangayId ?? '',
        customBarangay: isOtherBarangay
          ? form.customBarangay ?? ''
          : '',
      })
      setResult(res)
      if (res.ok) setForm({})
    })
  }

  const problem = result && !result.ok ? (result.error ?? Object.values(result.fieldErrors ?? {})[0]) : null

  return (
    <form
      className="p-6 md:p-8"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      {loadFailed && (
        <div className="mb-5">
          <Notice>{t('loadCropsError')}</Notice>
        </div>
      )}

      <FormSection n="01" title={t('whatDoYouNeed')}>
        <Field label={t('cropType')}>
  <select
    value={form.cropTypeId ?? ''}
    onChange={(e) =>
      setMany({
        cropTypeId: e.target.value,
        unitId: '',
        customCropName: '',
      })
    }
  >
    <option value="">{t('selectCropType')}</option>
    {categories.map((category) => (
      <optgroup key={category} label={category}>
        {crops
          .filter((c) => c.category === category)
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
      </optgroup>
    ))}
  </select>
</Field>

{form.cropTypeId === '11' && (
  <Field label={t('enterCropName')}>
    <input
      type="text"
      maxLength={150}
      value={form.customCropName ?? ''}
      onChange={(e) => set('customCropName', e.target.value)}
      placeholder={t('customCropPlaceholder')}
    />
  </Field>
)}

        <Field label={t('unit')}>
          <select
            value={form.unitId ?? ''}
            onChange={(e) => set('unitId', e.target.value)}
            disabled={!selectedCrop}
          >
            <option value="">{selectedCrop ? t('selectUnit') : t('chooseCropFirst')}</option>
            {(selectedCrop?.units ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.code})
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('quantityNeededLabel')}>
          <input
            type="number"
            min="0"
            step="any"
            value={form.quantity ?? ''}
            onChange={(e) => set('quantity', e.target.value)}
            placeholder="100"
          />
        </Field>

        <Field label={t('minimumQuantityAcceptable')}>
          <input
            type="number"
            min="0"
            step="any"
            value={form.minQuantity ?? ''}
            onChange={(e) => set('minQuantity', e.target.value)}
            placeholder="50"
          />
        </Field>

        <Field label={t('maximumBudgetPerUnit')} wide>
          <input
            type="number"
            min="0"
            step="any"
            value={form.budget ?? ''}
            onChange={(e) => set('budget', e.target.value)}
            placeholder="1200.00"
          />
        </Field>
      </FormSection>

      <FormSection n="02" title={t('deliveryDetails')}>
        <Field label={t('deliveryRegion')}>
          <select disabled value="region">
            <option value="region">{regionName}</option>
          </select>
        </Field>

        <Field label={t('province')}>
          <select
            value={form.provinceId ?? ''}
            onChange={(e) =>
              setMany({
                provinceId: e.target.value,
                cityId: '',
                barangayId: '',
                customBarangay: '',
              })
            }
          >
            <option value="">{t('selectProvince')}</option>
            {provinces.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('cityMunicipality')}>
          <select
            value={form.cityId ?? ''}
            onChange={(e) =>
              setMany({
                cityId: e.target.value,
                barangayId: '',
                customBarangay: '',
              })
            }
            disabled={!form.provinceId}
          >
            <option value="">{t('selectCityMunicipality')}</option>
            {cities.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('barangayDistanceHelp')}>
          <select
            value={form.barangayId ?? ''}
            onChange={(e) =>
              setMany({
                barangayId: e.target.value,
                customBarangay: '',
              })
            }
            disabled={!form.cityId}
          >
            <option value="">{t('selectBarangay')}</option>
            {barangays.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
            <option value="other">{t('otherBarangay')}</option>
          </select>
        </Field>

        {isOtherBarangay && (
          <Field label={t('enterBarangayName')} wide>
            <input
              type="text"
              maxLength={150}
              value={form.customBarangay ?? ''}
              onChange={(e) => set('customBarangay', e.target.value)}
              placeholder={t('enterYourBarangayName')}
            />
          </Field>
        )}

        <Field label={t('neededBy')}>
          <input
            type="date"
            value={form.neededBy ?? ''}
            onChange={(e) => set('neededBy', e.target.value)}
          />
        </Field>

        <Field label={t('maximumDistance')}>
          <div className="pt-2">
            <input
              type="range"
              className="accent-[#2D5A27]"
              min="10"
              max="150"
              value={distance}
              onChange={(e) => set('maxDistance', e.target.value)}
            />
            <div className="flex justify-between text-[9px] text-[#8A8078]">
              <span>10 km</span>
              <b className="text-[#2D5A27]">{distance} km</b>
              <span>150 km</span>
            </div>
          </div>
        </Field>
      </FormSection>

      <FormSection n="03" title={t('additionalNotes')}>
        <Field label={t('notesForSellers')} wide>
          <textarea
            rows={5}
            value={form.notes ?? ''}
            onChange={(e) => set('notes', e.target.value)}
            placeholder={t('buyerNotesPlaceholder')}
          />
        </Field>
      </FormSection>

      {problem && (
        <div className="mb-5">
          <Notice>{translateServerMessage(problem, t)}</Notice>
        </div>
      )}

      {result?.ok && (
        <div className="mb-5">
          <Notice tone="ok">
            {t('requestSaved')} {result.requestId}).{' '}
            {result.matchCount === null || result.matchCount === undefined
              ? t('matchingCouldNotRun')
              : result.matchCount === 0
                ? t('noActiveListingFits')
                : `${result.matchCount} ${t('matchingListingsFound')}`}
          </Notice>
        </div>
      )}

      <div className="flex justify-end border-t border-[#ECE6DF] pt-6">
        <button type="submit" disabled={pending || !catalog} className="btn-primary px-6">
          {pending ? t('saving') : t('findMatchesPostRequest')} <Icon name="arrow" size={15} />
        </button>
      </div>
    </form>
  )
}


function FormSection({
  n,
  title,
  children,
}: {
  n: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="mb-8">
      <div className="mb-4 flex items-center gap-3">
        <span className="grid size-7 place-items-center rounded-full bg-[#E6EFE2] text-[10px] font-extrabold text-[#2D5A27]">
          {n}
        </span>
        <h3 className="font-serif text-lg font-bold text-[#503A31]">{title}</h3>
        <span className="h-px flex-1 bg-[#ECE6DF]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}
function Field({
  label,
  wide,
  children,
}: {
  label: string
  wide?: boolean
  children: React.ReactNode
}) {
  return (
    <label className={wide ? 'sm:col-span-2' : ''}>
      <span className="form-label">{label}</span>
      <div className="form-field">{children}</div>
    </label>
  )
}

    function Profile({
      user,
      role,
      onEditListing,
    }: {
      user: CropFitUser
      role: 'SELLER' | 'BUYER'
      onEditListing: (id: number) => void
    }) {
  const { t } = useLanguage()
  const isSeller = role === 'SELLER'
  const displayName = (isSeller ? user.sellerName : user.buyerName) ?? user.fullName
  const typeLabel = (isSeller ? user.sellerType : user.buyerType) ?? ''
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-9 lg:px-8">
      <PageHeader
        eyebrow={t('accountActivity')}
        title={isSeller ? t('profileSellerTitle') : t('profileBuyerTitle')}
        subtitle={
          isSeller
            ? t('managePostedCrops')
            : t('trackPurchaseRequests')
        }
      />
      <section className="relative overflow-hidden rounded-2xl border border-[#DCD3C9] bg-white">
        <div className="h-24 bg-[linear-gradient(110deg,#2D5A27,#6E8D58_65%,#CFB06B)]" />
        <div className="px-6 pb-6 md:px-8">
          <div className="-mt-10 flex flex-col gap-5 md:flex-row md:items-start">
            <div className="grid size-22 shrink-0 place-items-center rounded-2xl border-4 border-white bg-[#5C4033] font-serif text-2xl font-bold text-white shadow">
              {initials}
            </div>
            <div className="flex-1 pt-1 md:pt-12">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-2xl font-bold text-[#4B362D]">{displayName}</h2>
                <span className="status active">{t('active')}</span>
              </div>
              <p className="mt-1 text-sm text-[#786F67]">
                {user.fullName}
                {typeLabel && (
                  <>
                    {' '}
                    · <b className="text-[#5C4033]">{typeLabel}</b>
                  </>
                )}
              </p>
            </div>
            <div className="flex gap-2 md:mt-12">
              {user.roles.map((r) => (
                <span key={r} className="role">
                  {r === 'SELLER' ? t('seller') : t('buyer')}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-2 border-t border-[#ECE6DF] pt-5 text-xs sm:grid-cols-2">
            <p>
              <span className="profile-label">{t('email')}</span>
              {user.email}
            </p>
            <p>
              <span className="profile-label">{t('phone')}</span>
              {user.phone || '—'}
            </p>
          </div>
        </div>
      </section>
      <section className="mt-7 overflow-hidden rounded-2xl border border-[#DED6CC] bg-white">
        <div className="flex border-b border-[#E9E3DC] px-5">
          <span className="tab tab-active">{isSeller ? t('myCropListings') : t('profileBuyerTitle')}</span>
        </div>
        <div className="overflow-x-auto">
            {isSeller ? (
              <ListingsTable onEditListing={onEditListing} />
            ) : (
              <RequestsTable />
            )}
          </div>
      </section>
    </div>
  )
}


function RequestsTable() {
  const { language, t } = useLanguage()
  const { loading, error, data, reload } = useRemote(() => getMyRequestsAction())
  const [pending, startTransition] = useTransition()
  const [note, setNote] = useState('')

  const cancel = (id: number) =>
    startTransition(async () => {
      const res = await cancelRequestAction(id)

      if (res.ok) {
        setNote('Request cancelled successfully.')
        reload()
      } else {
        setNote(res.error ?? 'Could not cancel the request.')
      }
    })

  const formatDate = (date: string | null) => {
    if (!date) return t('notSpecified')

    return new Intl.DateTimeFormat(localeForLanguage(language), {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(`${date}T00:00:00`))
  }

  if (loading && !data) {
    return <LoadingBlock text={t('loadingRequests')} />
  }

  if (error) {
    return (
      <div className="p-6">
        <Notice>{translateServerMessage(error, t)}</Notice>
      </div>
    )
  }

  const rows = data ?? []

  if (rows.length === 0) {
    return (
      <div className="p-10 text-center text-sm text-[#776E67]">
        {t('noCropRequestSubmitted')}
      </div>
    )
  }

  return (
    <>
      {note && (
        <div className="p-4">
          <Notice>
            {note === 'Request cancelled successfully.'
              ? t('requestCancelled')
              : translateServerMessage(note, t)}
          </Notice>
        </div>
      )}

      <table>
        <thead>
          <tr>
            <th>{t('cropRequest')}</th>
            <th>{t('quantityNeeded')}</th>
            <th>{t('maximumBudgetTable')}</th>
            <th>{t('neededBy')}</th>
            <th>{t('location')}</th>
            <th>{t('matches')}</th>
            <th>{t('status')}</th>
            <th></th>
          </tr>
        </thead>

        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <b>{r.crop || t('cropRequest')}</b>
              </td>

              <td>
                {amount(r.quantity)} {r.unitCode}
                {r.minQuantity !== null && (
                  <span>
                    <br />
                    {t('minimumLabel')} {amount(r.minQuantity)} {r.unitCode}
                  </span>
                )}
              </td>

              <td>
                <b>{peso(r.budget)}</b> / {r.unitCode}
              </td>

              <td>{formatDate(r.neededBy)}</td>

              <td>{r.place}</td>

              <td>
                <b>{r.matchCount}</b>
                {r.newCount > 0 && (
                  <span> ({r.newCount} {t('newCount')})</span>
                )}
              </td>

              <td>
                <span className={`status ${r.status.toLowerCase()}`}>
                  {localizedStatus(r.status, t)}
                </span>
              </td>

              <td>
                {r.status === 'OPEN' && (
                  <button
                    disabled={pending}
                    onClick={() => cancel(r.id)}
                    className="table-action"
                  >
                    {t('cancel')}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function ListingsTable({
  onEditListing,
}: {
  onEditListing: (id: number) => void
}) {
  const { language, t } = useLanguage()
  const { loading, error, data, reload } = useRemote(() => getMyListingsAction())
  const [pending, startTransition] = useTransition()
  const [note, setNote] = useState('')

  // Get today's date using the user's local calendar date.
  const now = new Date()
  const todayString = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')

  // Format availability dates for display.
  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(localeForLanguage(language), {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(`${date}T00:00:00`))

  const change = (id: number, status: string) =>
    startTransition(async () => {
      const res = await setListingStatusAction(id, status)
      if (res.ok) {
        setNote('')
        reload()
      } else {
        setNote(res.error ?? 'Could not update the listing.')
      }
    })

  if (loading && !data) return <LoadingBlock text={t('loadingYourListings')} />
  if (error) return <div className="p-6"><Notice>{translateServerMessage(error, t)}</Notice></div>

  const rows = data ?? []

  if (rows.length === 0)
    return (
      <div className="p-10 text-center text-sm text-[#776E67]">
        {t('noCropPosted')}
      </div>
    )

  return (
    <>
      {note && <div className="p-4"><Notice>{translateServerMessage(note, t)}</Notice></div>}

      <table>
        <thead>
          <tr>
            <th>{t('listing')}</th>
            <th>{t('status')}</th>
            <th>{t('availability')}</th>
            <th>{t('stockRemaining')}</th>
            <th>{t('price')}</th>
            <th></th>
          </tr>
        </thead>

        <tbody>
          {rows.map((r) => {
            const isExpired =
              r.status === 'ACTIVE' &&
              r.availableUntil !== null &&
              r.availableUntil < todayString

            const displayStatus = isExpired ? 'EXPIRED' : r.status

            return (
              <tr key={r.id}>
                <td>
                  <b>{r.title}</b>
                  <span>
                    {r.crop} · {r.place}
                  </span>
                </td>

                <td>
                  <span
                    className={`status ${isExpired ? 'withdrawn' : r.status.toLowerCase()}`}
                  >
                    {localizedStatus(displayStatus, t)}
                  </span>
                </td>

                <td>
                  <span>
                    {formatDate(r.availableFrom)} –{' '}
                    {r.availableUntil
                      ? formatDate(r.availableUntil)
                      : t('noEndDate')}
                  </span>
                </td>

                <td>
                  {amount(r.quantity)} {r.unitCode}
                </td>

                <td>
                  <b>
                    {peso(r.price)} / {r.unitCode}
                  </b>
                </td>

                <td>
                  <div className="flex gap-2">
                    {/* Edit is now available for ALL listing statuses. */}
                    <button
                      disabled={pending}
                      onClick={() => onEditListing(r.id)}
                      className="table-action"
                    >
                      {t('edit')}
                    </button>

                    {r.status === 'ACTIVE' && (
                      <button
                        disabled={pending}
                        onClick={() => change(r.id, 'WITHDRAWN')}
                        className="table-action"
                      >
                        {t('withdraw')}
                      </button>
                    )}

                    {r.status === 'DRAFT' && (
                      <button
                        disabled={pending}
                        onClick={() => change(r.id, 'ACTIVE')}
                        className="table-action"
                      >
                        {t('publish')}
                      </button>
                    )}

                    {r.status === 'WITHDRAWN' && (
                      <button
                        disabled={pending}
                        onClick={() => change(r.id, 'ACTIVE')}
                        className="table-action"
                      >
                        {t('reactivate')}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}
export default App