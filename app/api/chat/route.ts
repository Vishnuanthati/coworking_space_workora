import { getAuthenticatedUserId } from "../../../lib/supabase-server"
import { NextRequest, NextResponse } from "next/server"
import { getChatbotResponse } from "../../../lib/ai"
import { resolveChatSearch, type ChatHistory } from "../../../lib/chat-search"
import { normalizeCity, supportedCities } from "../../../lib/workspace-data"
import { discoverWorkspaces } from "../../../lib/discovery"

export async function POST(req: NextRequest) {
  try { await getAuthenticatedUserId() } catch { return NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) }
  try {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Send a message to the assistant." }, { status: 400 })
    const { message, history, city } = body

    if (typeof message !== "string" || !message.trim() || message.length > 2000 || !Array.isArray(history || []) || (history || []).length > 20 || (history || []).some((item: unknown) => !item || typeof item !== "object" || !("role" in item) || !("parts" in item) || !["user", "model"].includes(String(item.role)) || !Array.isArray(item.parts) || item.parts.length > 4 || !item.parts.every((part: unknown) => typeof part === "string" && part.length <= 2000))) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 })
    }

    const contextCity = typeof city === "string" && supportedCities.includes(normalizeCity(city)) ? normalizeCity(city) : undefined
    const search = resolveChatSearch(message, (history || []) as ChatHistory, contextCity)
    // The chat uses the same stored/published catalogue without waiting on Maps
    // permissions or paid Places lookups for every conversational turn.
    const { workspaces } = await discoverWorkspaces({ city: search.city }, { includeLive: false })
    const chatResponse = await getChatbotResponse(message, history || [], workspaces, contextCity)

    return NextResponse.json(chatResponse)
  } catch (error: unknown) {
    console.error("Chat API error", { name: error instanceof Error ? error.name : "UnknownError" })
    return NextResponse.json({ error: "Could not load workspace suggestions. Please try again." }, { status: 503 })
  }
}
