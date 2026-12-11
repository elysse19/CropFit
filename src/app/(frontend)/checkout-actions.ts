'use server'

import { createClient } from '@/lib/supabase/server'

export type PurchaseOrder = {
  id: number
  listingTitle: string
  cropName: string
  unitCode: string
  sellerName: string
  quantity: number
  unitPrice: number
  totalAmount: number
  orderStatus: string
  paymentStatus: string
  createdAt: string
}

export type AdminPurchaseOrder = PurchaseOrder & {
  buyerName: string
  buyerEmail: string
  buyerPhone: string
}

export type SellerPurchaseOrder = PurchaseOrder & {
  buyerName: string
  buyerPhone: string
  buyerLocation: string
}

type Loaded<T> = { ok: true; data: T } | { ok: false; error: string }

const CHECKOUT_SETUP_ERROR =
  'The checkout database setup is missing. Ask your administrator to apply the CropFit checkout migration in Supabase, then try again.'
const SELLER_ORDERS_SETUP_ERROR =
  'Seller order access is not set up yet. Ask your administrator to apply the seller orders migration in Supabase.'

function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null)
}

async function currentProfile() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { supabase, profile: null }

  const { data, error } = await supabase
    .from('users')
    .select(
      'user_id, account_status, buyer_profiles ( buyer_profile_id ), seller_profiles ( seller_profile_id ), user_roles ( roles ( role_code ) )',
    )
    .eq('auth_id', user.id)
    .maybeSingle()

  if (error) {
    console.error('CHECKOUT PROFILE ERROR:', error.message, error.code)
    return { supabase, profile: null }
  }
  return { supabase, profile: data }
}

function isAdmin(profile: any) {
  return (
    profile?.account_status === 'ACTIVE' &&
    (profile.user_roles ?? []).some((link: any) => one<any>(link.roles)?.role_code === 'ADMIN')
  )
}

function mapPurchase(row: any): PurchaseOrder {
  return {
    id: Number(row.order_id),
    listingTitle: row.listing_title,
    cropName: row.crop_name,
    unitCode: row.unit_code,
    sellerName: row.seller_name,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    totalAmount: Number(row.total_amount),
    orderStatus: row.order_status,
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
  }
}

