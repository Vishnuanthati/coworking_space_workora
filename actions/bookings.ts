"use server"

import { getAuthenticatedUser, getAuthenticatedUserId } from "../lib/supabase-server"
import { dbService } from "../lib/dbService"
import { fastApiFetch } from "../lib/fastApiClient"
import { getWorkspaceDetails } from "./workspaces"
import { hourlyQuote, validateVisit } from "../lib/booking-rules"
import { Booking } from "../types"
import { directoryWorkspace } from "../lib/workspace-catalog"

export async function createBookingAction(data: {
  workspaceId: string; date: string; time: string; teamSize: number; purpose: string;
  durationHours?: number; requestType?: "Tour" | "Hourly" | "Team inquiry"
}): Promise<Booking> {
  const user = await getAuthenticatedUser()
  const validated = validateVisit(data)
  const workspace = await getWorkspaceDetails(data.workspaceId)
  if (!workspace) throw new Error("This workspace is no longer available.")
  if (!workspace.unverifiedFields?.includes("availableSeats") && data.teamSize > workspace.availableSeats) throw new Error("Your team exceeds the listed capacity. Choose a smaller team or another venue.")
  const payload = {
    userId: user.id, workspaceId: workspace.id, date: `${data.date}T00:00:00+05:30`, time: data.time,
    teamSize: data.teamSize, purpose: data.purpose.trim(), durationHours: validated.durationHours,
    requestType: validated.requestType,
    quotedTotal: validated.requestType === "Hourly" ? hourlyQuote(workspace, validated.durationHours, data.teamSize) : null,
  }
  const published = directoryWorkspace(workspace.id) || workspace.listingSource === "google-places"
  if (published) await dbService.ensureDirectoryWorkspace(workspace.id)
  const res = published ? null : await fastApiFetch<Booking>("/api/bookings", { method: "POST", body: JSON.stringify(payload) })
  if (res) return res
  if (!await dbService.getUserProfile(user.id)) await dbService.updateUserProfile(user.id, { email: user.email || "", name: user.user_metadata?.full_name || user.user_metadata?.name || null })
  return await dbService.createBooking(payload)
}

export async function getUserBookings(): Promise<Booking[]> {
  const userId = await getAuthenticatedUserId()
  const res = await fastApiFetch<Booking[]>(`/api/bookings?userId=${encodeURIComponent(userId)}`)
  return res || await dbService.getBookings(userId)
}

export async function cancelBookingAction(id: string): Promise<boolean> {
  const userId = await getAuthenticatedUserId()
  const bookings = await getUserBookings()
  if (!bookings.some(booking => booking.id === id && booking.userId === userId)) throw new Error("Request not found.")
  const res = await fastApiFetch<{ updated: boolean }>(`/api/bookings/${encodeURIComponent(id)}/status`, { method: "PATCH", body: JSON.stringify({ status: "Cancelled" }) })
  return res ? res.updated : await dbService.updateBookingStatus(id, "Cancelled", userId)
}
