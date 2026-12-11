'use server'

import { createClient } from '@/lib/supabase/server'
import { listingImageUrl } from '@/lib/listing-images'

type Db = Awaited<ReturnType<typeof createClient>>

// ---------- Shared types ----------

export type Loaded<T> = { ok: true; data: T } | { ok: false; error: string }

export type MarketListing = {
  id: number
  title: string
  crop: string
  category: string
  price: number
  unitCode: string
  unitName: string
  quantity: number
  minOrder: number | null
  availableFrom: string
  availableUntil: string | null
  description: string
  status: string
  sellerName: string
  sellerType: string
  barangay: string
  city: string
  province: string
  place: string
  imageUrls: string[]
}

export type MatchItem = {
  matchId: number
  score: number
  quantityScore: number
  priceScore: number
  locationScore: number
  distanceKm: number | null
  status: string
  listing: MarketListing
}

export type OpenRequest = { id: number; label: string }

export type MyRequest = {
  id: number
  crop: string
  quantity: number
  minQuantity: number | null
  budget: number
  unitCode: string
  unitName: string
  neededBy: string | null
  maxDistanceKm: number | null
  status: string
  place: string
  matchCount: number
  newCount: number
}

export type BuyerRequestView = {
  id: number
  crop: string
  category: string
  unitCode: string
  unitName: string
  quantity: number
  minQuantity: number | null
  budget: number
  neededBy: string | null
  maxDistanceKm: number | null
  notes: string
  createdAt: string
  buyerName: string
  buyerType: string
  place: string
  fittingListings: number
}

export type FitItem = { listingId: number; title: string; score: number }

export type SellerContact = {
  displayName: string
  sellerType: string
  fullName: string
  phone: string
}

export type ActionState = {
  ok: boolean
  error?: string
  fieldErrors?: Record<string, string>
  requestId?: number
  matchCount?: number | null
}

// ---------- Small helpers (not exported) ----------

function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null)
}

