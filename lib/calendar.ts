import type { Booking } from "../types"

const escape = (value: string) => value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;")
export const bookingLocalDate = (value: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value))
export function bookingCalendar(booking: Booking): string {
  if (booking.status !== "Confirmed") throw new Error("Only confirmed requests can be added to your calendar.")
  const match = booking.time.match(/^(\d{1,2}):([0-5]\d) (AM|PM)$/)
  if (!match) throw new Error("This request has an invalid time.")
  const hour = Number(match[1]) % 12 + (match[3] === "PM" ? 12 : 0)
  const start = new Date(`${bookingLocalDate(booking.date)}T${String(hour).padStart(2, "0")}:${match[2]}:00+05:30`)
  const end = new Date(start.getTime() + (booking.durationHours || 1) * 3600000)
  const stamp = (value: Date) => value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Coworking IQ//Requests//EN", "BEGIN:VEVENT", `UID:${escape(booking.id)}@coworking-iq`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${escape(`${booking.requestType || "Tour"}: ${booking.workspace?.name || "Workspace visit"}`)}`, `LOCATION:${escape(booking.workspace?.address || "")}`, `DESCRIPTION:${escape(booking.purpose)}`, "STATUS:CONFIRMED", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n")
}
