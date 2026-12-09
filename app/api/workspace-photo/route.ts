import { getAuthenticatedUserId } from "../../../lib/supabase-server"
import { NextRequest, NextResponse } from "next/server"

/** Refresh expiring Places media server-side; never expose the API key to the browser. */
export async function GET(request: NextRequest) {
  try { await getAuthenticatedUserId() } catch { return new NextResponse(null, { status: 401 }) }
  const name = request.nextUrl.searchParams.get("name") || ""
  const placeId = request.nextUrl.searchParams.get("placeId") || name.match(/^places\/([A-Za-z0-9_-]+)\/photos\/[A-Za-z0-9_-]+$/)?.[1] || ""
  const index = Number(request.nextUrl.searchParams.get("photo") || 0)
  if (!/^[A-Za-z0-9_-]{1,255}$/.test(placeId) || !Number.isInteger(index) || index < 0 || index > 9) return new NextResponse(null, { status: 400 })
  const key = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  if (!key) return new NextResponse(null, { status: 503 })
  try {
    // Photo names expire. Resolve a current reference by stable place ID on demand.
    const details = await fetch(`https://places.googleapis.com/v1/places/${placeId}`, {
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "photos" }, cache: "no-store", signal: AbortSignal.timeout(8000),
    })
    if (!details.ok) return new NextResponse(null, { status: details.status === 404 ? 404 : 502 })
    const place = await details.json()
    const photo = place.photos?.[index]
    if (!photo?.name || !/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(photo.name)) return new NextResponse(null, { status: 404 })
    const response = await fetch(`https://places.googleapis.com/v1/${photo.name}/media?maxWidthPx=1200&skipHttpRedirect=true`, {
      headers: { "X-Goog-Api-Key": key }, cache: "no-store", signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return new NextResponse(null, { status: response.status === 404 ? 404 : 502 })
    const data = await response.json()
    const uri = new URL(data.photoUri)
    if (uri.protocol !== "https:" || !(uri.hostname.endsWith(".googleusercontent.com") || uri.hostname.endsWith(".ggpht.com"))) return new NextResponse(null, { status: 502 })
    if (request.nextUrl.searchParams.get("metadata") === "1") return NextResponse.json({ src: uri.href, authors: photo.authorAttributions || [] }, { headers: { "Cache-Control": "no-store" } })
    return NextResponse.redirect(uri, { status: 307, headers: { "Cache-Control": "no-store" } })
  } catch { return new NextResponse(null, { status: 502 }) }
}
