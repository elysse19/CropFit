import 'server-only'

import { createClient } from '@/lib/supabase/server'

export type AppUser = {
  id: string
  email: string
  fullName: string
  phone: string
  roles: ('SELLER' | 'BUYER' | 'ADMIN')[]
  accountStatus: 'ACTIVE' | 'SUSPENDED'
  sellerProfile?: {
    displayName?: string | null
    sellerType?: 'FARMER' | 'COOPERATIVE' | 'TRADER' | 'OTHER' | null
  } | null
  buyerProfile?: {
    businessName?: string | null
    buyerType?: 'INDIVIDUAL' | 'BUSINESS' | 'OTHER' | null
  } | null
}

type Db = Awaited<ReturnType<typeof createClient>>

const USER_SELECT = `
  user_id, full_name, phone, account_status,
  user_roles ( roles ( role_code ) ),
  seller_profiles ( display_name, seller_type ),
  buyer_profiles ( business_name, buyer_type )
`

// Thrown when sign-in could not be finished because Supabase did not answer.
// This is a temporary connection problem. It is NOT the same as a wrong password,
// a missing profile or a suspended account.
export class LoginUnavailableError extends Error {
  constructor() {
    super('The server could not be reached.')
    this.name = 'LoginUnavailableError'
  }
}

// Supabase may return one object or a list. This turns both into one object.
function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null)
}

function formatUser(row: any, email: string): AppUser {
  const seller = one<any>(row.seller_profiles)
  const buyer = one<any>(row.buyer_profiles)
  const roles = (row.user_roles ?? [])
    .map((r: any) => one<any>(r.roles)?.role_code)
    .filter(
      (code: unknown): code is 'SELLER' | 'BUYER' | 'ADMIN' =>
        code === 'SELLER' || code === 'BUYER' || code === 'ADMIN',
    )

  return {
    id: String(row.user_id),
    email,
    fullName: row.full_name,
    phone: row.phone ?? '',
    roles,
    accountStatus: row.account_status,
    sellerProfile: seller
      ? { displayName: seller.display_name, sellerType: seller.seller_type }
      : null,
    buyerProfile: buyer ? { businessName: buyer.business_name, buyerType: buyer.buyer_type } : null,
  }
}

// Three possible answers:
//   found       the profile row exists
//   missing     the database answered and there is no profile row
//   unavailable the request failed, so we do not know
type ProfileResult =
  | { status: 'found'; data: any }
  | { status: 'missing' }
  | { status: 'unavailable' }

async function loadProfile(supabase: Db, authId: string): Promise<ProfileResult> {
  const { data, error } = await supabase
    .from('users')
    .select(USER_SELECT)
    .eq('auth_id', authId)
    .maybeSingle()

  if (error) {
    console.error('PROFILE ERROR:', error.message, error.code)
    return { status: 'unavailable' }
  }
  return data ? { status: 'found', data } : { status: 'missing' }
}

export function createAppAuth() {
  return {
    async currentUser(): Promise<AppUser | null> {
      const supabase = await createClient()

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser()

      if (error || !user) {
        // "Auth session missing" is normal for a visitor who is not signed in.
        if (error && !/session missing/i.test(error.message)) {
          console.warn('CURRENT USER: could not check the session:', error.message)
        }
        return null
      }

      const result = await loadProfile(supabase, user.id)
      if (result.status !== 'found') return null

      return formatUser(result.data, user.email ?? '')
    },

    // "remember" is kept so the screens do not break. Supabase keeps the session in cookies.
    async login(email: string, password: string, _remember = false) {
      const supabase = await createClient()
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })

      // The request never got an answer: a connection problem, not a wrong password.
      if (error?.name === 'AuthRetryableFetchError') {
        console.warn('LOGIN: Supabase could not be reached:', error.message)
        throw new LoginUnavailableError()
      }
      if (error || !data.user) {
        throw new Error('Unable to sign in. Check your email and password.')
      }

      const result = await loadProfile(supabase, data.user.id)

      // The password was correct but the profile check failed. Do NOT sign the user out.
      if (result.status === 'unavailable') {
        throw new LoginUnavailableError()
      }
      if (result.status === 'missing') {
        await supabase.auth.signOut()
        throw new Error('Your user profile could not be found.')
      }

      const profile = result.data
      if (profile.account_status !== 'ACTIVE') {
        await supabase.auth.signOut()
        throw new Error('This account is currently suspended.')
      }
      return formatUser(profile, data.user.email ?? email)
    },

    async logout() {
      const supabase = await createClient()
      await supabase.auth.signOut({ scope: 'global' })
    },
  }
}

export const appAuth = createAppAuth()
