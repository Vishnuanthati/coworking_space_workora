import cityAliases from "./cities.json"
import type { Workspace } from "../types"

export const supportedCities = Object.keys(cityAliases)
export const workspaceOperator = (name: string) => ["iSprout", "CoKarma", "Regus", "WeWork", "Awfis", "Smartworks", "Qubexpro", "IKSANA", "Works9to9"].find(operator => name.toLowerCase().includes(operator.toLowerCase()))
export interface WorkspaceFilters {
  latitude?: number; longitude?: number;
  city?: string; search?: string; locality?: string; spaceType?: string; operator?: string;
  hourlyOnly?: boolean; budget?: number; teamSize?: number; wifiSpeed?: number;
  parking?: boolean; cafeteria?: boolean; meetingRooms?: boolean; chargingPorts?: boolean;
  noiseLevel?: string; metroNearby?: boolean; twentyFourSeven?: boolean; silentWorkspace?: boolean;
}
const words = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
export function normalizeCity(value: string): string {
  return Object.entries(cityAliases).find(([city, aliases]) => [city, ...aliases].some(alias => words(alias) === words(value)))?.[0] || value.trim()
}
export function matchesCity(address: string, city?: string): boolean {
  if (!city || city === "All Cities") return true
  const canonical = normalizeCity(city)
  const aliases = cityAliases[canonical as keyof typeof cityAliases] || [canonical]
  return aliases.some(alias => (` ${words(address)} `).includes(` ${words(alias)} `))
}
export function normalizeImageSources(value: unknown): string[] {
  let candidates: unknown[] = []
  if (Array.isArray(value)) candidates = value
  else if (typeof value === "string") {
    try { const parsed: unknown = JSON.parse(value); candidates = Array.isArray(parsed) ? parsed : [value] } catch { candidates = [value] }
  }
  return [...new Set(candidates.flatMap(item => {
    const raw = typeof item === "string" ? item : item && typeof item === "object" && "url" in item ? item.url : null
    if (typeof raw !== "string") return []
    const src = raw.trim()
    if (src.startsWith("/") && !src.startsWith("//") && !src.includes("\\")) return [src]
    if (/^(?:\.\/)?[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)*\.(?:jpe?g|png|webp|avif|gif)(?:\?[^\s]*)?$/i.test(src) && !src.includes("..")) return [`/${src.replace(/^\.\//, "")}`]
    try {
      const url = new URL(src)
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return []
      // Older Places responses exposed expiring media URLs and the API key.
      const photo = url.pathname.match(/^\/v1\/(places\/[^/]+\/photos\/[^/]+)\/media$/)
      if (url.hostname === "places.googleapis.com" && photo) return [`/api/workspace-photo?name=${encodeURIComponent(photo[1])}`]
      return [url.href]
    } catch { return [] }
  }))]
}
export const hasWorkspaceValue = (workspace: Workspace, field: keyof Workspace) => workspace[field] !== null && workspace[field] !== undefined && !workspace.unverifiedFields?.includes(field)
export const workspaceNumber = (workspace: Workspace, field: keyof Workspace, suffix = "") => hasWorkspaceValue(workspace, field) ? `${workspace[field]}${suffix}` : "Not provided"
export const workspacePrice = (workspace: Workspace, field: "pricePerHour" | "pricePerDay" | "pricePerMonth" = "pricePerHour") => hasWorkspaceValue(workspace, field) && Number(workspace[field]) > 0 ? `INR ${workspace[field]!.toLocaleString("en-IN")}` : "Price on request"
export function normalizeWorkspace(workspace: Workspace): Workspace {
  return { ...workspace, images: normalizeImageSources(workspace.images) }
}

/** Apply the same filters to database and published directory listings. */
export function filterWorkspaces(spaces: Workspace[], filters: WorkspaceFilters = {}): Workspace[] {
  return spaces.filter(w => {
    if (!matchesCity(w.address, filters.city)) return false
    const text = `${w.name} ${w.address} ${w.locality || ""}`.toLowerCase()
    if (filters.search && !text.includes(filters.search.trim().toLowerCase())) return false
    if (filters.locality && !text.includes(filters.locality.trim().toLowerCase())) return false
    if (filters.operator && w.operator !== filters.operator) return false
    if (filters.spaceType && !(w.supportedSpaceTypes || [w.spaceType]).some(type => type === filters.spaceType) && !(filters.spaceType === "Meeting room" && w.meetingRooms)) return false
    if (filters.hourlyOnly && !(hasWorkspaceValue(w, "pricePerHour") && Number(w.pricePerHour) > 0)) return false
    if (filters.budget && hasWorkspaceValue(w, "pricePerHour") && Number(w.pricePerHour) > filters.budget) return false
    if (filters.teamSize && hasWorkspaceValue(w, "availableSeats") && w.availableSeats < filters.teamSize) return false
    for (const field of ["parking", "cafeteria", "meetingRooms", "chargingPorts"] as const) if (filters[field] && (!hasWorkspaceValue(w, field) || !w[field])) return false
    if (filters.wifiSpeed && (!hasWorkspaceValue(w, "wifiSpeed") || w.wifiSpeed < filters.wifiSpeed)) return false
    if (filters.metroNearby && (!hasWorkspaceValue(w, "metroDistance") || w.metroDistance > 1)) return false
    if ((filters.silentWorkspace || (filters.noiseLevel && filters.noiseLevel !== "Any")) && w.noiseLevel !== (filters.silentWorkspace ? "Low" : filters.noiseLevel)) return false
    if (filters.twentyFourSeven && !w.publishedAmenities?.includes("24/7 access") && !w.workspaceAmenities?.some(item => item.amenity?.name === "24/7 Access")) return false
    return true
  })
}
