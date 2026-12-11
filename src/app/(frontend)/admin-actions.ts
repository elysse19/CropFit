'use server'

import { appAuth } from '@/lib/app-auth'
import { createClient } from '@/lib/supabase/server'

export type AdminSummary = {
  totalUsers: number
  suspendedUsers: number
  totalListings: number
  activeListings: number
  totalOrders: number
  pendingOrders: number
  codOutstanding: number
}

export type AdminUserRole = {
  code: string
  label: string
  isCustom: boolean
}

export type AdminUser = {
  id: number
  name: string
  email: string
  status: string
  roles: AdminUserRole[]
  hasBuyerProfile: boolean
  hasSellerProfile: boolean
  createdAt: string
}

export type AdminListing = {
  id: number
  title: string
  crop: string
  seller: string
  quantity: number
  unitCode: string
  price: number
  status: string
  createdAt: string
}

type Loaded<T> = { ok: true; data: T } | { ok: false; error: string }

const ROLE_MANAGEMENT_SETUP_ERROR =
  'Role management is not set up yet. Apply the admin role management migration in Supabase.'
const CUSTOM_ROLE_SETUP_ERROR =
  'Custom role labels are not set up yet. Apply the custom admin role labels migration in Supabase.'

async function adminClient() {
  const user = await appAuth.currentUser()
  if (!user || user.accountStatus !== 'ACTIVE' || !user.roles.includes('ADMIN')) return null
  return createClient()
}

function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null)
}

export async function getAdminSummaryAction(): Promise<Loaded<AdminSummary>> {
  const supabase = await adminClient()
  if (!supabase) return { ok: false, error: 'Admin access is required.' }

  const { data, error } = await supabase.rpc('admin_get_overview')
  if (error) {
    console.error('ADMIN OVERVIEW ERROR:', error.message, error.code)
    return { ok: false, error: 'Could not load the admin overview.' }
  }

  const row = one<any>(data)
  if (!row) {
    console.error('ADMIN OVERVIEW ERROR: The database returned no summary.')
    return { ok: false, error: 'Could not load the admin overview.' }
  }

  return {
    ok: true,
    data: {
      totalUsers: Number(row.total_users),
      suspendedUsers: Number(row.suspended_users),
      totalListings: Number(row.total_listings),
      activeListings: Number(row.active_listings),
      totalOrders: Number(row.total_orders),
      pendingOrders: Number(row.pending_orders),
      codOutstanding: Number(row.cod_outstanding),
    },
  }
}

export async function getAdminUsersAction(): Promise<Loaded<AdminUser[]>> {
  const supabase = await adminClient()
  if (!supabase) return { ok: false, error: 'Admin access is required.' }

  const { data, error } = await supabase
    .from('users')
    .select(
      'user_id, full_name, email, account_status, created_at, user_roles ( roles ( role_code, description ) ), buyer_profiles ( buyer_profile_id ), seller_profiles ( seller_profile_id )',
    )
    .order('created_at', { ascending: false })
    .limit(500)

  if (error) {
    console.error('ADMIN USERS ERROR:', error.message, error.code)
    return { ok: false, error: 'Could not load user accounts.' }
  }

  return {
    ok: true,
    data: (data ?? []).map((row: any) => ({
      id: Number(row.user_id),
      name: row.full_name,
      email: row.email,
      status: row.account_status,
      roles: (row.user_roles ?? [])
        .map((link: any) => one<any>(link.roles))
        .filter((role: any) => typeof role?.role_code === 'string')
        .map((role: any) => ({
          code: role.role_code,
          label: role.role_code.startsWith('CUSTOM_')
            ? role.description ?? role.role_code
            : role.role_code,
          isCustom: role.role_code.startsWith('CUSTOM_'),
        })),
      hasBuyerProfile: Boolean(one<any>(row.buyer_profiles)),
      hasSellerProfile: Boolean(one<any>(row.seller_profiles)),
      createdAt: row.created_at,
    })),
  }
}

