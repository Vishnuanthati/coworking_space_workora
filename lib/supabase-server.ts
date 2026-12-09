import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { authConfigured, isAdminUser } from "./access-policy"

export async function createSupabaseServerClient() {
  const cookieStore = await cookies()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
  if (!authConfigured(supabaseUrl, supabaseAnonKey)) throw new Error("Authentication is not configured. Contact the site administrator.")

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
          // Server Component read-only cookie context
        }
      },
    },
  })
}

export async function getAuthenticatedUser() {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) throw new Error("Sign in to continue.")
  return data.user
}
export async function getAuthenticatedUserId(): Promise<string> {
  return (await getAuthenticatedUser()).id
}
export async function requireAdmin() {
  const user = await getAuthenticatedUser()
  if (!isAdminUser(user)) throw new Error("Administrator access required.")
  return user.id
}
export async function getAuthenticatedAccessToken() {
  await getAuthenticatedUser()
  const client = await createSupabaseServerClient()
  const { data } = await client.auth.getSession()
  if (!data.session?.access_token) throw new Error("Sign in to continue.")
  return data.session.access_token
}