function str(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function num(value: unknown) {
  const text = str(value)
  return text === '' ? null : Number(text)
}

function whole(value: unknown) {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : null
}

function isDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

const LISTING_SELECT = `
  listing_id, title, description, quantity_available, min_order_quantity,
  price_per_unit, available_from, available_until, status, created_at, location_id,
  custom_barangay, custom_crop_name,
  crop_type_id, unit_id,
  seller_profiles ( display_name, seller_type ),
  listing_images ( image_url, sort_order, is_primary )
`


type Loc = { id: number; parentId: number | null; name: string; type: string }

async function loadLocations(supabase: Db): Promise<Map<number, Loc>> {
  const { data, error } = await supabase
    .from('locations')
    .select('location_id, parent_location_id, name, location_type')
  if (error) console.error('LOCATIONS ERROR:', error.message)
  const map = new Map<number, Loc>()
  for (const row of (data ?? []) as any[]) {
    map.set(row.location_id, {
      id: row.location_id,
      parentId: row.parent_location_id ?? null,
      name: row.name,
      type: row.location_type,
    })
  }
  return map
}

type Catalog = {
  crops: Map<number, { name: string; category: string }>
  units: Map<number, { code: string; name: string }>
}

// Crop and unit names are loaded separately because listings and requests link to them
// through the crop_type_units table (a composite key), not through a direct relationship.
async function loadCatalog(supabase: Db): Promise<Catalog> {
  const [cropsRes, unitsRes] = await Promise.all([
    supabase.from('crop_types').select('crop_type_id, name, crop_categories ( name )'),
    supabase.from('units').select('unit_id, code, name'),
  ])
  if (cropsRes.error) console.error('CROPS ERROR:', cropsRes.error.message)
  if (unitsRes.error) console.error('UNITS ERROR:', unitsRes.error.message)
  const crops = new Map<number, { name: string; category: string }>()
  for (const row of (cropsRes.data ?? []) as any[]) {
    crops.set(row.crop_type_id, {
      name: row.name,
      category: one<any>(row.crop_categories)?.name ?? '',
    })
  }
  const units = new Map<number, { code: string; name: string }>()
  for (const row of (unitsRes.data ?? []) as any[]) {
    units.set(row.unit_id, { code: row.code, name: row.name })
  }
  return { crops, units }
}

function placeOf(locs: Map<number, Loc>, locationId: number | null | undefined) {
  const names = { barangay: '', city: '', province: '' }
  let current = locationId ? locs.get(locationId) : undefined
  let guard = 0
  while (current && guard < 6) {
    if (current.type === 'BARANGAY') names.barangay = current.name
    else if (current.type === 'CITY_MUNICIPALITY') names.city = current.name
    else if (current.type === 'PROVINCE') names.province = current.name
    current = current.parentId ? locs.get(current.parentId) : undefined
    guard++
  }
  const label = [names.barangay, names.city].filter(Boolean).join(', ') || names.province || '—'
  return { ...names, label }
}

function mapListing(
  row: any,
  locs: Map<number, Loc>,
  catalog: Catalog,
  supabase: Db,
): MarketListing {
  const crop = catalog.crops.get(row.crop_type_id)
  const unit = catalog.units.get(row.unit_id)
  const seller = one<any>(row.seller_profiles)
  const where = placeOf(locs, row.location_id)

  const customCropName = str(row.custom_crop_name).trim()
  const cropName =
    row.crop_type_id === 11 && customCropName
      ? customCropName
      : crop?.name ?? ''

  const customBarangay = str(row.custom_barangay)
  const barangay = customBarangay || where.barangay

  const place = customBarangay
    ? [customBarangay, where.city].filter(Boolean).join(', ') || where.province || '—'
    : where.label
  const imageUrls = ((row.listing_images ?? []) as {
    image_url: string
    sort_order: number
    is_primary: boolean
  }[])
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
    .map((image) => listingImageUrl(supabase.storage, image.image_url))

  return {
    id: row.listing_id,
    title: row.title || cropName || 'Crop listing',
    crop: cropName,
    category: crop?.category ?? '',
    price: Number(row.price_per_unit),
    unitCode: unit?.code ?? '',
    unitName: unit?.name ?? '',
    quantity: Number(row.quantity_available),
    minOrder: row.min_order_quantity === null ? null : Number(row.min_order_quantity),
    availableFrom: row.available_from,
    availableUntil: row.available_until ?? null,
    description: row.description ?? '',
    status: row.status,
    sellerName: seller?.display_name ?? 'Seller',
    sellerType: seller?.seller_type ?? '',
    barangay,
    city: where.city,
    province: where.province,
    place,
    imageUrls,
  }
}


// Who is signed in, and which profiles do they have?
async function context(supabase: Db) {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data, error } = await supabase
    .from('users')
    .select(
      'user_id, account_status, seller_profiles ( seller_profile_id ), buyer_profiles ( buyer_profile_id )',
    )
    .eq('auth_id', user.id)
    .maybeSingle()
  if (error) {
    console.error('USER CONTEXT ERROR:', error.message, error.code)
    return null
  }
  if (!data || data.account_status !== 'ACTIVE') return null
  const seller = one<any>(data.seller_profiles)
  const buyer = one<any>(data.buyer_profiles)
  return {
    sellerId: (seller?.seller_profile_id ?? null) as number | null,
    buyerId: (buyer?.buyer_profile_id ?? null) as number | null,
  }
}


const SIGN_IN_AGAIN = 'Please sign in again.'

// ---------- Marketplace (buyers) ----------

export async function getMarketplaceAction(): Promise<Loaded<MarketListing[]>> {
  const supabase = await createClient()
  const ctx = await context(supabase)
  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }

  const [res, locs, catalog] = await Promise.all([
    supabase
      .from('crop_listings')
      .select(LISTING_SELECT)
      .eq('status', 'ACTIVE')
      .or(`available_until.is.null,available_until.gte.${today()}`)
      .order('created_at', { ascending: false })
      .limit(200),
    loadLocations(supabase),
    loadCatalog(supabase),
  ])

  if (res.error) {
    console.error('MARKETPLACE ERROR:', res.error.message, res.error.code)
    return { ok: false, error: 'Could not load the listings.' }
  }
  return {
    ok: true,
    data: (res.data ?? []).map((row: any) => mapListing(row, locs, catalog, supabase)),
  }
}

