"use client"

import { useEffect, useRef, useState } from "react"
import type { RecommendationResult, Workspace } from "../../types"
import { rankByDistance } from "../../lib/geo"
import { workspaceCatalog } from "../../lib/workspace-catalog"
import { filterWorkspaces, type WorkspaceFilters } from "../../lib/workspace-data"

type Result = { workspaces: Workspace[]; recommendations?: RecommendationResult[]; warning?: string }
export function useWorkspaceSearch(filters: WorkspaceFilters | null) {
  const [result, setResult] = useState<Result>({ workspaces: [] })
  const [pending, setPending] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [resultCity, setResultCity] = useState("")
  const [error, setError] = useState("")
  const [preview, setPreview] = useState(false)
  const cache = useRef(new Map<string, { result: Result; expires: number }>())
  const currentCity = useRef("")

  useEffect(() => {
    if (!filters) return
    const controller = new AbortController()
    const key = JSON.stringify(Object.entries(filters).sort(([a], [b]) => a.localeCompare(b)))
    const cached = cache.current.get(key)
    setError("")
    if (cached && cached.expires > Date.now()) {
      setResult(cached.result); setResultCity(filters.city || ""); setLoaded(true); setPending(false); setPreview(false)
      currentCity.current = filters.city || ""
      return () => controller.abort()
    }
    // Published offices appear immediately, without waiting for network or Maps.
    // Never display another city's results beneath the newly selected city.
    if (currentCity.current !== filters.city) {
      const offices = rankByDistance(filterWorkspaces(workspaceCatalog, filters), filters.latitude !== undefined && filters.longitude !== undefined ? { latitude: filters.latitude, longitude: filters.longitude } : null)
      setResult({ workspaces: offices }); setLoaded(offices.length > 0); setPreview(offices.length > 0)
      setResultCity(filters.city || ""); currentCity.current = filters.city || ""
    }
    setPending(true)
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams()
      for (const [name, value] of Object.entries(filters)) if (value !== undefined && value !== "" && value !== false && value !== 0) params.set(name, String(value))
      try {
        const response = await fetch(`/api/workspaces?${params}`, { signal: controller.signal, cache: "no-store" })
        if (!response.ok) throw new Error(response.status === 401 ? "Your session has expired. Sign in again to load spaces." : "Live results could not be loaded. Please try again.")
        const data: Result = await response.json()
        if (controller.signal.aborted) return
        cache.current.set(key, { result: data, expires: Date.now() + 60000 })
        if (cache.current.size > 30) cache.current.delete(cache.current.keys().next().value!)
        setResult(data); setResultCity(filters.city || ""); setLoaded(true); setPreview(false)
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Spaces could not be loaded. Please try again.")
      } finally { if (!controller.signal.aborted) setPending(false) }
    }, 120)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [filters])

  return { ...result, recommendations: result.recommendations || [], warning: result.warning || "", pending, loaded, resultCity, error, preview }
}
