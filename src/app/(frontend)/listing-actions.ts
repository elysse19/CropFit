'use server'

import { createClient } from '@/lib/supabase/server'

export type CatalogUnit = { id: number; code: string; name: string; perUnit: number }
export type CatalogCrop = { id: number; name: string; category: string; units: CatalogUnit[] }
export type CatalogLocation = {
  id: number
  parentId: number | null
  name: string
  type: string
}
export type CatalogData = { crops: CatalogCrop[]; locations: CatalogLocation[] }

export type ListingState = {
  ok: boolean
  error?: string
  fieldErrors?: Record<string, string>
  listingId?: number
}

export type DraftListingData = {
  title: string
  cropTypeId: number
  customCropName: string
  unitId: number
  locationId: number
  customBarangay: string
  quantity: number
  minOrder: number | null
  price: number
  availableFrom: string
  availableUntil: string
  description: string
}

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

function id(value: unknown) {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : null
}

function isDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
}

// Loads the crops (with the units each crop can be sold in) and the locations.
export async function getCatalogAction(): Promise<CatalogData | null> {
  const supabase = await createClient()

  const [cropsRes, locationsRes] = await Promise.all([
    supabase
      .from('crop_types')
      .select(
        'crop_type_id, name, crop_categories ( name ), crop_type_units ( base_units_per_unit, units ( unit_id, code, name, is_active ) )',
      )
      .eq('is_active', true)
      .order('name'),
    supabase
      .from('locations')
      .select('location_id, parent_location_id, name, location_type')
      .eq('is_active', true)
      .order('name'),
  ])

  if (cropsRes.error || locationsRes.error) {
    console.error('CATALOG ERROR:', cropsRes.error?.message, locationsRes.error?.message)
    return null
  }

  const crops: CatalogCrop[] = (cropsRes.data ?? [])
    .map((row: any) => ({
      id: row.crop_type_id as number,
      name: row.name as string,
      category: (one<any>(row.crop_categories)?.name ?? '') as string,
      units: (row.crop_type_units ?? [])
        .map((link: any) => {
          const unit = one<any>(link.units)
          return unit && unit.is_active
            ? {
                id: unit.unit_id as number,
                code: unit.code as string,
                name: unit.name as string,
                perUnit: Number(link.base_units_per_unit),
              }
            : null
        })
        .filter((unit: CatalogUnit | null): unit is CatalogUnit => unit !== null),
    }))
    .filter((crop: CatalogCrop) => crop.units.length > 0)

  const locations: CatalogLocation[] = (locationsRes.data ?? []).map((row: any) => ({
    id: row.location_id as number,
    parentId: (row.parent_location_id ?? null) as number | null,
    name: row.name as string,
    type: row.location_type as string,
  }))

  return { crops, locations }
}