export async function getSellerContactAction(listingId: number): Promise<Loaded<SellerContact>> {
  const supabase = await createClient()
  const ctx = await context(supabase)
  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }
  if (!ctx.buyerId) return { ok: false, error: 'Only buyer accounts can contact sellers.' }
  if (!whole(listingId)) return { ok: false, error: 'Invalid listing.' }

  const { data, error } = await supabase.rpc('get_seller_contact', { p_listing_id: listingId })
  if (error) {
    console.error('CONTACT ERROR:', error.message, error.code)
    return { ok: false, error: 'Could not load the seller contact.' }
  }
  const row = one<any>(data)
  if (!row) return { ok: false, error: 'This listing is no longer available.' }
  return {
    ok: true,
    data: {
      displayName: row.display_name ?? '',
      sellerType: row.seller_type ?? '',
      fullName: row.full_name ?? '',
      phone: row.phone ?? '',
    },
  }
}

// ---------- Seller: own listings ----------

export async function getMyListingsAction(): Promise<Loaded<MarketListing[]>> {
  const supabase = await createClient()
  const ctx = await context(supabase)
  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }
  if (!ctx.sellerId) return { ok: false, error: 'This account has no seller profile.' }

  const [res, locs, catalog] = await Promise.all([
    supabase
      .from('crop_listings')
      .select(LISTING_SELECT)
      .eq('seller_profile_id', ctx.sellerId)
      .order('created_at', { ascending: false })
      .limit(200),
    loadLocations(supabase),
    loadCatalog(supabase),
  ])
  if (res.error) {
    console.error('MY LISTINGS ERROR:', res.error.message, res.error.code)
    return { ok: false, error: 'Could not load your listings.' }
  }
  return {
    ok: true,
    data: (res.data ?? []).map((row: any) => mapListing(row, locs, catalog, supabase)),
  }
}


export async function setListingStatusAction(
  listingId: number,
  status: string,
): Promise<ActionState> {
  if (!['ACTIVE', 'WITHDRAWN', 'DRAFT'].includes(status)) {
    return { ok: false, error: 'Invalid status.' }
  }

  if (!whole(listingId)) {
    return { ok: false, error: 'Invalid listing.' }
  }

  const supabase = await createClient()
  const ctx = await context(supabase)

  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }

  if (!ctx.sellerId) {
    return { ok: false, error: 'Only sellers can change listings.' }
  }

  // Verify ownership and retrieve the availability end date.
  const { data: listing, error: lookupError } = await supabase
    .from('crop_listings')
    .select('available_until')
    .eq('listing_id', listingId)
    .eq('seller_profile_id', ctx.sellerId)
    .maybeSingle()

  if (lookupError) {
    console.error('LISTING LOOKUP ERROR:', lookupError.message, lookupError.code)
    return { ok: false, error: 'Could not verify the listing.' }
  }

  if (!listing) {
    return { ok: false, error: 'Listing not found.' }
  }

  // Do not allow expired listings to become active.
  if (
    status === 'ACTIVE' &&
    listing.available_until !== null &&
    listing.available_until < today()
  ) {
    return {
      ok: false,
      error:
        'This listing has expired. Please edit its availability dates before publishing or reactivating it.',
    }
  }

  const { data, error } = await supabase
    .from('crop_listings')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('listing_id', listingId)
    .eq('seller_profile_id', ctx.sellerId)
    .select('listing_id')

  if (error) {
    console.error('LISTING STATUS ERROR:', error.message, error.code)
    return { ok: false, error: 'Could not update the listing.' }
  }

  if (!data || data.length === 0) {
    return { ok: false, error: 'Listing not found.' }
  }

  return { ok: true }
}


// ---------- Seller: open buyer requests ----------

