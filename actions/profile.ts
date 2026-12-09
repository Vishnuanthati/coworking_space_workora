"use server"

import { getAuthenticatedUser, getAuthenticatedUserId } from "../lib/supabase-server"
import { dbService } from "../lib/dbService"
import { fastApiFetch } from "../lib/fastApiClient"
import { User, Workspace } from "../types"
import { enrichDirectoryWorkspace } from "../lib/workspace-catalog"
import { enrichLiveWorkspace } from "../lib/places"

async function getActiveUserId(): Promise<string> {
  return await getAuthenticatedUserId()
}

export async function getUserProfileAction(): Promise<User | null> {
  const user = await getAuthenticatedUser()
  const userId = user.id
  const res = await fastApiFetch<User | null>(`/api/profile?userId=${encodeURIComponent(userId)}`)
  if (res) return res
  const profile = await dbService.getUserProfile(userId)
  return profile || await updateUserProfileAction({ name: user.user_metadata?.full_name || user.user_metadata?.name || "Member" })
}

export async function updateUserProfileAction(data: Partial<User>): Promise<User | null> {
  const user = await getAuthenticatedUser()
  const userId = user.id
  const changes = { email: user.email, name: data.name, photoUrl: data.photoUrl, preferredBudget: data.preferredBudget, preferredAmenities: data.preferredAmenities }
  const res = await fastApiFetch<User | null>(`/api/profile?userId=${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  })
  if (res) return res
  return await dbService.updateUserProfile(userId, changes)
}

export async function getFavoriteWorkspacesAction(): Promise<Workspace[]> {
  const userId = await getActiveUserId()
  const res = await fastApiFetch<Workspace[]>(`/api/favorites?userId=${encodeURIComponent(userId)}`)
  if (res) return res
  return (await dbService.getFavorites(userId)).map(enrichDirectoryWorkspace).map(enrichLiveWorkspace)
}

export async function syncUserProfile(email: string, name: string): Promise<User | null> {
  await getActiveUserId()
  const profile = await getUserProfileAction()
  if (!profile) {
    return await updateUserProfileAction({ email, name })
  }
  return profile
}
