import { getAuthenticatedAccessToken } from "./supabase-server"

export async function fastApiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T | null> {
  const baseUrl = process.env.FASTAPI_URL?.trim().replace(/\/$/, "")
  // The Python service is optional. Use the Next.js data layer unless enabled.
  if (!baseUrl) return null
  const token = await getAuthenticatedAccessToken()
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options?.headers || {}),
      },
      cache: "no-store",
      signal: options?.signal ?? AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      if ([400,401,403,409,422].includes(res.status)) throw new WorkspaceApiError()
      if (path.startsWith("/api/workspaces?") || path === "/api/workspaces") throw new WorkspaceApiError()
      return null
    }
    return (await res.json()) as T;
  } catch (error) {
    if (error instanceof WorkspaceApiError) throw error;
    if (process.env.FASTAPI_URL) throw new WorkspaceApiError();
    return null;
  }
}

class WorkspaceApiError extends Error {
  constructor() { super("Your request could not be completed. Check your session and try again.") }
}
