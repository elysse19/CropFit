'use server'

import { appAuth, LoginUnavailableError } from '@/lib/app-auth'
import { createClient } from '@/lib/supabase/server'

export type AuthState = {
  ok: boolean
  error?: string
  fieldErrors?: Record<string, string>
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function text(form: FormData, key: string) {
  return String(form.get(key) ?? '').trim()
}

function str(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

export async function loginAction(_: AuthState, form: FormData): Promise<AuthState> {
  const email = text(form, 'email').toLowerCase()
  const password = text(form, 'password')
  if (!emailPattern.test(email) || !password) {
    return { ok: false, error: 'Enter a valid email address and password.' }
  }
  try {
    await appAuth.login(email, password, form.get('remember') === 'on')
    return { ok: true }
   } catch (error) {
    if (error instanceof LoginUnavailableError) {
      return {
        ok: false,
        error: 'We could not reach the server to finish signing you in. Please check your connection and try again.',
      }
    }
    return { ok: false, error: 'The email or password you entered is incorrect.' }
  }
}

export async function signupAction(data: Record<string, string | string[]>): Promise<AuthState> {
  const fullName = str(data.fullName)
  const email = str(data.email).toLowerCase()
  const phone = str(data.phone)
  const password = typeof data.password === 'string' ? data.password : ''
  const submittedRoles = Array.isArray(data.roles) ? data.roles : []
  const roles = submittedRoles.filter((role): role is 'SELLER' | 'BUYER' =>
    ['SELLER', 'BUYER'].includes(role),
  )

  const fieldErrors: Record<string, string> = {}
  if (fullName.length < 2) fieldErrors.fullName = 'Enter your full name.'
  if (!emailPattern.test(email)) fieldErrors.email = 'Enter a valid email address.'
  if (!/^09\d{2}-?\d{3}-?\d{4}$/.test(phone)) fieldErrors.phone = 'Use 09XX-XXX-XXXX format.'
  if (password.length < 8) fieldErrors.password = 'Use at least 8 characters.'
  if (!roles.length) fieldErrors.roles = 'Choose at least one role.'
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors }

  const supabase = await createClient()
  const { data: result, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // The database trigger reads this and creates the rows in your tables.
      data: {
        full_name: fullName,
        phone,
        roles,
        seller: roles.includes('SELLER')
          ? {
              display_name: str(data.displayName),
              seller_type: str(data.sellerType),
              province: str(data.sellerProvince),
              city: str(data.sellerCity),
              barangay: str(data.sellerBarangay),
              about: str(data.about),
            }
          : null,
        buyer: roles.includes('BUYER')
          ? {
              buyer_type: str(data.buyerType),
              business_name: str(data.businessName),
              province: str(data.buyerProvince),
              city: str(data.buyerCity),
              barangay: str(data.buyerBarangay),
            }
          : null,
      },
    },
  })
  
  if (error) console.error('SIGNUP ERROR:', error.message, error.status, error.code)
  if (error || !result.user || result.user.identities?.length === 0) {
    const exists =
      /already|registered/i.test(error?.message ?? '') || result?.user?.identities?.length === 0
    return {
      ok: false,
      error: exists
        ? 'An account with this email already exists.'
        : 'We could not create your account. Please check your details and try again.',
    }
  }

  if (!result.session) {
    return { ok: false, error: 'Account created. Check your email to confirm it, then log in.' }
  }
  return { ok: true }
}

export async function logoutAction(): Promise<AuthState> {
  await appAuth.logout()
  return { ok: true }
}