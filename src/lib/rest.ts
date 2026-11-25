// Small helpers shared by the REST routes in src/app/(frontend)/api/.
// The routes call the same server actions the screens use, so the rules
// (sign-in, buyer/seller role, validation) stay in one place.

// Builds a JSON reply with a status code. Replies are never cached.
export function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

// Turns an action's error message into an HTTP status code.
//   401 not signed in            403 wrong role or no profile
//   400 bad input                404 not found
//   500 anything else (the message is already safe to show)
export function statusForError(message: string): number {
  if (/sign in/i.test(message)) return 401
  if (/^only |no seller profile|no buyer profile/i.test(message)) return 403
  if (/^invalid/i.test(message)) return 400
  if (/not found|no longer available/i.test(message)) return 404
  return 500
}

// Reads a positive whole number from text, or returns null.
export function wholeNumber(raw: string | null | undefined): number | null {
  if (!raw) return null
  const n = Number(raw)
  return Number.isInteger(n) && n > 0 ? n : null
}

// Reads the request body as a JSON object, or returns null if it is not one.
export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json()
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}
