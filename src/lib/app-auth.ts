
import 'server-only'

import { createClient } from '@/lib/supabase/server'

export type AppUser = {
  id: string
  email: string
  fullName: string
  phone: string
  roles: ('SELLER' | 'BUYER')[]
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

// Supabase may return one object or a list. This turns both into one object.
function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null)
}

function formatUser(row: any, email: string): AppUser {
  const seller = one<any>(row.seller_profiles)
  const buyer = one<any>(row.buyer_profiles)
  const roles = (row.user_roles ?? [])
    .map((r: any) => one<any>(r.roles)?.role_code)
    .filter((code: unknown): code is 'SELLER' | 'BUYER' => code === 'SELLER' || code === 'BUYER')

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
    buyerProfile: buyer
      ? { businessName: buyer.business_name, buyerType: buyer.buyer_type }
      : null,
  }
}

async function loadProfile(supabase: Db, authId: string) {
  const { data, error } = await supabase
    .from('users')
    .select(USER_SELECT)
    .eq('auth_id', authId)
    .maybeSingle()

  if (error) console.error('PROFILE ERROR:', error.message, error.code)
  return error ? null : data
}

export function createAppAuth() {
  return {
    async currentUser(): Promise<AppUser | null> {
      const supabase = await createClient()

      const { data: { user }, error } = await supabase.auth.getUser()

            if (error || !user) {
        // "Auth session missing" is normal for a visitor who is not signed in.
        if (error && !/session missing/i.test(error.message)) {
          console.warn('CURRENT USER: could not check the session:', error.message)
        }
        return null
      }

      const profile = await loadProfile(supabase, user.id)
      if (!profile) return null

      return formatUser(profile, user.email ?? '')
    },

    // "remember" is kept so the screens do not break. Supabase keeps the session in cookies.
    async login(email: string, password: string, _remember = false) {
      const supabase = await createClient()
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error || !data.user) {
        
        throw new Error('Unable to sign in. Check your email and password.')
      }

      const profile = await loadProfile(supabase, data.user.id)
      if (!profile) {
        await supabase.auth.signOut()
        throw new Error('Your user profile could not be found.')
      }
      if (profile.account_status !== 'ACTIVE') {
        await supabase.auth.signOut()
        throw new Error('This account is currently suspended.')
      }
      return formatUser(profile, data.user.email ?? email)
    },

    async logout() {
      const supabase = await createClient()
      await supabase.auth.signOut()
    },
  }
}

export const appAuth = createAppAuth()
