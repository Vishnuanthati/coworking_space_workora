import { dbService } from "./dbService"
import { AsyncCache } from "./async-cache"
import { mergeWorkspaceCatalog, workspaceCatalog } from "./workspace-catalog"
import { filterWorkspaces, normalizeCity, normalizeWorkspace, type WorkspaceFilters } from "./workspace-data"
import { computeRecommendationScore } from "./recommendation"
import { liveWorkspaces, mergeLiveWorkspaces, enrichLiveWorkspace } from "./places"
import { rankByDistance, validCoordinates } from "./geo"

const listingCache = new AsyncCache<Awaited<ReturnType<typeof dbService.getWorkspaces>>>(60000, 12)
export function invalidateDiscovery() { listingCache.clear() }

/** Public office data only. Callers must verify the session before accessing it. */
export async function discoverWorkspaces(filters: WorkspaceFilters = {}, options: { includeLive?: boolean } = {}) {
  const city = filters.city ? normalizeCity(filters.city) : undefined
  let warning: string | undefined
  const liveRequest = options.includeLive === false ? Promise.resolve({ workspaces: [] as import("../types").Workspace[], warning: undefined }) : liveWorkspaces({ ...filters, city })
  let stored: Awaited<ReturnType<typeof dbService.getWorkspaces>>
  try {
    stored = await listingCache.get(city || "All Cities", () => dbService.getWorkspaces(city ? { city } : undefined))
    warning = stored.warning
  } catch {
    stored = { workspaces: [] }
    warning = "Live listing updates are unavailable. Explore published office locations below; confirm pricing and availability with the operator."
  }
  const live = await liveRequest
  if (warning && !stored.workspaces.length && !filterWorkspaces(workspaceCatalog, { city }).length && !live.workspaces.length) throw new Error("Workspace lookup unavailable")
  warning = [warning, live.warning].filter(Boolean).join(" ") || undefined
  const point = filters.latitude !== undefined && filters.longitude !== undefined ? { latitude: filters.latitude, longitude: filters.longitude } : null
  const workspaces = rankByDistance(filterWorkspaces(mergeLiveWorkspaces(mergeWorkspaceCatalog(stored.workspaces.map(enrichLiveWorkspace)), live.workspaces), { ...filters, city }).map(normalizeWorkspace), validCoordinates(point) ? point : null)
  const recommendations = workspaces.filter(w => !w.listingSource).map(w => computeRecommendationScore(w, undefined, filters.budget)).sort((a, b) => b.score - a.score)
  return { workspaces, recommendations, ...(warning ? { warning } : {}) }
}
