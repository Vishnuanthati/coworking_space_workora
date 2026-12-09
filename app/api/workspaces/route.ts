import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUserId } from "../../../lib/supabase-server"
import { discoverWorkspaces } from "../../../lib/discovery"
import { supportedCities, normalizeCity, type WorkspaceFilters } from "../../../lib/workspace-data"
import { validCoordinates } from "../../../lib/geo"

export async function GET(request: NextRequest) {
  try { await getAuthenticatedUserId() } catch { return NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) }
  const params = request.nextUrl.searchParams
  const city = normalizeCity(params.get("city") || "Hyderabad")
  if (!supportedCities.includes(city)) return NextResponse.json({ error: "Choose a supported city." }, { status: 400 })
  const filters: WorkspaceFilters = { city }
  if (params.has("latitude") || params.has("longitude")) {
    const point = { latitude: Number(params.get("latitude")), longitude: Number(params.get("longitude")) }
    if (!params.has("latitude") || !params.has("longitude") || !validCoordinates(point)) return NextResponse.json({ error: "Invalid location coordinates." }, { status: 400 })
    filters.latitude = point.latitude; filters.longitude = point.longitude
  }
  for (const key of ["search", "locality", "spaceType", "operator", "noiseLevel"] as const) filters[key] = (params.get(key) || "").slice(0, 120)
  for (const key of ["budget", "teamSize", "wifiSpeed"] as const) {
    const value = Number(params.get(key))
    if (Number.isFinite(value) && value > 0) filters[key] = Math.min(value, key === "teamSize" ? 100 : 100000)
  }
  for (const key of ["hourlyOnly", "parking", "cafeteria", "meetingRooms", "chargingPorts", "metroNearby", "twentyFourSeven", "silentWorkspace"] as const) filters[key] = params.get(key) === "true"
  try {
    return NextResponse.json(await discoverWorkspaces(filters), { headers: { "Cache-Control": "private, no-store" } })
  } catch {
    return NextResponse.json({ error: "Spaces could not be loaded. Please try again." }, { status: 503 })
  }
}
