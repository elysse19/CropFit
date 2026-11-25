import { getMarketplaceAction, setListingStatusAction } from '@/app/(frontend)/data-actions'
import { readJsonObject, reply, statusForError, wholeNumber } from '@/lib/rest'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

// GET /api/listings/21 -> one active listing
//
// Status codes:
//   200 listing returned
//   400 id is not a positive whole number
//   401 the visitor is not signed in
//   404 no active listing has this id
export async function GET(_request: Request, { params }: Context) {
  const id = wholeNumber((await params).id)
  if (!id) return reply({ error: 'id must be a positive whole number.' }, 400)

  const result = await getMarketplaceAction()
  if (!result.ok) return reply({ error: result.error }, statusForError(result.error))

  const listing = result.data.find((l) => l.id === id)
  if (!listing) return reply({ error: 'Listing not found.' }, 404)
  return reply({ listing }, 200)
}

// PATCH /api/listings/21  with body {"status":"WITHDRAWN"}
// A seller changes the status of their own listing (ACTIVE, WITHDRAWN or DRAFT).
//
// Status codes:
//   200 status changed
//   400 id or body is not valid
//   401 the visitor is not signed in
//   403 the account has no seller profile
//   404 the listing does not exist or belongs to another seller
export async function PATCH(request: Request, { params }: Context) {
  const id = wholeNumber((await params).id)
  if (!id) return reply({ error: 'id must be a positive whole number.' }, 400)

  const body = await readJsonObject(request)
  if (!body || typeof body.status !== 'string') {
    return reply({ error: 'Send a JSON body like {"status":"WITHDRAWN"}.' }, 400)
  }

  const result = await setListingStatusAction(id, body.status)
  if (!result.ok) {
    return reply({ error: result.error ?? 'Could not update the listing.' }, statusForError(result.error ?? ''))
  }
  return reply({ id, status: body.status }, 200)
}
