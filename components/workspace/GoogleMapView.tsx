"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { LocateFixed, MapPin } from "lucide-react"
import { cityCenters, mapEmbedUrl, workspaceCoordinates, type Coordinates } from "../../lib/geo"
import type { Workspace } from "../../types"

interface GoogleMapViewProps {
  spaces: Workspace[]
  selectedSpace: Workspace | null
  onSelectSpace: (space: Workspace) => void
  city?: string
  userLocation?: Coordinates | null
}

declare global {
  interface Window {
    // Google Maps is loaded by its browser SDK, independently of the server Places API.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    google?: any
    gm_authFailure?: () => void
  }
}

export function GoogleMapView({ spaces, selectedSpace, onSelectSpace, city = "Hyderabad" }: GoogleMapViewProps) {
  const mapped = useMemo(() => spaces.filter(space => workspaceCoordinates(space)), [spaces])
  const container = useRef<HTMLDivElement | null>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const map = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markers = useRef<any[]>([])
  const lastBounds = useRef("")
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  const selectedPoint = useMemo(() => selectedSpace ? workspaceCoordinates(selectedSpace) : null, [selectedSpace])
  const embedded = !apiKey || !ready || error || !mapped.length || (!!selectedSpace && !selectedPoint)

  useEffect(() => {
    if (!apiKey) return
    const previousAuthFailure = window.gm_authFailure
    const authFailure = () => { setError(true); previousAuthFailure?.() }
    window.gm_authFailure = authFailure
    if (window.google?.maps) {
      setReady(true)
      return () => { if (window.gm_authFailure === authFailure) window.gm_authFailure = previousAuthFailure }
    }
    let script = document.getElementById("google-maps-sdk") as HTMLScriptElement | null
    const onLoad = () => setReady(!!window.google?.maps)
    const onError = () => setError(true)
    if (!script) {
      script = document.createElement("script")
      script.id = "google-maps-sdk"
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`
      script.async = true; script.defer = true
      script.addEventListener("load", onLoad)
      script.addEventListener("error", onError)
      document.head.appendChild(script)
    } else {
      script.addEventListener("load", onLoad)
      script.addEventListener("error", onError)
    }
    return () => {
      script?.removeEventListener("load", onLoad); script?.removeEventListener("error", onError)
      if (window.gm_authFailure === authFailure) window.gm_authFailure = previousAuthFailure
    }
  }, [apiKey])

  useEffect(() => {
    if (embedded || !container.current || !window.google?.maps) return
    if (!map.current || map.current.getDiv() !== container.current) {
      const center = selectedPoint || workspaceCoordinates(mapped[0]) || cityCenters[city]
      map.current = new window.google.maps.Map(container.current, {
        center: { lat: center.latitude, lng: center.longitude }, zoom: 13,
        disableDefaultUI: true, zoomControl: true, streetViewControl: false,
        styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }],
      })
      lastBounds.current = ""
    }
    markers.current.forEach(marker => marker.setMap(null))
    markers.current = []
    const bounds = new window.google.maps.LatLngBounds()
    for (const workspace of mapped) {
      const position = { lat: workspace.latitude, lng: workspace.longitude }
      bounds.extend(position)
      const selected = workspace.id === selectedSpace?.id
      const marker = new window.google.maps.Marker({
        map: map.current, position, title: workspace.name,
        label: { text: "📍", fontSize: selected ? "28px" : "23px" },
        icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: selected ? 21 : 17, fillColor: "#ffffff", fillOpacity: 1, strokeColor: selected ? "#3659D9" : "#cbd5e1", strokeWeight: selected ? 3 : 1 },
        zIndex: selected ? 100 : 1,
      })
      marker.addListener("click", () => onSelectSpace(workspace))
      markers.current.push(marker)
    }
    const boundsKey = `${city}:${mapped.map(space => `${space.id}:${space.latitude}:${space.longitude}`).join("|")}`
    if (lastBounds.current !== boundsKey) {
      if (mapped.length === 1) { map.current.setCenter({ lat: mapped[0].latitude, lng: mapped[0].longitude }); map.current.setZoom(14) }
      else map.current.fitBounds(bounds, 40)
      lastBounds.current = boundsKey
    } else if (selectedPoint) map.current.panTo({ lat: selectedPoint.latitude, lng: selectedPoint.longitude })
    return () => { markers.current.forEach(marker => marker.setMap(null)); markers.current = [] }
  }, [embedded, mapped, selectedSpace, selectedPoint, city, onSelectSpace])

  const recenter = () => {
    if (!map.current || !window.google?.maps || !mapped.length) return
    const bounds = new window.google.maps.LatLngBounds()
    mapped.forEach(space => bounds.extend({ lat: space.latitude, lng: space.longitude }))
    map.current.fitBounds(bounds, 40)
  }
  return <div className="relative h-[340px] w-full overflow-hidden border-b border-border bg-slate-50 sm:h-[380px]">
    {embedded ? <iframe key={`${city}:${selectedSpace?.id || "city"}`} title={`${selectedSpace?.name || city} Google Map`} src={mapEmbedUrl(city, selectedSpace)} className="h-full w-full border-0" loading="lazy" allowFullScreen referrerPolicy="no-referrer-when-downgrade" /> : <div ref={container} className="h-full w-full" />}
    {!embedded && <button type="button" onClick={recenter} className="absolute right-3 top-3 flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm"><LocateFixed size={15} />Fit offices</button>}
    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedSpace ? `${selectedSpace.name} ${selectedSpace.address}` : `coworking spaces ${city}`)}`} target="_blank" rel="noreferrer" className="absolute bottom-3 right-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-blue-700 shadow-sm"><MapPin size={15} />Open in Google Maps</a>
  </div>
}
