"use server"

import { requireAdmin } from "../lib/supabase-server"
import { dbService } from "../lib/dbService"
import { fastApiFetch } from "../lib/fastApiClient"
import { Booking, Workspace } from "../types"
import { invalidateDiscovery } from "../lib/discovery"

export async function addWorkspaceAction(data: Omit<Workspace, "id" | "createdAt" | "updatedAt" | "rating">) {
  await requireAdmin()
  const res = await fastApiFetch<Workspace>("/api/workspaces", {
    method: "POST",
    body: JSON.stringify(data),
  })
  const result = res || await dbService.createWorkspace(data)
  invalidateDiscovery()
  return result
}

export async function updateWorkspaceAction(id: string, data: Partial<Workspace>) {
  await requireAdmin()
  const res = await fastApiFetch<Workspace>(`/api/workspaces/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
  const result = res || await dbService.updateWorkspace(id, data)
  invalidateDiscovery()
  return result
}

export async function deleteWorkspaceAction(id: string) {
  await requireAdmin()
  const res = await fastApiFetch<{ deleted: boolean }>(`/api/workspaces/${encodeURIComponent(id)}`, {
    method: "DELETE",
  })
  const result = res ? res.deleted : await dbService.deleteWorkspace(id)
  invalidateDiscovery()
  return result
}

export async function getAllBookingsAction() {
  await requireAdmin()
  const res = await fastApiFetch<Booking[]>("/api/bookings/all")
  if (res) return res
  return await dbService.getAllBookings()
}

export async function updateBookingStatusAction(id: string, status: string) {
  await requireAdmin()
  const res = await fastApiFetch<{ updated: boolean }>(`/api/bookings/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  })
  if (res) return res.updated
  return await dbService.updateBookingStatus(id, status)
}

export async function deleteReviewAction(id: string) {
  await requireAdmin()
  const res = await fastApiFetch<{ deleted: boolean }>(`/api/reviews/${encodeURIComponent(id)}`, {
    method: "DELETE",
  })
  if (res) return res.deleted
  return await dbService.deleteReview(id)
}
