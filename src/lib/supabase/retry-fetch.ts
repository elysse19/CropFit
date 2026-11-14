// Retries when the network connection is reset. Only for unstable development networks.
export async function retryFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  let lastError: unknown
  for (let attempt = 1; attempt <= 12; attempt++) {
    try {
      return await fetch(input, init)
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, Math.min(attempt * 200, 1000)))
    }
  }
  throw lastError
}