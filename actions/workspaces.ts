"use server"

import { getAuthenticatedUserId } from "../lib/supabase-server"
import { dbService } from "../lib/dbService"
import { fastApiFetch } from "../lib/fastApiClient"
import { getRecommendationExplanation, summarizeReviews } from "../lib/ai"
import { discoverWorkspaces } from "../lib/discovery"
import { directoryWorkspace, enrichDirectoryWorkspace } from "../lib/workspace-catalog"
import { normalizeCity, normalizeWorkspace } from "../lib/workspace-data"
import { RecommendationResult, Review, Workspace } from "../types"
import { getUserProfileAction } from "./profile"
import { liveWorkspaceById, enrichLiveWorkspace } from "../lib/places"

async function getActiveUserId(): Promise<string> {
  return await getAuthenticatedUserId()
}

export async function searchWorkspaces(filters?: Parameters<typeof dbService.getWorkspaces>[0]) {
  await getAuthenticatedUserId()
  if (filters?.city) filters = { ...filters, city: normalizeCity(filters.city) }
  const params = new URLSearchParams()
  if (filters) {
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        params.set(k, String(v))
      }
    })
  }
  const qs = params.toString()
  const res = await fastApiFetch<{ workspaces: Workspace[]; recommendations?: RecommendationResult[]; source?: string; warning?: string }>(
    `/api/workspaces${qs ? `?${qs}` : ""}`
  )
  const result = res || await discoverWorkspaces(filters)
  return { ...result, workspaces: result.workspaces.map(normalizeWorkspace), recommendations: result.recommendations?.map(item => ({ ...item, workspace: normalizeWorkspace(item.workspace) })) }
}

export async function getWorkspaceDetails(id: string) {
  await getAuthenticatedUserId()
  if (/^gp-[A-Za-z0-9_-]+$/.test(id)) {
    const live = await liveWorkspaceById(id)
    const stored = await dbService.getWorkspaceById(id).catch(() => null)
    return live || stored ? normalizeWorkspace(enrichLiveWorkspace({ ...live, ...stored } as Workspace)) : null
  }
  const published = directoryWorkspace(id)
  if (published) {
    const stored = await dbService.getWorkspaceById(id).catch(() => null)
    return stored ? enrichDirectoryWorkspace(stored) : published
  }
  const res = await fastApiFetch<Workspace>(`/api/workspaces/${encodeURIComponent(id)}`)
  const workspace = res || await dbService.getWorkspaceById(id)
  return workspace ? normalizeWorkspace(workspace) : null
}

export async function toggleFavoriteAction(workspaceId: string): Promise<boolean> {
  const userId = await getActiveUserId()
  await getUserProfileAction()
  if (directoryWorkspace(workspaceId) || workspaceId.startsWith("gp-")) {
    await dbService.ensureDirectoryWorkspace(workspaceId)
    return await dbService.toggleFavorite(userId, workspaceId)
  }
  const res = await fastApiFetch<{ isFavorite: boolean }>("/api/favorites/toggle", {
    method: "POST",
    body: JSON.stringify({ userId, workspaceId }),
  })
  if (res) return res.isFavorite
  return await dbService.toggleFavorite(userId, workspaceId)
}

export async function isFavoriteAction(workspaceId: string): Promise<boolean> {
  const userId = await getActiveUserId()
  const favs = await fastApiFetch<Workspace[]>(`/api/favorites?userId=${encodeURIComponent(userId)}`)
  if (favs) return favs.some(w => w.id === workspaceId)
  const fallbackFavs = await dbService.getFavorites(userId)
  return fallbackFavs.some(w => w.id === workspaceId)
}

export async function getRecommendationExplanationAction(workspaceId: string, preferredBudget?: number): Promise<string> {
  await getAuthenticatedUserId()
  const qs = preferredBudget ? `?preferredBudget=${preferredBudget}` : ""
  const res = await fastApiFetch<{ explanation: string }>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/explanation${qs}`
  )
  if (res?.explanation) return res.explanation
  const workspace = directoryWorkspace(workspaceId) || await dbService.getWorkspaceById(workspaceId)
  if (!workspace) return "Workspace not found."
  return await getRecommendationExplanation(workspace, preferredBudget)
}

export async function submitReview(workspaceId: string, rating: number, comment: string): Promise<Review> {
  const userId = await getActiveUserId()
  await getUserProfileAction()
  if (directoryWorkspace(workspaceId) || workspaceId.startsWith("gp-")) await dbService.ensureDirectoryWorkspace(workspaceId)
  const res = await fastApiFetch<Review>(`/api/workspaces/${encodeURIComponent(workspaceId)}/reviews`, {
    method: "POST",
    body: JSON.stringify({ userId, rating, comment }),
  })
  if (res) return res
  return await dbService.createReview({
    userId,
    workspaceId,
    rating,
    comment,
    pros: [rating >= 4 ? "Good facilities" : "Reasonable desk setup"],
    cons: rating <= 3 ? ["Minor structural noise"] : [],
  })
}

export async function summarizeWorkspaceReviews(workspaceId: string) {
  await getAuthenticatedUserId()
  const workspace = await dbService.getWorkspaceById(workspaceId).catch(() => null)
  return summarizeReviews(workspace?.reviews || [])
}

export async function getFavoriteWorkspaceIdsAction(): Promise<string[]> {
  const userId = await getActiveUserId()
  return (await dbService.getFavorites(userId)).map(w => w.id)
}