// Saves one listing for the logged-in seller.
export async function createListingAction(input: Record<string, string>): Promise<ListingState> {
  const status = input.status === 'ACTIVE' ? 'ACTIVE' : 'DRAFT'
  const cropTypeId = id(input.cropTypeId)
  const unitId = id(input.unitId)
  const locationId = id(input.locationId)

  const isOtherCrop = cropTypeId === 11
  const customCropName = isOtherCrop
    ? str(input.customCropName).trim().replace(/\s+/g, ' ').slice(0, 150)
    : ''

  const isOtherBarangay = input.barangayId === 'other'
  const customBarangay = isOtherBarangay
    ? str(input.customBarangay).trim().slice(0, 150)
    : ''

  const quantity = num(input.quantity)
  const price = num(input.price)
  const minOrder = num(input.minOrder)
  const availableFrom = str(input.availableFrom)
  const untilText = str(input.availableUntil)
  const availableUntil = untilText === '' ? null : untilText
  const title = str(input.title).slice(0, 150)
  const description = str(input.description).slice(0, 2000)

  const fieldErrors: Record<string, string> = {}

  if (!cropTypeId) fieldErrors.cropTypeId = 'Choose a crop type.'
  if (isOtherCrop && !customCropName)
    fieldErrors.customCropName = 'Enter the name of your custom crop.'
  if (!unitId) fieldErrors.unitId = 'Choose a selling unit.'
  if (!locationId) fieldErrors.locationId = 'Choose the province, city and barangay.'
  if (isOtherBarangay && !customBarangay)
    fieldErrors.customBarangay = 'Enter your barangay name.'

  if (quantity === null || !Number.isFinite(quantity) || quantity <= 0)
    fieldErrors.quantity = 'Enter a quantity greater than 0.'

  if (price === null || !Number.isFinite(price) || price <= 0)
    fieldErrors.price = 'Enter a price greater than 0.'

  if (
    minOrder !== null &&
    (!Number.isFinite(minOrder) || minOrder < 0 || (quantity !== null && minOrder > quantity))
  )
    fieldErrors.minOrder = 'Minimum order must be between 0 and the quantity available.'

  if (!isDate(availableFrom))
    fieldErrors.availableFrom = 'Choose the date it becomes available.'

  if (availableUntil && (!isDate(availableUntil) || availableUntil < availableFrom))
    fieldErrors.availableUntil = 'The end date cannot be before the start date.'

  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors }

  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { ok: false, error: 'Please sign in again.' }

  const { data: me } = await supabase
    .from('users')
    .select('account_status, seller_profiles ( seller_profile_id )')
    .eq('auth_id', user.id)
    .maybeSingle()

  const seller = one<any>(me?.seller_profiles)

  if (!me || !seller)
    return { ok: false, error: 'Only seller accounts can post listings.' }

  if (me.account_status !== 'ACTIVE')
    return { ok: false, error: 'This account is suspended.' }

  // created_at and updated_at fill themselves in (the database default is CURRENT_TIMESTAMP).
  const { data, error } = await supabase
    .from('crop_listings')
    .insert({
      seller_profile_id: seller.seller_profile_id,
      crop_type_id: cropTypeId,
      custom_crop_name: customCropName || null,
      unit_id: unitId,
      location_id: locationId,
      custom_barangay: customBarangay || null,
      title: title || null,
      description: description || null,
      quantity_available: quantity,
      min_order_quantity: minOrder,
      price_per_unit: price,
      available_from: availableFrom,
      available_until: availableUntil,
      status,
    })
    .select('listing_id')
    .single()

  if (error) {
    console.error('LISTING ERROR:', error.message, error.code)

    if (error.code === '23503')
      return { ok: false, error: 'That crop cannot be sold in that unit, or the location is invalid.' }

    if (error.code === '23514')
      return { ok: false, error: 'One of the values is not allowed. Check quantity, price and dates.' }

    return { ok: false, error: 'We could not save the listing. Please try again.' }
  }

  return { ok: true, listingId: data.listing_id as number }
}


// Loads an existing listing belonging to the logged-in seller,
// regardless of whether it is DRAFT, ACTIVE, or WITHDRAWN.
export async function getDraftListingAction(
  listingId: number,
): Promise<{ ok: true; data: DraftListingData } | { ok: false; error: string }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, error: 'Please sign in again.' }
  }

  const { data: me } = await supabase
    .from('users')
    .select('account_status, seller_profiles ( seller_profile_id )')
    .eq('auth_id', user.id)
    .maybeSingle()

  const seller = one<any>(me?.seller_profiles)

  if (!me || !seller) {
    return { ok: false, error: 'Only seller accounts can edit listings.' }
  }

  if (me.account_status !== 'ACTIVE') {
    return { ok: false, error: 'This account is suspended.' }
  }

  const { data, error } = await supabase
    .from('crop_listings')
    .select(`
      title,
      crop_type_id,
      custom_crop_name,
      unit_id,
      location_id,
      custom_barangay,
      quantity_available,
      min_order_quantity,
      price_per_unit,
      available_from,
      available_until,
      description
    `)
    .eq('listing_id', listingId)
    .eq('seller_profile_id', seller.seller_profile_id)
    .in('status', ['DRAFT', 'ACTIVE', 'WITHDRAWN'])
    .maybeSingle()

  if (error || !data) {
    return { ok: false, error: 'Listing not found or you do not have permission to edit it.' }
  }

  return {
    ok: true,
    data: {
      title: data.title ?? '',
      cropTypeId: data.crop_type_id,
      customCropName: data.custom_crop_name ?? '',
      unitId: data.unit_id,
      locationId: data.location_id,
      customBarangay: data.custom_barangay ?? '',
      quantity: Number(data.quantity_available),
      minOrder:
        data.min_order_quantity === null
          ? null
          : Number(data.min_order_quantity),
      price: Number(data.price_per_unit),
      availableFrom: data.available_from,
      availableUntil: data.available_until ?? '',
      description: data.description ?? '',
    },
  }
}


