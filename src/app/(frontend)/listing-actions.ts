'use server'

import { createClient } from '@/lib/supabase/server'
import {
  LISTING_IMAGES_BUCKET,
  MAX_LISTING_IMAGES,
  listingImageUrl,
} from '@/lib/listing-images'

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
  images: { path: string; url: string }[]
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
      description,
      listing_images ( image_url, sort_order, is_primary )
    `)
    .eq('listing_id', listingId)
    .eq('seller_profile_id', seller.seller_profile_id)
    .in('status', ['DRAFT', 'ACTIVE', 'WITHDRAWN'])
    .maybeSingle()

  if (error || !data) {
    return { ok: false, error: 'Listing not found or you do not have permission to edit it.' }
  }

  const images = ((data as typeof data & {
    listing_images?: { image_url: string; sort_order: number; is_primary: boolean }[]
  }).listing_images ?? [])
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
    .map((image) => ({
      path: image.image_url,
      url: listingImageUrl(supabase.storage, image.image_url),
    }))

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
      images,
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

export async function saveListingImagesAction(
  listingId: number,
  imagePaths: string[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!Number.isInteger(listingId) || listingId <= 0) {
    return { ok: false, error: 'Invalid listing.' }
  }

  const pathPattern = new RegExp(`^${listingId}/[A-Za-z0-9-]+\\.(jpe?g|png|webp)$`, 'i')
  if (
    !Array.isArray(imagePaths) ||
    imagePaths.length > MAX_LISTING_IMAGES ||
    imagePaths.some(
      (path) =>
        typeof path !== 'string' ||
        path.length > 500 ||
        (!pathPattern.test(path) && !/^https?:\/\//i.test(path)),
    ) ||
    new Set(imagePaths).size !== imagePaths.length
  ) {
    return { ok: false, error: 'The image list is invalid.' }
  }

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

  if (!me || !seller) {
    return { ok: false, error: 'Only seller accounts can edit listings.' }
  }

  if (me.account_status !== 'ACTIVE') {
    return { ok: false, error: 'This account is suspended.' }
  }

  const { data: listing, error: listingError } = await supabase
    .from('crop_listings')
    .select('listing_id')
    .eq('listing_id', listingId)
    .eq('seller_profile_id', seller.seller_profile_id)
    .in('status', ['DRAFT', 'ACTIVE', 'WITHDRAWN'])
    .maybeSingle()

  if (listingError || !listing) {
    return { ok: false, error: 'Listing not found or you do not have permission to edit it.' }
  }

  const { data: existingRows, error: existingError } = await supabase
    .from('listing_images')
    .select('image_id, image_url, sort_order, is_primary')
    .eq('listing_id', listingId)
    .order('sort_order')

  if (existingError) {
    console.error('LISTING IMAGES LOAD ERROR:', existingError.message, existingError.code)
    return { ok: false, error: 'Could not save listing images. Please try again.' }
  }

  const existing = existingRows ?? []
  const desired = new Set(imagePaths)
  const existingPaths = new Set(existing.map((image) => image.image_url))
  if (imagePaths.some((path) => !pathPattern.test(path) && !existingPaths.has(path))) {
    return { ok: false, error: 'The image list is invalid.' }
  }
  const toAdd = imagePaths.filter((path) => !existingPaths.has(path))
  const toRemove = existing.filter((image) => !desired.has(image.image_url))
  const maxSortOrder = existing.reduce(
    (max, image) => Math.max(max, image.sort_order),
    0,
  )

  if (toAdd.length > 0) {
    const { error: insertError } = await supabase.from('listing_images').insert(
      toAdd.map((image_url, index) => ({
        listing_id: listingId,
        image_url,
        sort_order: maxSortOrder + index + 1,
        is_primary: false,
      })),
    )

    if (insertError) {
      console.error('LISTING IMAGES INSERT ERROR:', insertError.message, insertError.code)
      return { ok: false, error: 'Could not save listing images. Please try again.' }
    }
  }

  if (toRemove.length > 0) {
    const { error: deleteError } = await supabase
      .from('listing_images')
      .delete()
      .in(
        'image_id',
        toRemove.map((image) => image.image_id),
      )

    if (deleteError) {
      console.error('LISTING IMAGES DELETE ERROR:', deleteError.message, deleteError.code)
      return { ok: false, error: 'Could not save listing images. Please try again.' }
    }
  }

  const remaining = existing.filter((image) => desired.has(image.image_url))
  if (imagePaths.length > 0 && !remaining.some((image) => image.is_primary)) {
    const firstPath = imagePaths[0]
    const firstImage = remaining.find((image) => image.image_url === firstPath)

    if (firstImage) {
      const { error: primaryError } = await supabase
        .from('listing_images')
        .update({ is_primary: true })
        .eq('image_id', firstImage.image_id)

      if (primaryError) {
        console.error('LISTING PRIMARY IMAGE ERROR:', primaryError.message, primaryError.code)
        return { ok: false, error: 'Could not save listing images. Please try again.' }
      }
    } else {
      const { error: primaryError } = await supabase
        .from('listing_images')
        .update({ is_primary: true })
        .eq('listing_id', listingId)
        .eq('image_url', firstPath)

      if (primaryError) {
        console.error('LISTING PRIMARY IMAGE ERROR:', primaryError.message, primaryError.code)
        return { ok: false, error: 'Could not save listing images. Please try again.' }
      }
    }
  }

  const removablePaths = toRemove
    .map((image) => image.image_url)
    .filter((path) => pathPattern.test(path))

  for (const path of removablePaths) {
    const { data: references, error: referenceError } = await supabase
      .from('listing_images')
      .select('image_id')
      .eq('image_url', path)
      .limit(1)

    if (referenceError) {
      console.error('LISTING IMAGE REFERENCE CHECK ERROR:', referenceError.message, referenceError.code)
      return { ok: false, error: 'Could not save listing images. Please try again.' }
    }

    if (references?.length) continue

    const { error: storageError } = await supabase
      .storage
      .from(LISTING_IMAGES_BUCKET)
      .remove([path])

    if (storageError) {
      console.error('LISTING IMAGE STORAGE DELETE ERROR:', storageError.message, storageError.name)
      return { ok: false, error: 'Could not remove unused listing images. Please try again.' }
    }
  }

  return { ok: true }
}