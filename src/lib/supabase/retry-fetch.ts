// Retries a request when the network connection drops.
// - Development (unstable home Wi-Fi): up to 12 tries, for any request.
// - Production (Vercel): up to 3 tries, and only for read-only requests (GET/HEAD),
//   so a save is never sent twice by mistake.
export async function retryFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const isProduction = process.env.NODE_ENV === 'production'
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
  const readOnly = method === 'GET' || method === 'HEAD'
  const maxAttempts = isProduction ? (readOnly ? 3 : 1) : 12

  let lastError: unknown
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fetch(input, init)
    } catch (error) {
      lastError = error
      if (init?.signal?.aborted) throw error
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, Math.min(attempt * 200, 1000)))
      }
    }
  }
  throw lastError
}