export async function createCodOrderAction(
  listingId: number,
  quantity: number,
): Promise<{ ok: true; orderId: number; totalAmount: number } | { ok: false; error: string }> {
  if (!Number.isInteger(listingId) || listingId <= 0) {
    return { ok: false, error: 'Choose a valid listing.' }
  }
  if (
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    Math.abs(quantity * 100 - Math.round(quantity * 100)) > 1e-8
  ) {
    return { ok: false, error: 'Enter a quantity greater than zero with up to 2 decimal places.' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('place_cod_order', {
    p_listing_id: listingId,
    p_quantity: quantity,
  })

  if (error) {
    console.error('PLACE COD ORDER ERROR:', error.message, error.code)
    if (error.code === 'PGRST202') {
      return { ok: false, error: CHECKOUT_SETUP_ERROR }
    }

    const knownErrors: Record<string, string> = {
      SIGN_IN_REQUIRED: 'Please sign in again.',
      BUYER_REQUIRED: 'Only buyer accounts can place orders.',
      ACCOUNT_INACTIVE: 'This account is suspended.',
      LISTING_UNAVAILABLE: 'This listing is no longer available for purchase.',
      QUANTITY_INVALID: 'Enter a valid order quantity.',
      INSUFFICIENT_STOCK: 'There is not enough stock for that quantity.',
      MINIMUM_ORDER_NOT_MET: 'The quantity is below this listing’s minimum order.',
    }
    return {
      ok: false,
      error: knownErrors[error.message] ?? 'We could not place the order. Please try again.',
    }
  }

  const result = one<any>(data)
  if (!result?.order_id || result.total_amount === undefined) {
    console.error('PLACE COD ORDER ERROR: The database returned no order result.')
    return {
      ok: false,
      error: 'We could not confirm the order. Please refresh and check your purchases.',
    }
  }

  return {
    ok: true,
    orderId: Number(result.order_id),
    totalAmount: Number(result.total_amount),
  }
}

export async function getMyPurchasesAction(): Promise<Loaded<PurchaseOrder[]>> {
  const { supabase, profile } = await currentProfile()
  const buyer = one<any>(profile?.buyer_profiles)
  if (!profile || profile.account_status !== 'ACTIVE') {
    return { ok: false, error: 'Please sign in again.' }
  }
  if (!buyer) return { ok: false, error: 'This account has no buyer profile.' }

  const { data, error } = await supabase
    .from('purchase_orders')
    .select(
      'order_id, listing_title, crop_name, unit_code, seller_name, quantity, unit_price, total_amount, order_status, payment_status, created_at',
    )
    .eq('buyer_profile_id', buyer.buyer_profile_id)
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) {
    console.error('MY PURCHASES ERROR:', error.message, error.code)
    if (error.code === 'PGRST205') {
      return { ok: false, error: CHECKOUT_SETUP_ERROR }
    }
    return { ok: false, error: 'Could not load your purchases.' }
  }
  return { ok: true, data: (data ?? []).map(mapPurchase) }
}

export async function getAdminOrdersAction(): Promise<Loaded<AdminPurchaseOrder[]>> {
  const { supabase, profile } = await currentProfile()
  if (!isAdmin(profile)) return { ok: false, error: 'Admin access is required.' }

  const { data, error } = await supabase
    .from('purchase_orders')
    .select(`
      order_id, listing_title, crop_name, unit_code, seller_name, quantity, unit_price,
      total_amount, order_status, payment_status, created_at,
      buyer_profiles!purchase_orders_buyer_profile_id_fkey (
        users!buyer_profiles_user_id_fkey ( full_name, email, phone )
      )
    `)
    .order('created_at', { ascending: false })
    .limit(500)

  if (error) {
    console.error('ADMIN ORDERS ERROR:', error.message, error.code)
    if (error.code === 'PGRST205') {
      return { ok: false, error: CHECKOUT_SETUP_ERROR }
    }
    return { ok: false, error: 'Could not load the orders.' }
  }

  return {
    ok: true,
    data: (data ?? []).map((row: any) => {
      const buyer = one<any>(row.buyer_profiles)
      const user = one<any>(buyer?.users)
      return {
        ...mapPurchase(row),
        buyerName: user?.full_name ?? 'Buyer',
        buyerEmail: user?.email ?? '',
        buyerPhone: user?.phone ?? '',
      }
    }),
  }
}

export async function getSellerOrdersAction(): Promise<Loaded<SellerPurchaseOrder[]>> {
  const { supabase, profile } = await currentProfile()
  const seller = one<any>(profile?.seller_profiles)
  if (!profile || profile.account_status !== 'ACTIVE') {
    return { ok: false, error: 'Please sign in again.' }
  }
  if (!seller) return { ok: false, error: 'This account has no seller profile.' }

  const { data, error } = await supabase.rpc('seller_list_own_cod_orders')
  if (error) {
    console.error('SELLER ORDERS ERROR:', error.message, error.code)
    if (error.code === 'PGRST202') {
      return { ok: false, error: SELLER_ORDERS_SETUP_ERROR }
    }
    return { ok: false, error: 'Could not load your orders.' }
  }

  return {
    ok: true,
    data: (data ?? []).map((row: any) => ({
      ...mapPurchase(row),
      buyerName: row.buyer_name ?? 'Buyer',
      buyerPhone: row.buyer_phone ?? '',
      buyerLocation: row.buyer_location ?? 'Not provided',
    })),
  }
}

export async function setSellerOrderStatusAction(
  orderId: number,
  status: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return { ok: false, error: 'Choose a valid order.' }
  }
  if (!['CONFIRMED', 'DELIVERED', 'COMPLETED', 'CANCELLED'].includes(status)) {
    return { ok: false, error: 'Choose a valid order status.' }
  }

  const { supabase, profile } = await currentProfile()
  const seller = one<any>(profile?.seller_profiles)
  if (!profile || profile.account_status !== 'ACTIVE' || !seller) {
    return { ok: false, error: 'An active seller account is required.' }
  }

  const { error } = await supabase.rpc('seller_update_cod_order', {
    p_order_id: orderId,
    p_status: status,
  })
  if (error) {
    console.error('SELLER ORDER STATUS ERROR:', error.message, error.code)
    if (error.code === 'PGRST202') {
      return { ok: false, error: SELLER_ORDERS_SETUP_ERROR }
    }
    const knownErrors: Record<string, string> = {
      ORDER_NOT_FOUND: 'This order is not available to your seller account.',
      INVALID_ORDER_STATUS: 'That status change is not allowed.',
      SELLER_REQUIRED: 'An active seller account is required.',
    }
    return {
      ok: false,
      error: knownErrors[error.message] ?? 'Could not update this order.',
    }
  }
  return { ok: true }
}

export async function setAdminOrderStatusAction(
  orderId: number,
  status: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return { ok: false, error: 'Choose a valid order.' }
  }
  if (!['CONFIRMED', 'DELIVERED', 'COMPLETED', 'CANCELLED'].includes(status)) {
    return { ok: false, error: 'Choose a valid order status.' }
  }

  const { supabase, profile } = await currentProfile()
  if (!isAdmin(profile)) return { ok: false, error: 'Admin access is required.' }

  const { error } = await supabase.rpc('admin_update_cod_order', {
    p_order_id: orderId,
    p_status: status,
  })
  if (error) {
    console.error('UPDATE ORDER STATUS ERROR:', error.message, error.code)
    const knownErrors: Record<string, string> = {
      INVALID_ORDER_STATUS: 'That status change is not allowed.',
      ORDER_NOT_FOUND: 'This order no longer exists.',
      ADMIN_REQUIRED: 'Admin access is required.',
    }
    return { ok: false, error: knownErrors[error.message] ?? 'Could not update the order.' }
  }
  return { ok: true }
}
