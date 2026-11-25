import { getMatchDashboardAction } from '@/app/(frontend)/data-actions'
import { reply, statusForError, wholeNumber } from '@/lib/rest'

export const dynamic = 'force-dynamic'

// GET /api/matches                -> matches for the buyer's newest open request
// GET /api/matches?requestId=5    -> matches for that open request
// Note: the matching is recalculated each time, so new listings are included.
//
// Status codes:
//   200 matches returned (the list can be empty)
//   400 requestId is not a positive whole number
//   401 the visitor is not signed in
//   403 the account has no buyer profile
//   500 the matches could not be loaded
export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get('requestId')
  let requestId: number | null = null
  if (raw !== null) {
    requestId = wholeNumber(raw)
    if (!requestId) return reply({ error: 'requestId must be a positive whole number.' }, 400)
  }

  const result = await getMatchDashboardAction(requestId)
  if (!result.ok) return reply({ error: result.error }, statusForError(result.error))
  return reply(result.data, 200)
}