// Updates an existing draft owned by the currently logged-in seller.
export async function updateDraftListingAction(
  listingId: number,
  input: Record<string, string>,
): Promise<ListingState> {
  if (!Number.isInteger(listingId) || listingId <= 0) {
    return { ok: false, error: 'Invalid listing.' }
  }

  const cropTypeId = id(input.cropTypeId)
  const unitId = id(input.unitId)
  const locationId = id(input.locationId)

  const isOtherCrop = cropTypeId === 11
  const customCropName = isOtherCrop
    ? str(input.customCropName).replace(/\s+/g, ' ').slice(0, 150)
    : ''

  const isOtherBarangay = input.barangayId === 'other'
  const customBarangay = isOtherBarangay
    ? str(input.customBarangay).slice(0, 150)
    : ''

  const quantity = num(input.quantity)
  const price = num(input.price)
  const minOrder = num(input.minOrder)

  const availableFrom = str(input.availableFrom)
  const untilText = str(input.availableUntil)
  const availableUntil = untilText === '' ? null : untilText

  const title = str(input.title).slice(0, 150)
  const description = str(input.description).slice(0, 2000)

  const fieldErrors: Record<string, string> = {}

  if (!cropTypeId) {
    fieldErrors.cropTypeId = 'Choose a crop type.'
  }

  if (isOtherCrop && !customCropName) {
    fieldErrors.customCropName = 'Enter the name of your custom crop.'
  }

  if (!unitId) {
    fieldErrors.unitId = 'Choose a selling unit.'
  }

  if (!locationId) {
    fieldErrors.locationId = 'Choose the province, city and barangay.'
  }

  if (isOtherBarangay && !customBarangay) {
    fieldErrors.customBarangay = 'Enter your barangay name.'
  }

  if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) {
    fieldErrors.quantity = 'Enter a quantity greater than 0.'
  }

  if (price === null || !Number.isFinite(price) || price <= 0) {
    fieldErrors.price = 'Enter a price greater than 0.'
  }

  if (
    minOrder !== null &&
    (!Number.isFinite(minOrder) ||
      minOrder < 0 ||
      (quantity !== null && minOrder > quantity))
  ) {
    fieldErrors.minOrder =
      'Minimum order must be between 0 and the quantity available.'
  }

  if (!isDate(availableFrom)) {
    fieldErrors.availableFrom = 'Choose the date it becomes available.'
  }

  if (
    availableUntil &&
    (!isDate(availableUntil) || availableUntil < availableFrom)
  ) {
    fieldErrors.availableUntil =
      'The end date cannot be before the start date.'
  }

  if (Object.keys(fieldErrors).length) {
    return { ok: false, fieldErrors }
  }

  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, error: 'Please sign in again.' }
  }

  const { data: me } = await supabase
    .from('users')
    .select('account_status, seller_profiles ( seller_profile_id )')
    .eq('auth_id', user.id)
    .maybeSingle()

  const seller = one<any>(me?.seller_profiles)

  if (!me || !seller) {
    return { ok: false, error: 'Only seller accounts can edit listings.' }
  }

  if (me.account_status !== 'ACTIVE') {
    return { ok: false, error: 'This account is suspended.' }
  }

  const { data, error } = await supabase
    .from('crop_listings')
    .update({
      crop_type_id: cropTypeId,
      custom_crop_name: customCropName || null,
      unit_id: unitId,
      location_id: locationId,
      custom_barangay: customBarangay || null,
      title: title || null,
      description: description || null,
      quantity_available: quantity,
      min_order_quantity: minOrder,
      price_per_unit: price,
      available_from: availableFrom,
      available_until: availableUntil,
      updated_at: new Date().toISOString(),
    })
    .eq('listing_id', listingId)
    .eq('seller_profile_id', seller.seller_profile_id)
    .in('status', ['DRAFT', 'ACTIVE', 'WITHDRAWN'])
    .select('listing_id')
    .maybeSingle()

  if (error) {
    console.error('UPDATE DRAFT ERROR:', error.message, error.code)

    if (error.code === '23503') {
      return {
        ok: false,
        error: 'That crop cannot be sold in that unit, or the location is invalid.',
      }
    }

    if (error.code === '23514') {
      return {
        ok: false,
        error: 'One of the values is not allowed. Check quantity, price and dates.',
      }
    }

    return {
      ok: false,
      error: 'We could not update the draft. Please try again.',
    }
  }

  if (!data) {
    return {
      ok: false,
      error: 'Draft listing not found or it can no longer be edited.',
    }
  }

  return {
    ok: true,
    listingId: data.listing_id as number,
  }
}