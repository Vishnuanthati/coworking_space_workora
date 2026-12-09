import type { Workspace } from "../types"
import { AsyncCache } from "./async-cache"
import { matchesCity, normalizeImageSources, workspaceOperator, type WorkspaceFilters } from "./workspace-data"
import { validCoordinates, workspaceCoordinates, distanceKm } from "./geo"

interface Place {
  id?: string; displayName?: { text?: string }; formattedAddress?: string;
  location?: { latitude: number; longitude: number }; rating?: number; googleMapsUri?: string;
  photos?: { name?: string }[];
}
const fields = "places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.photos,places.googleMapsUri,nextPageToken"
const cache = new AsyncCache<{ workspaces: Workspace[]; warning?: string }>(300000, 30)
const citySearchCache = new AsyncCache<Workspace[]>(300000, 20)
const nearbySearchCache = new AsyncCache<Workspace[]>(300000, 40)
const detailCache = new AsyncCache<Workspace | null>(300000, 200)
const key = () => process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
const unavailable = "Live nearby lookup is unavailable. Showing saved and published offices; try a neighborhood search or check again later."

export function workspaceFromPlace(place: Place): Workspace | null {
  if (!place.id || !place.displayName?.text || !place.formattedAddress || !validCoordinates(place.location)) return null
  const createdAt = new Date().toISOString()
  const sourceUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.displayName.text)}&query_place_id=${encodeURIComponent(place.id)}`
  return {
    id: `gp-${place.id}`, placeId: place.id, name: place.displayName.text, operator: workspaceOperator(place.displayName.text), address: place.formattedAddress,
    description: `Office location listed on Google Maps at ${place.formattedAddress}. Contact the venue for current facilities, rates and availability.`,
    latitude: place.location.latitude, longitude: place.location.longitude,
    pricePerDay: 0, pricePerHour: null, hourlyRateUnit: null, pricePerMonth: 0,
    wifiSpeed: 0, parking: false, cafeteria: false, meetingRooms: false, chargingPorts: false,
    noiseLevel: "Not provided", washroomRating: 0, trafficScore: 0, metroDistance: 0, availableSeats: 0,
    rating: place.rating || 0, images: (place.photos || []).slice(0, 5).map((_, index) => `/api/workspace-photo?placeId=${encodeURIComponent(place.id!)}&photo=${index}`),
    listingSource: "google-places", sourceUrl, sourceCheckedAt: createdAt.slice(0, 10), createdAt, updatedAt: createdAt,
    unverifiedFields: ["pricePerDay", "pricePerMonth", "pricePerHour", "wifiSpeed", "parking", "cafeteria", "meetingRooms", "chargingPorts", "noiseLevel", "washroomRating", "trafficScore", "metroDistance", "availableSeats"],
  }
}

async function searchPages(body: Record<string, unknown>, pages: number): Promise<Workspace[]> {
  const result: Workspace[] = []
  let pageToken: string | undefined
  for (let page = 0; page < pages; page++) {
    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST", headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key()!, "X-Goog-FieldMask": fields },
      body: JSON.stringify({ ...body, pageSize: 20, ...(pageToken ? { pageToken } : {}) }),
      cache: "no-store", signal: AbortSignal.timeout(6000),
    })
    if (!response.ok) throw new Error("Places lookup unavailable")
    const data: { places?: Place[]; nextPageToken?: string } = await response.json()
    for (const place of data.places || []) {
      const workspace = workspaceFromPlace(place)
      if (workspace) {
        result.push(workspace)
        void detailCache.get(workspace.id, async () => workspace)
      }
    }
    pageToken = data.nextPageToken
    if (!pageToken) break
  }
  return result
}

export async function liveWorkspaces(filters: WorkspaceFilters): Promise<{ workspaces: Workspace[]; warning?: string }> {
  if (!key()) return { workspaces: [] }
  const city = filters.city
  if (!city || city === "All Cities") return { workspaces: [] }
  const area = (filters.locality || filters.search || "").trim().slice(0, 100)
  const point = filters.latitude !== undefined && filters.longitude !== undefined ? { latitude: filters.latitude, longitude: filters.longitude } : null
  // Use a neighborhood-sized cache bucket; exact device coordinates are never cached.
  const nearby = validCoordinates(point) ? { latitude: Number(point.latitude.toFixed(2)), longitude: Number(point.longitude.toFixed(2)) } : null
  const searchKey = JSON.stringify([city, area.toLowerCase(), nearby])
  return cache.get(searchKey, async () => {
    const queries = [citySearchCache.get(JSON.stringify([city, area.toLowerCase()]), () => searchPages({ textQuery: `${area ? `${area} ` : ""}coworking offices in ${city}` }, 3))]
    if (nearby && !area) queries.push(nearbySearchCache.get(JSON.stringify([city, nearby]), () => searchPages({ textQuery: "coworking space", rankPreference: "DISTANCE", locationBias: { circle: { center: nearby, radius: 12000 } } }, 1)))
    const outcomes = await Promise.allSettled(queries)
    const workspaces = [...new Map(outcomes.flatMap(outcome => outcome.status === "fulfilled" ? outcome.value : []).filter(workspace => matchesCity(workspace.address, city)).map(workspace => [workspace.id, workspace])).values()]
    return { workspaces, ...(outcomes.some(outcome => outcome.status === "rejected") ? { warning: unavailable } : {}) }
  })
}

export async function liveWorkspaceById(id: string): Promise<Workspace | null> {
  if (!/^gp-[A-Za-z0-9_-]{1,255}$/.test(id) || !key()) return null
  return detailCache.get(id, async () => {
    try {
      const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(id.slice(3))}`, {
        headers: { "X-Goog-Api-Key": key()!, "X-Goog-FieldMask": "id,displayName,formattedAddress,location,rating,photos,googleMapsUri" }, cache: "no-store", signal: AbortSignal.timeout(6000),
      })
      return response.ok ? workspaceFromPlace(await response.json()) : null
    } catch { return null }
  })
}