export async function getBuyerRequestsAction(): Promise<Loaded<BuyerRequestView[]>> {
  const supabase = await createClient()
  const ctx = await context(supabase)

  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }

  if (!ctx.sellerId) {
    return {
      ok: false,
      error: 'Only seller accounts can browse buyer requests.',
    }
  }

  const [res, locs] = await Promise.all([
    supabase.rpc('list_open_requests_with_custom_barangay'),
    loadLocations(supabase),
  ])

  if (res.error) {
    console.error('BUYER REQUESTS ERROR:', res.error.message, res.error.code)
    return { ok: false, error: 'Could not load buyer requests.' }
  }

  return {
    ok: true,
    data: ((res.data ?? []) as any[]).map((row) => {
      const where = placeOf(locs, row.location_id)
      const customBarangay = str(row.custom_barangay)

      const place = customBarangay
        ? [customBarangay, where.city].filter(Boolean).join(', ') ||
          where.province ||
          '—'
        : where.label

      return {
        id: row.request_id,
        crop: row.crop_name,
        category: row.category,
        unitCode: row.unit_code,
        unitName: row.unit_name,
        quantity: Number(row.quantity_needed),
        minQuantity:
          row.min_quantity_acceptable === null
            ? null
            : Number(row.min_quantity_acceptable),
        budget: Number(row.budget_per_unit_max),
        neededBy: row.needed_by ?? null,
        maxDistanceKm:
          row.max_distance_km === null
            ? null
            : Number(row.max_distance_km),
        notes: row.notes ?? '',
        createdAt: row.created_at,
        buyerName: row.buyer_name ?? 'Buyer',
        buyerType: row.buyer_type ?? '',
        place,
        fittingListings: Number(row.fitting_listings ?? 0),
      }
    }),
  }
}

export async function getSellerFitAction(requestId: number): Promise<Loaded<FitItem[]>> {
  const supabase = await createClient()
  const ctx = await context(supabase)
  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }
  if (!ctx.sellerId) return { ok: false, error: 'Only seller accounts can do this.' }
  if (!whole(requestId)) return { ok: false, error: 'Invalid request.' }

  const { data, error } = await supabase.rpc('seller_fit', { p_request_id: requestId })
  if (error) {
    console.error('SELLER FIT ERROR:', error.message, error.code)
    return { ok: false, error: 'Could not check your listings.' }
  }
  return {
    ok: true,
    data: ((data ?? []) as any[]).map((row) => ({
      listingId: row.listing_id,
      title: row.title,
      score: Number(row.score),
    })),
  }
}



// ---------- Buyer: requests ----------

export async function createRequestAction(input: Record<string, string>): Promise<ActionState> {
  const cropTypeId = whole(input.cropTypeId)
  const unitId = whole(input.unitId)

  const isOtherCrop = cropTypeId === 11
  const customCropName = isOtherCrop
    ? str(input.customCropName).trim().replace(/\s+/g, ' ').slice(0, 150)
    : ''

  const isOtherBarangay = input.barangayId === 'other'
  const locationId = whole(input.locationId)
  const customBarangay = isOtherBarangay
    ? str(input.customBarangay).slice(0, 150)
    : ''

  const quantity = num(input.quantity)
  const minQuantity = num(input.minQuantity)
  const budget = num(input.budget)
  const neededByText = str(input.neededBy)
  const neededBy = neededByText === '' ? null : neededByText
  const distanceText = str(input.maxDistance)
  const maxDistance = distanceText === '' ? null : Number(distanceText)
  const notes = str(input.notes).slice(0, 1000)

  const fieldErrors: Record<string, string> = {}

  if (!cropTypeId) fieldErrors.cropTypeId = 'Choose a crop type.'
  if (isOtherCrop && !customCropName)
    fieldErrors.customCropName = 'Enter the name of your custom crop.'
  if (!unitId) fieldErrors.unitId = 'Choose a unit.'
  if (!locationId) fieldErrors.locationId = 'Choose the delivery province, city and barangay.'
  if (isOtherBarangay && !customBarangay)
    fieldErrors.customBarangay = 'Enter your barangay name.'

  if (quantity === null || !Number.isFinite(quantity) || quantity <= 0)
    fieldErrors.quantity = 'Enter a quantity greater than 0.'

  if (
    minQuantity !== null &&
    (!Number.isFinite(minQuantity) || minQuantity <= 0 || (quantity !== null && minQuantity > quantity))
  )
    fieldErrors.minQuantity = 'Minimum quantity must be greater than 0 and not more than the quantity needed.'

  if (budget === null || !Number.isFinite(budget) || budget <= 0)
    fieldErrors.budget = 'Enter a maximum budget greater than 0.'

  if (neededBy && (!isDate(neededBy) || neededBy < today()))
    fieldErrors.neededBy = 'The date needed cannot be in the past.'

  if (maxDistance !== null && (!Number.isFinite(maxDistance) || maxDistance <= 0 || maxDistance > 500))
    fieldErrors.maxDistance = 'Maximum distance must be between 1 and 500 km.'

  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors }

  const supabase = await createClient()
  const ctx = await context(supabase)

  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }
  if (!ctx.buyerId) return { ok: false, error: 'Only buyer accounts can submit requests.' }

  const { data, error } = await supabase
    .from('crop_requests')
    .insert({
      buyer_profile_id: ctx.buyerId,
      crop_type_id: cropTypeId,
      custom_crop_name: customCropName || null,
      unit_id: unitId,
      location_id: locationId,
      custom_barangay: customBarangay || null,
      quantity_needed: quantity,
      min_quantity_acceptable: minQuantity,
      budget_per_unit_max: budget,
      needed_by: neededBy,
      max_distance_km: maxDistance,
      notes: notes || null,
      status: 'OPEN',
    })
    .select('request_id')
    .single()

  if (error) {
    console.error('REQUEST ERROR:', error.message, error.code)

    if (error.code === '23503')
      return { ok: false, error: 'That crop cannot be requested in that unit, or the location is invalid.' }

    if (error.code === '23514')
      return { ok: false, error: 'One of the values is not allowed. Check quantity, budget and dates.' }

    return { ok: false, error: 'We could not save the request. Please try again.' }
  }

  const requestId = data.request_id as number
  const matched = await supabase.rpc('compute_matches', { p_request_id: requestId })

  if (matched.error)
    console.error('MATCH ERROR:', matched.error.message, matched.error.code)

  return {
    ok: true,
    requestId,
    matchCount: matched.error ? null : Number(matched.data),
  }
}

