import type { SupabaseClient } from '@supabase/supabase-js'

export const LISTING_IMAGES_BUCKET = 'crop-listing-images'
export const MAX_LISTING_IMAGES = 5
export const MAX_LISTING_IMAGE_BYTES = 5 * 1024 * 1024
export const LISTING_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export function listingImageUrl(storage: SupabaseClient['storage'], imagePath: string) {
  if (/^https?:\/\//i.test(imagePath)) return imagePath

  return storage.from(LISTING_IMAGES_BUCKET).getPublicUrl(imagePath).data.publicUrl
}
