import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { retryFetch } from './retry-fetch'

// Refreshes the Supabase login ticket on every request and saves the new cookies.
// Server Components cannot write cookies, so this file is what keeps users signed in.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { fetch: retryFetch },
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // Do not put any code between createServerClient and getClaims().
  try {
    await supabase.auth.getClaims()
  } catch {
    // If Supabase cannot be reached, let the request continue. The page handles it.
  }

  return supabaseResponse
}