export async function getMyRequestsAction(): Promise<Loaded<MyRequest[]>> {
  const supabase = await createClient()
  const ctx = await context(supabase)

  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }
  if (!ctx.buyerId) {
    return { ok: false, error: 'This account has no buyer profile.' }
  }

  const [res, locs, catalog] = await Promise.all([
    supabase
      .from('crop_requests')
      .select(
        'request_id, quantity_needed, min_quantity_acceptable, budget_per_unit_max, needed_by, max_distance_km, status, created_at, location_id, custom_barangay, crop_type_id, custom_crop_name, unit_id',
      )
      .eq('buyer_profile_id', ctx.buyerId)
      .order('created_at', { ascending: false })
      .limit(200),
    loadLocations(supabase),
    loadCatalog(supabase),
  ])

  if (res.error) {
    console.error('MY REQUESTS ERROR:', res.error.message, res.error.code)
    return { ok: false, error: 'Could not load your requests.' }
  }

  const rows = res.data ?? []
  const requestIds = rows.map((r) => r.request_id)

  let matchRows: { request_id: number; buyer_status: string }[] = []

  if (requestIds.length > 0) {
    const { data, error } = await supabase
      .from('match_results')
      .select('request_id, buyer_status')
      .in('request_id', requestIds)

    if (error) {
      console.error('MY REQUEST MATCHES ERROR:', error.message, error.code)
    } else {
      matchRows = (data ?? []) as typeof matchRows
    }
  }

  const matchCounts = new Map<number, { total: number; newCount: number }>()

  for (const match of matchRows) {
    const count = matchCounts.get(match.request_id) ?? {
      total: 0,
      newCount: 0,
    }

    count.total += 1

    if (match.buyer_status === 'NEW') {
      count.newCount += 1
    }

    matchCounts.set(match.request_id, count)
  }

  return {
    ok: true,
    data: rows.map((r): MyRequest => {
      const where = placeOf(locs, r.location_id)
      const customBarangay = str(r.custom_barangay)

      const place = customBarangay
        ? [customBarangay, where.city].filter(Boolean).join(', ') ||
          where.province ||
          '—'
        : where.label

      const customCropName = str(r.custom_crop_name).trim()
      const cropName =
        r.crop_type_id === 11 && customCropName
          ? customCropName
          : catalog.crops.get(r.crop_type_id)?.name ?? ''

      const counts = matchCounts.get(r.request_id) ?? {
        total: 0,
        newCount: 0,
      }

      return {
        id: r.request_id,
        crop: cropName,
        quantity: Number(r.quantity_needed),
        minQuantity:
          r.min_quantity_acceptable === null
            ? null
            : Number(r.min_quantity_acceptable),
        budget: Number(r.budget_per_unit_max),
        unitCode: catalog.units.get(r.unit_id)?.code ?? '',
        unitName: catalog.units.get(r.unit_id)?.name ?? '',
        neededBy: r.needed_by ?? null,
        maxDistanceKm:
          r.max_distance_km === null
            ? null
            : Number(r.max_distance_km),
        status: r.status,
        place,
        matchCount: counts.total,
        newCount: counts.newCount,
      }
    }),
  }
}