export async function setAdminUserRoleAction(
  userId: number,
  roleCode: string,
  action: 'ADD' | 'REMOVE' | 'ADD_CUSTOM' | 'REMOVE_CUSTOM',
): Promise<{ ok: boolean; error?: string }> {
  if (!Number.isInteger(userId) || userId <= 0) {
    return { ok: false, error: 'Choose a valid user account.' }
  }
  if (action === 'ADD_CUSTOM' || action === 'REMOVE_CUSTOM') {
    if (!roleCode.trim() || roleCode.trim().length > 80 || !/[a-z0-9]/i.test(roleCode)) {
      return { ok: false, error: 'Enter a custom role label with 1 to 80 characters.' }
    }
  } else if (!['BUYER', 'SELLER', 'ADMIN'].includes(roleCode)) {
    return { ok: false, error: 'Choose a valid user role.' }
  }
  if (!['ADD', 'REMOVE', 'ADD_CUSTOM', 'REMOVE_CUSTOM'].includes(action)) {
    return { ok: false, error: 'Choose a valid role action.' }
  }

  const supabase = await adminClient()
  if (!supabase) return { ok: false, error: 'Admin access is required.' }

  const { error } = await supabase.rpc('admin_update_user_role', {
    p_user_id: userId,
    p_role_code: roleCode.trim(),
    p_action: action,
  })
  if (error) {
    console.error('ADMIN USER ROLE ERROR:', error.message, error.code)
    if (error.code === 'PGRST202') {
      return {
        ok: false,
        error: action === 'ADD_CUSTOM' || action === 'REMOVE_CUSTOM'
          ? CUSTOM_ROLE_SETUP_ERROR
          : ROLE_MANAGEMENT_SETUP_ERROR,
      }
    }
    if (
      (action === 'ADD_CUSTOM' || action === 'REMOVE_CUSTOM') &&
      error.message === 'INVALID_ROLE_CHANGE'
    ) {
      return { ok: false, error: CUSTOM_ROLE_SETUP_ERROR }
    }
    const knownErrors: Record<string, string> = {
      USER_NOT_FOUND: 'This user account no longer exists.',
      ROLE_NOT_FOUND: 'That user role is not configured.',
      ROLE_NOT_ASSIGNED: 'This account no longer has that role.',
      BUYER_PROFILE_REQUIRED: 'A buyer profile is required before assigning the BUYER role.',
      SELLER_PROFILE_REQUIRED: 'A seller profile is required before assigning the SELLER role.',
      CANNOT_REMOVE_SELF_ADMIN: 'You cannot remove your own ADMIN role.',
      LAST_ACTIVE_ADMIN: 'At least one other active admin must remain.',
      INVALID_ROLE_CHANGE: 'That role change is not allowed.',
      INVALID_ROLE_NAME: 'Enter a custom role label with 1 to 80 characters.',
      ROLE_LIMIT_REACHED: 'The database cannot create any more roles.',
      ADMIN_REQUIRED: 'Admin access is required.',
    }
    return { ok: false, error: knownErrors[error.message] ?? 'Could not update the user role.' }
  }
  return { ok: true }
}

