import cityAliases from "./cities.json"
import { hasWorkspaceValue, matchesCity, normalizeCity, supportedCities } from "./workspace-data"
import type { Workspace } from "../types"

export type ChatHistory = { role: "user" | "model"; parts: string[] }[]
export type BudgetUnit = "hour" | "day" | "month"
export interface ChatSearch {
  city?: string; locality?: string; budget?: number; budgetUnit?: BudgetUnit; teamSize?: number;
  quiet?: boolean; parking?: boolean; meetingRooms?: boolean; wifi?: boolean;
}
const words = (value: string) => value.toLowerCase().replace(/hi[\s-]*tech|hi[\s-]*tec/g, "hitec").replace(/[^a-z0-9]+/g, " ").trim()
const contains = (text: string, term: string) => (` ${words(text)} `).includes(` ${words(term)} `)
const areas: [string, string][] = [
  ...["HITEC City", "Madhapur", "Kondapur", "Gachibowli", "Uppal", "Kokapet", "Financial District", "Nanakramguda", "Begumpet", "Jubilee Hills", "Banjara Hills", "Ameerpet", "Punjagutta", "Kothaguda", "Knowledge City", "Secunderabad", "Himayatnagar", "Kothapet"].map(area => [area, "Hyderabad"] as [string, string]),
  ...["Maddilapalem", "Dondaparthy", "AMTZ", "Ram Nagar", "Rushikonda", "Siripuram"].map(area => [area, "Visakhapatnam"] as [string, string]),
  ...["Koramangala", "Indiranagar", "HSR Layout", "Whitefield", "Jayanagar"].map(area => [area, "Bengaluru"] as [string, string]),
  ...["Andheri", "Bandra", "BKC", "Powai", "Lower Parel"].map(area => [area, "Mumbai"] as [string, string]),
  ...["Noida", "Gurgaon", "Gurugram", "Connaught Place", "Saket"].map(area => [area, "Delhi/NCR"] as [string, string]),
]

export function extractChatCity(message: string): string | undefined {
  return supportedCities.find(city => cityAliases[city as keyof typeof cityAliases].some(alias => contains(message, alias)))
}

/** Carry search intent across user turns, while resetting the area on a city change. */
export function resolveChatSearch(message: string, history: ChatHistory = [], contextCity?: string, spaces: Workspace[] = []): ChatSearch {
  let search: ChatSearch = supportedCities.includes(normalizeCity(contextCity || "")) ? { city: normalizeCity(contextCity!) } : {}
  const knownAreas = [...areas, ...spaces.flatMap(workspace => {
    const city = supportedCities.find(name => matchesCity(workspace.address, name))
    return workspace.locality && city && workspace.locality !== city ? [[workspace.locality, city] as [string, string]] : []
  })].sort((a, b) => b[0].length - a[0].length)
  for (const text of [...history.slice(-10).filter(turn => turn.role === "user").map(turn => turn.parts.join(" ")), message]) {
    if (/\b(?:reset|start over|clear filters)\b/i.test(text)) search = { city: search.city }
    const explicitCity = extractChatCity(text)
    const area = knownAreas.find(([name, city]) => contains(text, name) && (!explicitCity || city === explicitCity))
    const city = explicitCity || area?.[1]
    if (city && city !== search.city) search.locality = undefined
    if (city) search.city = city
    if (area) search.locality = area[0]
    if (/\b(?:any area|anywhere|all locations|all areas)\b/i.test(text)) search.locality = undefined
    if (/\b(?:any budget|all budgets|no budget limit|remove budget)\b/i.test(text)) { search.budget = undefined; search.budgetUnit = undefined }
    const amount = text.match(/(?:under|below|within|less than|up to|budget(?: of)?|INR|Rs\.?|\u20b9)\s*(?:(?:INR|Rs\.?|\u20b9)\s*)?([\d,]+(?:\.\d+)?)\s*(k|thousand)?\b/i)
    if (amount) {
      const value = Number(amount[1].replace(/,/g, "")) * (amount[2] ? 1000 : 1)
      if (Number.isFinite(value) && value > 0 && value <= 10000000) search.budget = value
    }
    const unit: BudgetUnit | undefined = /(?:\b(?:per|a|an)\s*(?:hour|hr)\b|\/\s*(?:hr|hour)\b|\bhourly\b)/i.test(text) ? "hour" : /(?:\b(?:per|a)\s*day\b|\/\s*day\b|\bdaily\b|\bday pass\b)/i.test(text) ? "day" : /(?:\b(?:per|a)\s*month\b|\/\s*month\b|\bmonthly\b)/i.test(text) ? "month" : undefined
    if (unit) search.budgetUnit = unit
    const team = text.match(/\b(\d+)\s*(?:people|persons?|members?|seats?|desks?)\b/i)
    if (team) search.teamSize = Math.max(1, Math.min(100, Number(team[1])))
    if (/\b(?:quiet|silent|zoom|low noise)\b/i.test(text)) search.quiet = true
    if (/\bparking\b/i.test(text)) search.parking = true
    if (/\b(?:meeting|conference|boardroom)\b/i.test(text)) search.meetingRooms = true
    if (/\b(?:wifi|wi-fi|internet)\b/i.test(text)) search.wifi = true
  }
  return search
}

