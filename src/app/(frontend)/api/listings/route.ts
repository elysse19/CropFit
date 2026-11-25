import { getMarketplaceAction } from '@/app/(frontend)/data-actions'
import { reply, statusForError } from '@/lib/rest'

export const dynamic = 'force-dynamic'

// GET /api/listings            -> active listings
// GET /api/listings?crop=rice  -> only listings whose crop name contains "rice"
// GET /api/listings?barangay=Ampayon -> only listings in that barangay
//
// Status codes:
//   200 list returned (it can be empty)
//   401 the visitor is not signed in
//   500 the listings could not be loaded
export async function GET(request: Request) {
  const result = await getMarketplaceAction()
  if (!result.ok) return reply({ error: result.error }, statusForError(result.error))

  const params = new URL(request.url).searchParams
  const crop = params.get('crop')?.trim().toLowerCase()
  const barangay = params.get('barangay')?.trim().toLowerCase()

  let listings = result.data
  if (crop) listings = listings.filter((l) => l.crop.toLowerCase().includes(crop))
  if (barangay) listings = listings.filter((l) => l.barangay.toLowerCase() === barangay)

  return reply({ count: listings.length, listings }, 200)
}
