import type { Workspace } from "../types"

export const indiaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
export function validateVisit(input: { date: string; time: string; teamSize: number; durationHours?: number; requestType?: string; purpose: string }) {
  const calendarDate = new Date(`${input.date}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== input.date || input.date < indiaToday()) throw new Error("Choose a valid date from today onwards.")
  const match = input.time.match(/^(0?[1-9]|1[0-2]):([0-5]\d) (AM|PM)$/)
  if (!match) throw new Error("Choose a valid visit time.")
  const hours = Number(match[1]) % 12 + (match[3] === "PM" ? 12 : 0)
  const duration = input.durationHours ?? 1
  if (!Number.isInteger(duration) || duration < 1 || duration > 8 || hours + duration > 24) throw new Error("Choose a duration of 1 to 8 hours within the same day.")
  if (!Number.isInteger(input.teamSize) || input.teamSize < 1 || input.teamSize > 100) throw new Error("Team size must be between 1 and 100.")
  const timestamp = new Date(`${input.date}T${String(hours).padStart(2, "0")}:${match[2]}:00+05:30`)
  if (timestamp <= new Date()) throw new Error("Choose a time in the future.")
  if (!input.purpose.trim() || input.purpose.length > 500) throw new Error("Tell us your purpose in 500 characters or fewer.")
  if (input.requestType && !["Tour", "Hourly", "Team inquiry"].includes(input.requestType)) throw new Error("Choose a valid request type.")
  return { durationHours: duration, requestType: (input.requestType || "Tour") as "Tour" | "Hourly" | "Team inquiry", timestamp }
}
export function hourlyQuote(workspace: Workspace, hours: number, teamSize: number): number | null {
  if (!workspace.pricePerHour || !Number.isFinite(workspace.pricePerHour) || workspace.unverifiedFields?.includes("pricePerHour") || !["seat", "room"].includes(workspace.hourlyRateUnit || "")) return null
  return Math.round(workspace.pricePerHour * hours * (workspace.hourlyRateUnit === "seat" ? teamSize : 1) * 100) / 100
}