export const matchesChatArea = (workspace: Workspace, area: string) => contains(`${workspace.locality || ""} ${workspace.address} ${workspace.name}`, area)
export function chatRate(workspace: Workspace, unit?: BudgetUnit): number | null {
  if (!unit) return null
  const field = unit === "hour" ? "pricePerHour" : unit === "day" ? "pricePerDay" : "pricePerMonth"
  return hasWorkspaceValue(workspace, field) && Number(workspace[field]) > 0 ? Number(workspace[field]) : null
}

export function retrieveChatWorkspaces(search: ChatSearch, spaces: Workspace[]) {
  const pool = spaces.filter(workspace => {
    if (search.city && !matchesCity(workspace.address, search.city)) return false
    if (search.locality && !matchesChatArea(workspace, search.locality)) return false
    const rate = chatRate(workspace, search.budgetUnit)
    if (search.budget && rate !== null && rate > search.budget) return false
    if (search.teamSize && hasWorkspaceValue(workspace, "availableSeats") && workspace.availableSeats < search.teamSize) return false
    if (search.quiet && hasWorkspaceValue(workspace, "noiseLevel") && workspace.noiseLevel !== "Low") return false
    for (const field of ["parking", "meetingRooms"] as const) if (search[field] && hasWorkspaceValue(workspace, field) && !workspace[field]) return false
    if (search.wifi && hasWorkspaceValue(workspace, "wifiSpeed") && workspace.wifiSpeed <= 0) return false
    return true
  }).sort((a, b) => {
    const score = (workspace: Workspace) => (search.budget && chatRate(workspace, search.budgetUnit) !== null ? 100 : 0) + (search.parking && workspace.parking ? 5 : 0) + (search.meetingRooms && workspace.meetingRooms ? 5 : 0) + (search.quiet && workspace.noiseLevel === "Low" ? 5 : 0) + workspace.rating / 10
    return score(b) - score(a)
  })
  const suggestions = pool.slice(0, 3)
  return { pool, suggestions,
    needsBudgetUnit: !!search.budget && !search.budgetUnit,
    needsPriceConfirmation: !!search.budget && suggestions.some(workspace => chatRate(workspace, search.budgetUnit) === null),
    needsCapacityConfirmation: !!search.teamSize && suggestions.some(workspace => !hasWorkspaceValue(workspace, "availableSeats")),
    needsAmenityConfirmation: suggestions.some(workspace => (search.quiet && !hasWorkspaceValue(workspace, "noiseLevel")) || (search.parking && !hasWorkspaceValue(workspace, "parking")) || (search.meetingRooms && !hasWorkspaceValue(workspace, "meetingRooms")) || (search.wifi && !hasWorkspaceValue(workspace, "wifiSpeed"))),
  }
}
