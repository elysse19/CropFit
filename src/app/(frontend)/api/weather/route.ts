import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// GET /api/weather?listingId=123
// Returns a 3-day forecast for the pickup location of a listing.
// Weather data: Open-Meteo.com (CC BY 4.0, free, no key).
//
// Status codes:
//   200 forecast returned
//   400 listingId is missing or not a positive whole number
//   401 the visitor is not signed in
//   404 listing not found, or its location has no coordinates
//   502 the weather service failed or sent bad data
//   504 the weather service took too long

type OpenMeteoDaily = {
  time?: string[]
  weather_code?: number[]
  temperature_2m_max?: number[]
  temperature_2m_min?: number[]
  precipitation_probability_max?: (number | null)[]
}

export type WeatherDay = {
  date: string
  summary: string
  minC: number
  maxC: number
  rainChance: number | null
}

function reply(body: unknown, status: number) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

// WMO weather codes used by Open-Meteo, shortened to plain words.
export function describeWeather(code: number): string {
  if (code === 0) return 'Clear sky'
  if (code >= 1 && code <= 3) return 'Partly cloudy'
  if (code === 45 || code === 48) return 'Fog'
  if (code >= 51 && code <= 57) return 'Drizzle'
  if (code >= 61 && code <= 67) return 'Rain'
  if (code >= 80 && code <= 82) return 'Rain showers'
  if (code >= 95) return 'Thunderstorm'
  return 'Cloudy'
}

export function toDays(daily: OpenMeteoDaily): WeatherDay[] | null {
  const { time, weather_code, temperature_2m_max, temperature_2m_min } = daily
  if (!time || !weather_code || !temperature_2m_max || !temperature_2m_min) return null
  const rain = daily.precipitation_probability_max ?? []
  const days: WeatherDay[] = []
  for (let i = 0; i < time.length; i++) {
    const max = temperature_2m_max[i]
    const min = temperature_2m_min[i]
    if (typeof max !== 'number' || typeof min !== 'number') return null
    days.push({
      date: time[i],
      summary: describeWeather(Number(weather_code[i])),
      minC: min,
      maxC: max,
      rainChance: typeof rain[i] === 'number' ? (rain[i] as number) : null,
    })
  }
  return days
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get('listingId')
  const listingId = Number(raw)
  if (!raw || !Number.isInteger(listingId) || listingId <= 0) {
    return reply({ error: 'listingId must be a positive whole number.' }, 400)
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return reply({ error: 'Please sign in.' }, 401)

  // The database rules (RLS) decide which listings this user may read.
  const { data: listing } = await supabase
    .from('crop_listings')
    .select('location_id')
    .eq('listing_id', listingId)
    .maybeSingle()
  if (!listing) return reply({ error: 'Listing not found.' }, 404)

  const { data: place } = await supabase
    .from('locations')
    .select('name, latitude, longitude')
    .eq('location_id', listing.location_id)
    .maybeSingle()
  const latitude = place ? Number(place.latitude) : NaN
  const longitude = place ? Number(place.longitude) : NaN
  if (!place || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return reply({ error: 'This pickup location has no map coordinates.' }, 404)
  }

  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.searchParams.set('latitude', String(latitude))
  url.searchParams.set('longitude', String(longitude))
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  )
  url.searchParams.set('timezone', 'Asia/Manila')
  url.searchParams.set('forecast_days', '3')

  let response: Response
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(6000), cache: 'no-store' })
  } catch (error) {
    const slow = (error as Error).name === 'TimeoutError'
    console.warn('WEATHER: request failed:', (error as Error).message)
    return reply(
      { error: slow ? 'The weather service took too long.' : 'The weather service could not be reached.' },
      slow ? 504 : 502,
    )
  }
  if (!response.ok) {
    const errorBody = await response.text().catch(() => '')
    console.warn(
      'WEATHER: service answered',
      response.status,
      errorBody.slice(0, 500),
    )
    return reply({ error: 'The weather service had a problem.' }, 502)
  }

  let body: { daily?: OpenMeteoDaily } | null = null
  try {
    body = await response.json()
  } catch {
    body = null
  }
  const days = body?.daily ? toDays(body.daily) : null
  if (!days || days.length === 0) return reply({ error: 'The weather service sent unexpected data.' }, 502)

  return reply(
    {
      place: place.name,
      days,
      source: 'Weather data by Open-Meteo.com (CC BY 4.0)',
    },
    200,
  )
}