export async function cancelRequestAction(
  requestId: number,
): Promise<ActionState> {
  if (!Number.isInteger(requestId) || requestId <= 0) {
    return { ok: false, error: 'Invalid request ID.' }
  }

  const supabase = await createClient()
  const ctx = await context(supabase)

  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }

  if (!ctx.buyerId) {
    return { ok: false, error: 'Only buyers can cancel requests.' }
  }

  const { data, error } = await supabase
    .from('crop_requests')
    .update({ status: 'CANCELLED' })
    .eq('request_id', requestId)
    .eq('buyer_profile_id', ctx.buyerId)
    .eq('status', 'OPEN')
    .select('request_id')
    .maybeSingle()

  if (error) {
    console.error('CANCEL REQUEST ERROR:', error.message, error.code)
    return { ok: false, error: 'Could not cancel the request. Please try again.' }
  }

  if (!data) {
    return {
      ok: false,
      error: 'This request cannot be cancelled. It may already be closed.',
    }
  }

  return { ok: true }
}
// ---------- Buyer: matches ----------

async function openRequestsOf(
  supabase: Db,
  buyerId: number,
  locs: Map<number, Loc>,
  catalog: Catalog,
) {
  const { data, error } = await supabase
    .from('crop_requests')
    .select(
      'request_id, quantity_needed, budget_per_unit_max, location_id, custom_barangay, crop_type_id, custom_crop_name, unit_id',
    )
    .eq('buyer_profile_id', buyerId)
    .eq('status', 'OPEN')
    .order('created_at', { ascending: false })

  if (error)
    console.error('OPEN REQUESTS ERROR:', error.message, error.code)

  return ((data ?? []) as any[]).map((r): OpenRequest => {
    const where = placeOf(locs, r.location_id)
    const customBarangay = str(r.custom_barangay)

    const place = customBarangay
      ? [customBarangay, where.city].filter(Boolean).join(', ') || where.province || '—'
      : where.label

    const customCropName = str(r.custom_crop_name).trim()
    const cropName =
      r.crop_type_id === 11 && customCropName
        ? customCropName
        : catalog.crops.get(r.crop_type_id)?.name ?? 'crop'

    return {
      id: r.request_id,
      label: `Request #${r.request_id}: ${Number(r.quantity_needed)} ${
        catalog.units.get(r.unit_id)?.code ?? ''
      } of ${cropName} in ${place} — max ₱${Number(r.budget_per_unit_max).toFixed(2)}`,
    }
  })
}

export async function getMyOpenRequestsAction(): Promise<Loaded<OpenRequest[]>> {
  const supabase = await createClient()
  const ctx = await context(supabase)
  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }
  if (!ctx.buyerId) return { ok: false, error: 'This account has no buyer profile.' }
  const [locs, catalog] = await Promise.all([loadLocations(supabase), loadCatalog(supabase)])
  return { ok: true, data: await openRequestsOf(supabase, ctx.buyerId, locs, catalog) }
}


