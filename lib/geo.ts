import type { Workspace } from "../types"
import localityCenters from "./locality-centers.json"
import { matchesCity, supportedCities } from "./workspace-data"

export interface Coordinates { latitude: number; longitude: number }
export const cityCenters: Record<string, Coordinates> = {
  Hyderabad: { latitude: 17.385, longitude: 78.4867 },
  Bengaluru: { latitude: 12.9716, longitude: 77.5946 },
  Mumbai: { latitude: 19.076, longitude: 72.8777 },
  "Delhi/NCR": { latitude: 28.6139, longitude: 77.209 },
  Visakhapatnam: { latitude: 17.6868, longitude: 83.2185 },
}
export function validCoordinates(point: Coordinates | null | undefined): point is Coordinates {
  return !!point && Number.isFinite(point.latitude) && Number.isFinite(point.longitude) && Math.abs(point.latitude) <= 90 && Math.abs(point.longitude) <= 180
}
export function workspaceCoordinates(workspace: Workspace): Coordinates | null {
  return validCoordinates(workspace) && !workspace.unverifiedFields?.some(field => field === "latitude" || field === "longitude") && (workspace.latitude !== 0 || workspace.longitude !== 0) ? { latitude: workspace.latitude, longitude: workspace.longitude } : null
}
export function distanceKm(a: Coordinates, b: Coordinates): number {
  const radians = (degrees: number) => degrees * Math.PI / 180
  const lat = radians(b.latitude - a.latitude), lng = radians(b.longitude - a.longitude)
  const h = Math.sin(lat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(lng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)))
}
export function nearestSupportedCity(point: Coordinates): string | null {
  if (!validCoordinates(point)) return null
  const closest = Object.entries(cityCenters).map(([city, center]) => ({ city, distance: distanceKm(point, center) })).sort((a, b) => a.distance - b.distance)[0]
  return closest && closest.distance <= 150 ? closest.city : null
}
export function rankByDistance(spaces: Workspace[], point?: Coordinates | null): Workspace[] {
  if (!validCoordinates(point)) return spaces.map(workspace => ({ ...workspace, distanceKm: undefined, distanceApproximate: undefined }))
  return spaces.map(workspace => {
    const exact = workspaceCoordinates(workspace)
    const city = supportedCities.find(name => matchesCity(workspace.address, name))
    const area = city && workspace.locality ? localityCenters[`${city}:${workspace.locality}` as keyof typeof localityCenters] : null
    const position = exact || area
    return { ...workspace, distanceKm: position ? distanceKm(point, position) : undefined, distanceApproximate: position ? !exact : undefined }
  })
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
}

export function mapEmbedUrl(city: string, workspace?: Workspace | null): string {
  const exactCenter = workspace ? workspaceCoordinates(workspace) : null
  const areaCenter = workspace?.locality ? localityCenters[`${city}:${workspace.locality}` as keyof typeof localityCenters] : null
  const center = exactCenter || areaCenter || cityCenters[city] || cityCenters.Hyderabad
  const zoom = exactCenter ? 15 : areaCenter ? 14 : 12
  return `https://maps.google.com/maps?ll=${center.latitude},${center.longitude}&z=${zoom}&output=embed`
}
