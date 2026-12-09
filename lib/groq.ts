type Message = { role: "system" | "user" | "assistant"; content: string }

/** Called only by server actions/routes. Credentials never enter the browser bundle. */
export async function groqCompletion(messages: Message[], json = false): Promise<string | null> {
  const key = process.env.GROQ_API_KEY?.trim()
  if (!key) return null
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        messages,
        temperature: 0.3,
        max_completion_tokens: 1800,
        ...(json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    })
    if (!response.ok) {
      // Provider responses can contain request details; never log their bodies.
      console.warn("Groq request unavailable", { status: response.status })
      return null
    }
    const result = await response.json()
    const content: unknown = result.choices?.[0]?.message?.content
    return typeof content === "string" && content.trim() ? content.trim() : null
  } catch {
    console.warn("Groq request timed out or could not connect")
    return null
  }
}