export async function getAdminListingsAction(): Promise<Loaded<AdminListing[]>> {
  const supabase = await adminClient()
  if (!supabase) return { ok: false, error: 'Admin access is required.' }

  const { data, error } = await supabase
    .from('crop_listings')
    .select(`
      listing_id, title, custom_crop_name, crop_type_id, unit_id, quantity_available,
      price_per_unit, status, created_at, seller_profiles ( display_name )
    `)
    .order('created_at', { ascending: false })
    .limit(500)

  if (error) {
    console.error('ADMIN LISTINGS ERROR:', error.message, error.code)
    return { ok: false, error: 'Could not load crop listings.' }
  }

  const cropIds = [...new Set((data ?? []).map((row: any) => row.crop_type_id))]
  const unitIds = [...new Set((data ?? []).map((row: any) => row.unit_id))]
  const [cropsRes, unitsRes] = await Promise.all([
    cropIds.length
      ? supabase.from('crop_types').select('crop_type_id, name').in('crop_type_id', cropIds)
      : Promise.resolve({ data: [], error: null }),
    unitIds.length
      ? supabase.from('units').select('unit_id, code').in('unit_id', unitIds)
      : Promise.resolve({ data: [], error: null }),
  ])

  if (cropsRes.error || unitsRes.error) {
    console.error(
      'ADMIN LISTING CATALOG ERROR:',
      cropsRes.error?.message,
      unitsRes.error?.message,
    )
    return { ok: false, error: 'Could not load crop listing details.' }
  }

  const cropNames = new Map((cropsRes.data ?? []).map((row: any) => [row.crop_type_id, row.name]))
  const unitCodes = new Map((unitsRes.data ?? []).map((row: any) => [row.unit_id, row.code]))

  return {
    ok: true,
    data: (data ?? []).map((row: any) => {
      const crop = row.crop_type_id === 11 && row.custom_crop_name
        ? row.custom_crop_name
        : cropNames.get(row.crop_type_id) ?? 'Crop'
      const seller = one<any>(row.seller_profiles)
      return {
        id: Number(row.listing_id),
        title: row.title || crop,
        crop,
        seller: seller?.display_name ?? 'Seller',
        quantity: Number(row.quantity_available),
        unitCode: unitCodes.get(row.unit_id) ?? '',
        price: Number(row.price_per_unit),
        status: row.status,
        createdAt: row.created_at,
      }
    }),
  }
}

export async function setAdminUserStatusAction(
  userId: number,
  status: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!Number.isInteger(userId) || userId <= 0) {
    return { ok: false, error: 'Choose a valid user account.' }
  }
  if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
    return { ok: false, error: 'Choose a valid account status.' }
  }

  const supabase = await adminClient()
  if (!supabase) return { ok: false, error: 'Admin access is required.' }

  const { error } = await supabase.rpc('admin_set_user_status', {
    p_user_id: userId,
    p_status: status,
  })
  if (error) {
    console.error('ADMIN USER STATUS ERROR:', error.message, error.code)
    const knownErrors: Record<string, string> = {
      USER_NOT_FOUND: 'This user account no longer exists.',
      CANNOT_SUSPEND_SELF: 'You cannot suspend your own admin account.',
      LAST_ACTIVE_ADMIN: 'At least one other active admin must remain.',
      INVALID_ACCOUNT_STATUS: 'That account status is not allowed.',
    }
    return { ok: false, error: knownErrors[error.message] ?? 'Could not update the account.' }
  }
  return { ok: true }
}

export async function setAdminListingStatusAction(
  listingId: number,
  status: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!Number.isInteger(listingId) || listingId <= 0) {
    return { ok: false, error: 'Choose a valid listing.' }
  }
  if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
    return { ok: false, error: 'Choose a valid listing status.' }
  }

  const supabase = await adminClient()
  if (!supabase) return { ok: false, error: 'Admin access is required.' }

  const { error } = await supabase.rpc('admin_set_listing_status', {
    p_listing_id: listingId,
    p_status: status,
  })
  if (error) {
    console.error('ADMIN LISTING STATUS ERROR:', error.message, error.code)
    const knownErrors: Record<string, string> = {
      LISTING_NOT_FOUND: 'This listing no longer exists.',
      LISTING_CANNOT_BE_REACTIVATED: 'This listing has no available stock or its dates have expired.',
      INVALID_LISTING_STATUS: 'That listing status change is not allowed.',
    }
    return { ok: false, error: knownErrors[error.message] ?? 'Could not update the listing.' }
  }
  return { ok: true }
}
