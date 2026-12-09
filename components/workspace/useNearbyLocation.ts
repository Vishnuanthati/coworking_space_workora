"use client"

import { useCallback, useEffect, useState } from "react"
import type { Coordinates } from "../../lib/geo"

export function useNearbyLocation() {
  const [location, setLocation] = useState<Coordinates | null>(null)
  const [status, setStatus] = useState("Allow location to find offices closest to you, or choose a city.")
  const [locating, setLocating] = useState(false)
  const locate = useCallback(() => {
    if (!navigator.geolocation) { setStatus("Location is unavailable in this browser. Choose a city or neighborhood."); return }
    setLocating(true)
    setStatus("Finding your location…")
    navigator.geolocation.getCurrentPosition(position => {
      setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude })
      setLocating(false)
      setStatus("Showing offices nearest to your location. Distances are in a straight line.")
    }, error => {
      setLocating(false)
      setStatus(error.code === 1 ? "Location access is off. Allow it in your browser to sort nearby offices, or choose a city." : "We couldn't find your location. Try again or choose a neighborhood.")
    }, { maximumAge: 300000, timeout: 8000, enableHighAccuracy: false })
  }, [])
  useEffect(() => { locate() }, [locate])
  return { location, status, locating, locate }
}