export async function getMatchDashboardAction(
  requestId: number | null,
): Promise<Loaded<{ requests: OpenRequest[]; selectedId: number | null; matches: MatchItem[] }>> {
  const supabase = await createClient()
  const ctx = await context(supabase)

  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }
  if (!ctx.buyerId) {
    return { ok: false, error: 'This account has no buyer profile.' }
  }

  const [locs, catalog] = await Promise.all([
    loadLocations(supabase),
    loadCatalog(supabase),
  ])

  const requests = await openRequestsOf(supabase, ctx.buyerId, locs, catalog)
  const selected = requests.find((r) => r.id === requestId) ?? requests[0] ?? null

  if (!selected) {
    return { ok: true, data: { requests, selectedId: null, matches: [] } }
  }

  // Refresh the matches so new listings are included.
  const refreshed = await supabase.rpc('compute_matches', {
    p_request_id: selected.id,
  })

  if (refreshed.error) {
    console.error('MATCH REFRESH ERROR:', refreshed.error.message, refreshed.error.code)
  }

  const { data, error } = await supabase
    .from('match_results')
    .select(
      `match_id, match_score, quantity_score, price_score, location_score, distance_km,
       buyer_status, listing_id, crop_listings ( ${LISTING_SELECT} )`,
    )
    .eq('request_id', selected.id)
    .order('match_score', { ascending: false })

  if (error) {
    console.error('MATCHES ERROR:', error.message, error.code)
    return { ok: false, error: 'Could not load your matches.' }
  }

  const matches: MatchItem[] = []

  for (const row of (data ?? []) as any[]) {
    const listing = one<any>(row.crop_listings)
    if (!listing) continue

    matches.push({
      matchId: row.match_id,
      score: Number(row.match_score),
      quantityScore: Number(row.quantity_score),
      priceScore: Number(row.price_score),
      locationScore: Number(row.location_score),
      distanceKm: row.distance_km === null ? null : Number(row.distance_km),
      status: row.buyer_status,
      listing: mapListing(listing, locs, catalog, supabase),
    })
  }

  return {
    ok: true,
    data: {
      requests,
      selectedId: selected.id,
      matches,
    },
  }
}

export async function setMatchStatusAction(
  matchId: number,
  status: string,
): Promise<ActionState> {
  if (!['NEW', 'VIEWED', 'DISMISSED'].includes(status)) {
    return { ok: false, error: 'Invalid status.' }
  }

  if (!whole(matchId)) return { ok: false, error: 'Invalid match.' }

  const supabase = await createClient()
  const ctx = await context(supabase)

  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }
  if (!ctx.buyerId) return { ok: false, error: 'Only buyers can do this.' }

  const { data, error } = await supabase
    .from('match_results')
    .update({ buyer_status: status })
    .eq('match_id', matchId)
    .select('match_id')

  if (error) {
    console.error('MATCH STATUS ERROR:', error.message, error.code)
    return { ok: false, error: 'Could not update the match.' }
  }

  if (!data || data.length === 0) {
    return { ok: false, error: 'Match not found.' }
  }

  return { ok: true }
}


// "Request match" from the listing drawer: run the matching for one of the buyer's open
// requests and report how this listing scored.
export async function requestMatchAction(
  listingId: number,
  requestId: number,
): Promise<{ ok: boolean; error?: string; matched?: boolean; score?: number }> {
  if (!whole(listingId) || !whole(requestId)) return { ok: false, error: 'Invalid selection.' }
  const supabase = await createClient()
  const ctx = await context(supabase)
  if (!ctx) return { ok: false, error: SIGN_IN_AGAIN }
  if (!ctx.buyerId) return { ok: false, error: 'Only buyer accounts can request a match.' }

  const run = await supabase.rpc('compute_matches', { p_request_id: requestId })
  if (run.error) {
    console.error('REQUEST MATCH ERROR:', run.error.message, run.error.code)
    return { ok: false, error: 'Could not run the matching. Check that the request is still open.' }
  }

  const { data, error } = await supabase
    .from('match_results')
    .select('match_score')
    .eq('request_id', requestId)
    .eq('listing_id', listingId)
    .maybeSingle()
  if (error) {
    console.error('REQUEST MATCH READ ERROR:', error.message, error.code)
    return { ok: false, error: 'Could not read the match result.' }
  }
  return data ? { ok: true, matched: true, score: Number(data.match_score) } : { ok: true, matched: false }
}
