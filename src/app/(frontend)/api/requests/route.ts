import { createRequestAction, getMyRequestsAction } from '@/app/(frontend)/data-actions'
import { readJsonObject, reply, statusForError } from '@/lib/rest'

export const dynamic = 'force-dynamic'

// GET /api/requests -> the signed-in buyer's own requests
//
// Status codes:
//   200 list returned (it can be empty)
//   401 the visitor is not signed in
//   403 the account has no buyer profile
//   500 the requests could not be loaded
export async function GET() {
  const result = await getMyRequestsAction()
  if (!result.ok) return reply({ error: result.error }, statusForError(result.error))
  return reply({ count: result.data.length, requests: result.data }, 200)
}

// POST /api/requests  -> a buyer creates a request, and matching runs.
// Body (JSON): cropTypeId, unitId, locationId, quantity, budget are required.
//              minQuantity, neededBy (YYYY-MM-DD), maxDistance (km), notes are optional.
//
// Status codes:
//   201 request created (matchCount is how many listings matched, or null)
//   400 the body is missing or a field is not valid (see fieldErrors)
//   401 the visitor is not signed in
//   403 the account has no buyer profile
//   500 the request could not be saved
export async function POST(request: Request) {
  const body = await readJsonObject(request)
  if (!body) return reply({ error: 'Send a JSON object as the request body.' }, 400)

  // The action reads text values, so numbers in the JSON are turned into text first.
  const input: Record<string, string> = {}
  for (const [key, value] of Object.entries(body)) {
    if (typeof value === 'string' || typeof value === 'number') input[key] = String(value)
  }

  const result = await createRequestAction(input)
  if (!result.ok) {
    if (result.fieldErrors) {
      return reply({ error: 'Some fields are not valid.', fieldErrors: result.fieldErrors }, 400)
    }
    return reply({ error: result.error ?? 'Could not save the request.' }, statusForError(result.error ?? ''))
  }
  return reply({ requestId: result.requestId, matchCount: result.matchCount ?? null }, 201)
}
