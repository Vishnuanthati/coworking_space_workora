export const MEMBER_ROUTES = ["/dashboard", "/compare", "/favorites", "/profile", "/admin", "/workspace", "/bookings", "/api/chat", "/api/workspace-photo", "/api/workspaces"]
export const requiresMember = (path: string) => MEMBER_ROUTES.some(route => path === route || path.startsWith(`${route}/`))
export function safeNextPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\r\n]/.test(value)) return fallback
  try {
    const url = new URL(value, "https://coworking.invalid")
    return url.origin === "https://coworking.invalid" && !["/login", "/signup", "/auth/callback"].includes(url.pathname) ? `${url.pathname}${url.search}${url.hash}` : fallback
  } catch { return fallback }
}
export const isAdminUser = (user: { app_metadata?: Record<string, unknown> } | null | undefined) => user?.app_metadata?.role === "admin"
export const authConfigured = (url?: string, key?: string) => !!url && /^https?:\/\//.test(url) && !url.includes("your-supabase-project") && !!key && !key.includes("your-anon-key")
