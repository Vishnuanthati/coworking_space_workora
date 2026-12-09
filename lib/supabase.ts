import { createBrowserClient } from "@supabase/ssr"
import { authConfigured, isAdminUser, safeNextPath } from "./access-policy"
import type { User as SupabaseUser } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""

export const supabase =
  authConfigured(supabaseUrl, supabaseAnonKey)
    ? createBrowserClient(supabaseUrl, supabaseAnonKey)
    : null

export interface SessionUser {
  id: string
  email: string
  name: string
  photoUrl: string | null
  role: "admin" | "user"
}

const SESSION_COOKIE = "coworkiq_session"

function setSessionCookie(user: SessionUser | null) {
  if (typeof document === "undefined") return
  if (!user) {
    document.cookie = `${SESSION_COOKIE}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;`
    localStorage.removeItem(SESSION_COOKIE)
    return
  }
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toUTCString()
  document.cookie = `${SESSION_COOKIE}=${encodeURIComponent(JSON.stringify(user))}; expires=${expires}; path=/; SameSite=Lax`
  localStorage.setItem(SESSION_COOKIE, JSON.stringify(user))
}

export function mapSupabaseUser(user: SupabaseUser): SessionUser {
  const email = user.email || ""
  const isAdmin = isAdminUser(user)
  const name =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    (email ? email.split("@")[0].charAt(0).toUpperCase() + email.split("@")[0].slice(1) : "Member")
  return {
    id: user.id,
    email,
    name,
    photoUrl: user.user_metadata?.avatar_url || null,
    role: isAdmin ? "admin" : "user",
  }
}

export const authService = {
  async getSessionUser(): Promise<SessionUser | null> {
    if (!supabase) return null
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) {
      setSessionCookie(null)
      return null
    }
    const mapped = mapSupabaseUser(data.user)
    setSessionCookie(mapped)
    return mapped
  },

  async signIn(email: string, password: string): Promise<{ user: SessionUser | null; error: string | null }> {
    if (!supabase) return { user: null, error: "Supabase is not configured." }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) return { user: null, error: error.message }
    if (!data.user) return { user: null, error: "Unable to sign in." }
    const mapped = mapSupabaseUser(data.user)
    setSessionCookie(mapped)
    return { user: mapped, error: null }
  },

  async signUp(
    email: string,
    password: string,
    name: string,
    nextPath = "/dashboard"
  ): Promise<{ user: SessionUser | null; needsVerification: boolean; error: string | null }> {
    if (!supabase) return { user: null, needsVerification: false, error: "Supabase is not configured." }
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: name.trim(), name: name.trim() },
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNextPath(nextPath))}`,
      },
    })
    if (error) return { user: null, needsVerification: false, error: error.message }
    if (data.user && !data.session) {
      return { user: mapSupabaseUser(data.user), needsVerification: true, error: null }
    }
    if (data.user && data.session) {
      const mapped = mapSupabaseUser(data.user)
      setSessionCookie(mapped)
      return { user: mapped, needsVerification: false, error: null }
    }
    return { user: null, needsVerification: false, error: "Registration failed." }
  },

  async signInWithGoogle(nextPath: string = "/dashboard"): Promise<{ error: string | null }> {
    if (!supabase) return { error: "Supabase is not configured." }
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNextPath(nextPath))}`,
      },
    })
    return { error: error ? error.message : null }
  },

  async sendPasswordReset(email: string): Promise<{ error: string | null }> {
    if (!supabase) return { error: "Supabase is not configured." }
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    })
    return { error: error ? error.message : null }
  },

  async updatePassword(newPassword: string): Promise<{ error: string | null }> {
    if (!supabase) return { error: "Supabase is not configured." }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    return { error: error ? error.message : null }
  },

  async signOut(): Promise<void> {
    setSessionCookie(null)
    if (supabase) {
      await supabase.auth.signOut()
    }
  },
}

// Backward-compatible export for any legacy callers
export const mockAuth = {
  getSession(): SessionUser | null {
    if (typeof document === "undefined") return null
    const match = document.cookie.match(new RegExp(`(^| )${SESSION_COOKIE}=([^;]+)`))
    if (match) {
      try {
        return JSON.parse(decodeURIComponent(match[2])) as SessionUser
      } catch {
        return null
      }
    }
    return null
  },
  logout() {
    void authService.signOut()
  },
}