/** Restore unknown-field metadata on persisted Google listings without hiding entered rates. */
export function enrichLiveWorkspace(workspace: Workspace): Workspace {
  if (!/^gp-[A-Za-z0-9_-]+$/.test(workspace.id)) return workspace
  const fields = ["pricePerDay", "pricePerMonth", "pricePerHour", "wifiSpeed", "parking", "cafeteria", "meetingRooms", "chargingPorts", "noiseLevel", "washroomRating", "trafficScore", "metroDistance", "availableSeats"]
  return { ...workspace, placeId: workspace.id.slice(3), listingSource: "google-places",
    sourceUrl: workspace.sourceUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(workspace.name)}&query_place_id=${encodeURIComponent(workspace.id.slice(3))}`,
    unverifiedFields: fields.filter(field => {
      const value = workspace[field as keyof Workspace]
      return !(typeof value === "number" && value > 0) && value !== true && !(field === "noiseLevel" && ["Low", "Medium", "High"].includes(String(value)))
    }),
  }
}

const identity = (value: string) => value.toLowerCase().replace(/coworking|co-working|workspaces?|offices?|business cent(?:er|re)/g, "").replace(/[^a-z0-9]/g, "")
export function mergeLiveWorkspaces(stored: Workspace[], live: Workspace[]): Workspace[] {
  const result = [...stored]
  for (const incoming of live) {
    const index = result.findIndex(workspace => {
      if (workspace.id === incoming.id || (incoming.placeId && workspace.placeId === incoming.placeId)) return true
      const a = identity(workspace.name), b = identity(incoming.name)
      const sameNumber = (a.match(/\d+/g) || []).join("|") === (b.match(/\d+/g) || []).join("|")
      const sameName = sameNumber && a.length >= 8 && b.length >= 8 && (a.includes(b) || b.includes(a))
      const existingPoint = workspaceCoordinates(workspace), newPoint = workspaceCoordinates(incoming)
      return sameName && (!existingPoint || !newPoint || distanceKm(existingPoint, newPoint) < 1)
    })
    if (index < 0) { result.push(incoming); continue }
    const existing = result[index]
    const upgradePhoto = existing.imageIsIllustrative && incoming.images.length > 0
    result[index] = { ...existing, placeId: incoming.placeId, latitude: incoming.latitude, longitude: incoming.longitude,
      images: normalizeImageSources(upgradePhoto ? [...incoming.images, ...existing.images] : [...existing.images, ...incoming.images]),
      ...(upgradePhoto ? { imageIsIllustrative: false, imageAttributions: [] } : {}),
      rating: existing.rating || incoming.rating,
      unverifiedFields: existing.unverifiedFields?.filter(field => !["latitude", "longitude"].includes(field)),
    }
  }
  return result
}
