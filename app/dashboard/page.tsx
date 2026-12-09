"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Search, SlidersHorizontal, MapPin, ArrowLeftRight, X, RefreshCw, LocateFixed } from "lucide-react"
import { Button } from "../../components/ui/button"
import WorkspaceCard from "../../components/workspace/WorkspaceCard"
import BookingModal from "../../components/workspace/BookingModal"
import { GoogleMapView } from "../../components/workspace/GoogleMapView"
import { SkeletonCard } from "../../components/motion/MotionPrimitives"
import { getFavoriteWorkspaceIdsAction } from "../../actions/workspaces"
import { useNearbyLocation } from "../../components/workspace/useNearbyLocation"
import { nearestSupportedCity, rankByDistance } from "../../lib/geo"
import { useWorkspaceSearch } from "../../components/workspace/useWorkspaceSearch"
import { Workspace } from "../../types"

import { normalizeCity, supportedCities as cities, workspacePrice, workspaceNumber, hasWorkspaceValue } from "../../lib/workspace-data"
const defaults = { city: "Hyderabad", search: "", locality: "", spaceType: "", operator: "", hourlyOnly: false, budget: 0, teamSize: 0, wifiSpeed: 0, parking: false, cafeteria: false, meetingRooms: false, twentyFourSeven: false, silentWorkspace: false, metroNearby: false }
type Filters = typeof defaults
const amenities = [
  ["parking", "Parking"], ["cafeteria", "Cafeteria"], ["meetingRooms", "Meeting rooms"], ["twentyFourSeven", "24/7 access"], ["silentWorkspace", "Quiet workspace"], ["metroNearby", "Metro within 1 km"],
] as const
const inputClass = "w-full rounded-md border border-border bg-background px-3 py-2 text-base"

export default function Dashboard() {
  const [draft, setDraft] = useState<Filters>(defaults)
  const [applied, setApplied] = useState<Filters | null>(null)
  const { location, status: locationStatus, locating, locate } = useNearbyLocation()
  const userChoseCity = useRef(false)
  const searchFilters = useMemo(() => applied ? { ...applied, ...(location ? { latitude: Number(location.latitude.toFixed(3)), longitude: Number(location.longitude.toFixed(3)) } : {}) } : null, [applied, location])
  const { workspaces, recommendations, pending, loaded, resultCity, error, warning, preview } = useWorkspaceSearch(searchFilters)
  const [tab, setTab] = useState("nearest")
  const [favoriteIds, setFavoriteIds] = useState<string[]>([])
  const [favoritesPending, setFavoritesPending] = useState(false)
  const [favoritesError, setFavoritesError] = useState("")
  const [compared, setCompared] = useState<Workspace[]>([])
  const [notice, setNotice] = useState("")
  const [selectedMapSpace, setSelectedMapSpace] = useState<Workspace | null>(null)
  const [bookingWorkspace, setBookingWorkspace] = useState<Workspace | null>(null)
  const [showMap, setShowMap] = useState(true)
  const [showFilters, setShowFilters] = useState(false)
  const [displayLimit, setDisplayLimit] = useState(12)
  const reduced = useReducedMotion()
  const selectedSpaceDetailsRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    userChoseCity.current = params.has("city")
    const requestedCity = normalizeCity(params.get("city") || "Hyderabad")
    const initial = { ...defaults, city: requestedCity && cities.includes(requestedCity) ? requestedCity : defaults.city, teamSize: params.has("teamSize") ? Math.max(1, Math.min(100, Number(params.get("teamSize")) || 1)) : 0, meetingRooms: params.get("meetingRooms") === "true", spaceType: ["Meeting room","Private office","Managed office","Training room","Coworking"].includes(params.get("spaceType") || "") ? params.get("spaceType")! : "" }
    setDraft(initial)
    setApplied(initial)
  }, [])
  useEffect(() => {
    if (!location || userChoseCity.current) return
    const city = nearestSupportedCity(location)
    if (!city) return
    setDraft(current => ({ ...current, city, locality: "", search: "", operator: "" }))
    setApplied(current => ({ ...(current || defaults), city, locality: "", search: "", operator: "" }))
  }, [location])
  useEffect(() => { if (applied?.city) window.dispatchEvent(new CustomEvent("workspace-city", { detail: applied.city })) }, [applied?.city])
  useEffect(() => { setDisplayLimit(12) }, [applied, tab])
  useEffect(() => {
    const update = (event: Event) => {
      const { id, saved } = (event as CustomEvent<{ id: string; saved: boolean }>).detail
      setFavoriteIds(ids => saved ? [...new Set([...ids, id])] : ids.filter(value => value !== id))
    }
    window.addEventListener("workspace-favorite", update)
    return () => window.removeEventListener("workspace-favorite", update)
  }, [])
  useEffect(() => {
    let active = true
    setFavoritesPending(true)
    setFavoritesError("")
    getFavoriteWorkspaceIdsAction().then(ids => { if (active) setFavoriteIds(ids) })
      .catch(() => { if (active) setFavoritesError("Sign in to view your saved spaces. If you’re signed in, check your connection and try again.") })
      .finally(() => { if (active) setFavoritesPending(false) })
    return () => { active = false }
  }, [])

  const reset = () => { const clean = { ...defaults, city: draft.city }; setDraft(clean); setApplied(clean) }
  const toggleCompare = (ws: Workspace, checked: boolean) => {
    if (!checked) { setCompared(list => list.filter(item => item.id !== ws.id)); setNotice(`${ws.name} removed from comparison.`); return }
    if (compared.some(item => item.id === ws.id)) return
    if (compared.length >= 3) { setNotice("You can compare up to three spaces. Remove one to add another."); return }
    setCompared(list => [...list, ws]); setNotice(`${ws.name} added to comparison.`)
  }
  const visible = useMemo(() => (tab === "nearest" ? rankByDistance(workspaces, location) : tab === "ai" ? (recommendations.length ? [...recommendations.map(r => r.workspace), ...workspaces.filter(ws => !recommendations.some(r => r.workspace.id === ws.id))] : workspaces) : tab === "popular" ? [...workspaces].sort((a,b) => b.rating-a.rating) : tab === "price" ? [...workspaces].sort((a,b)=>(a.pricePerHour||Infinity)-(b.pricePerHour||Infinity)) : tab === "nearby" ? [...workspaces].sort((a,b) => (hasWorkspaceValue(a, "metroDistance") ? a.metroDistance : Infinity)-(hasWorkspaceValue(b, "metroDistance") ? b.metroDistance : Infinity)) : workspaces.filter(ws => favoriteIds.includes(ws.id))), [tab, recommendations, workspaces, favoriteIds, location])
  useEffect(() => {
    if (selectedMapSpace && !visible.some(workspace => workspace.id === selectedMapSpace.id)) setSelectedMapSpace(null)
  }, [visible, selectedMapSpace])
  const selectedMapSpaceId = selectedMapSpace?.id
  useEffect(() => {
    if (!selectedMapSpaceId || !showMap) return
    selectedSpaceDetailsRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" })
  }, [selectedMapSpaceId, reduced, showMap])

  const chips = applied ? [
    ...(applied.operator ? [{ label: applied.operator, key: "operator" as const, value: "" }] : []),
    ...(applied.locality ? [{ label: applied.locality, key: "locality" as const, value: "" }] : []),
    ...(applied.spaceType ? [{ label: applied.spaceType, key: "spaceType" as const, value: "" }] : []),
    ...(applied.hourlyOnly ? [{ label: "Hourly rates available", key: "hourlyOnly" as const, value: false }] : []),
    ...(applied.search ? [{ label: `Search: ${applied.search}`, key: "search" as const, value: "" }] : []),
    ...amenities.filter(([key]) => applied[key]).map(([key,label]) => ({ label, key, value: false })),
    ...(applied.wifiSpeed ? [{ label: "150+ Mbps WiFi", key: "wifiSpeed" as const, value: 0 }] : []),
    ...(applied.budget !== defaults.budget ? [{ label: `Up to INR ${applied.budget}/hr`, key: "budget" as const, value: defaults.budget }] : []),
    ...(applied.teamSize !== defaults.teamSize ? [{ label: `${applied.teamSize} people`, key: "teamSize" as const, value: defaults.teamSize }] : []),
  ] : []

  return <div className={`space-y-6 ${compared.length ? "pb-28" : ""}`}>
    <header className="flex flex-col justify-between gap-5 border-b border-border pb-7 sm:flex-row sm:items-end"><div><p className="eyebrow">MAKE ROOM FOR A BETTER WORKDAY</p><h1 className="section-heading !mt-2">Your next space <em>starts here.</em></h1><p className="mt-3 text-base text-muted-foreground">A quiet corner, a shared table, or room for the whole team.</p></div><label className="flex items-center gap-3 text-sm font-medium"><MapPin size={16} /><span className="sr-only">City</span><select aria-label="City" className={inputClass} value={draft.city} onChange={event => { userChoseCity.current = true; const filters = {...draft,city:event.target.value,locality:"",search:"",operator:""}; setDraft(filters); setApplied(filters) }}>{cities.map(city => <option key={city} value={city}>{city === "Visakhapatnam" ? "Visakhapatnam (Vizag)" : city}</option>)}</select></label></header>
    <div className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 sm:flex-row sm:items-center"><p role="status" className="text-sm text-muted-foreground">{location && !nearestSupportedCity(location) ? "Your location is outside our supported cities. Browse the selected city or search a neighborhood." : locationStatus}</p><Button type="button" variant="outline" disabled={locating} onClick={() => { userChoseCity.current = false; setTab("nearest"); locate() }}><LocateFixed size={16} className="mr-2" />{locating ? "Locating…" : "Near me"}</Button></div>
    <nav aria-label="Workspace solutions" className="solution-tabs">{[["","All spaces"],["Meeting room","Meeting rooms"],["Private office","Private offices"],["Managed office","Managed offices"],["Training room","Training & workshops"]].map(([value,label])=><button key={value} aria-pressed={draft.spaceType===value} className={draft.spaceType===value?"active":""} onClick={()=>{const filters={...draft,spaceType:value};setDraft(filters);setApplied(filters)}}>{label}</button>)}</nav>
    <section aria-label="Workspace search" className="rounded-lg border border-border bg-card p-4 sm:p-5">
      <form onSubmit={event => { event.preventDefault(); setApplied({...draft}) }} className="flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-3.5 text-muted-foreground" size={17} /><input aria-label="Search workspace name or area" placeholder="A neighborhood, a workspace, a new possibility…" className={`${inputClass} pl-10`} value={draft.search} onChange={event => setDraft({...draft, search:event.target.value})} /></div><div className="flex gap-2"><Button type="button" variant="outline" aria-expanded={showFilters} aria-controls="workspace-filters" onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={16} className="mr-2" />Filters</Button><Button type="submit" className="flex-1 sm:flex-none">{pending ? "Searching…" : "Find my space"}</Button></div></form>
      <AnimatePresence initial={false}>{showFilters && <motion.div id="workspace-filters" initial={reduced ? false : {height:0,opacity:0}} animate={{height:"auto",opacity:1}} exit={{height:0,opacity:0}} className="overflow-hidden"><div className="mt-5 grid gap-5 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-4"><label className="text-sm font-medium">Locality / neighborhood<input className={`${inputClass} mt-2`} placeholder={draft.city === "Visakhapatnam" ? "e.g. Maddilapalem" : "e.g. Madhapur"} value={draft.locality} onChange={event=>setDraft({...draft,locality:event.target.value})} /></label><label className="text-sm font-medium">Operator<select aria-label="Office operator" className={`${inputClass} mt-2`} value={draft.operator} onChange={event=>setDraft({...draft,operator:event.target.value})}><option value="">All operators</option>{[...new Set(["Awfis","iSprout","CoKarma","Qubexpro","IKSANA","Works9to9", ...workspaces.map(space => space.operator).filter((name): name is string => !!name)])].map(name=><option key={name}>{name}</option>)}</select></label><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={draft.hourlyOnly} onChange={event=>setDraft({...draft,hourlyOnly:event.target.checked})} className="h-4 w-4 accent-primary" />Hourly rates available</label><label className="space-y-3 text-sm font-medium"><span className="flex justify-between">Hourly budget <strong>{draft.budget ? `INR ${draft.budget}` : "Any"}</strong></span><input aria-label="Maximum hourly budget" className="h-11 w-full accent-primary" type="range" min={0} max={2000} step={50} value={draft.budget} onChange={event => setDraft({...draft,budget:Number(event.target.value)})} /></label><label className="space-y-2 text-sm font-medium"><span>Team size</span><input type="number" min={1} max={50} className={inputClass} placeholder="Any team size" value={draft.teamSize || ""} onChange={event => setDraft({...draft,teamSize:event.target.value ? Math.max(1,Math.min(50,Number(event.target.value)||1)) : 0})} /></label><div className="sm:col-span-2 grid grid-cols-1 gap-x-4 sm:grid-cols-2">{amenities.map(([key,label]) => <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-primary" checked={draft[key]} onChange={event => setDraft({...draft,[key]:event.target.checked})} />{label}</label>)}<label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-primary" checked={!!draft.wifiSpeed} onChange={event => setDraft({...draft,wifiSpeed:event.target.checked ? 150 : 0})} />150+ Mbps WiFi</label></div></div><div className="mt-4 flex flex-wrap justify-end gap-3"><Button variant="ghost" onClick={reset}><RefreshCw size={14} className="mr-2" />Reset filters</Button><Button onClick={() => {setApplied({...draft});setShowFilters(false)}}>Apply filters</Button></div></motion.div>}</AnimatePresence>
    </section>
    {workspaces.length > 0 && <div className="flex flex-wrap items-center gap-2" aria-label="Explore neighborhoods"><span className="mr-1 text-sm text-muted-foreground">Explore nearby</span>{[...new Set(workspaces.map(space => space.locality).filter((value): value is string => !!value))].slice(0, 8).map(area => <button key={area} className="filter-chip" aria-pressed={applied?.locality === area} onClick={() => { const updated = { ...draft, locality: area }; setDraft(updated); setApplied(updated) }}>{area}</button>)}</div>}
    {chips.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Applied filters">{chips.map(chip => <button key={chip.key} className="filter-chip" aria-label={`Remove filter: ${chip.label}`} onClick={() => { if (!applied) return; const updated = {...applied,[chip.key]:chip.value}; setDraft(updated); setApplied(updated) }}>{chip.label}<X size={13} /></button>)}</div>}
    {warning && <p role="status" className="rounded-lg border border-border bg-accent p-4 text-base">{warning}</p>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-base text-red-700">{error}{loaded && " Your previous results are still here."}<button className="ml-3 underline" onClick={() => setApplied({...draft})}>Retry</button></p>}
    <p role="status" className="text-sm text-primary">{notice}</p>
    <div className="flex justify-end"><Button variant="outline" aria-pressed={showMap} onClick={()=>setShowMap(!showMap)}><MapPin size={16} className="mr-2" />{showMap?"Hide map":"Show map"}</Button></div>
    <div className="grid items-start gap-6 lg:grid-cols-12">
      <section className={`min-w-0 space-y-5 ${showMap ? "lg:col-span-7" : "lg:col-span-12"}`} aria-label="Workspace results" aria-busy={pending || favoritesPending}>
        <div className="flex gap-5 overflow-x-auto border-b border-border" aria-label="Sort and filter results">{[["nearest","Nearest to you"],["ai","Best match"],["price","Price: low to high"],["popular","Top rated"],["nearby","Near metro"],["favorites","Favorites"]].map(([value,label]) => <button key={value} aria-pressed={tab===value} className={`min-h-11 shrink-0 border-b-2 px-1 text-sm font-medium transition-colors ${tab===value ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`} onClick={() => setTab(value)}>{label}</button>)}</div>
        <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground" aria-live="polite"><span>{pending ? preview ? `${visible.length} published offices in ${resultCity} · Checking updates…` : loaded ? `${resultCity} results while updating…` : "Finding your spaces…" : `${visible.length} spaces in ${resultCity}`}</span><span>{tab==="nearest" ? location ? "Nearest located offices first" : "Allow location to sort by distance" : tab==="ai" ? "Ranked around your priorities" : "Details from workspace listings"}</span></div>
        {favoritesError && tab === "favorites" ? <p role="alert" className="rounded border border-border bg-card p-6 text-base">{favoritesError} <Link href="/login" className="underline">Sign in</Link></p> : (!loaded && pending) || (tab === "favorites" && favoritesPending) ? <div className="grid gap-5 sm:grid-cols-2"><SkeletonCard /><SkeletonCard /></div> : visible.length ? <div className={`grid gap-5 ${showMap?"xl:grid-cols-2":"md:grid-cols-2 xl:grid-cols-3"}`}>{visible.slice(0, displayLimit).map(ws => { const rec = recommendations.find(r=>r.workspace.id===ws.id); return <div key={ws.id}><WorkspaceCard workspace={ws} initialFavorite={favoriteIds.includes(ws.id)} score={tab==="ai" ? rec?.score : undefined} reasons={tab==="ai" ? rec?.reasons : undefined} onBookClick={setBookingWorkspace} onShowOnMap={showMap ? setSelectedMapSpace : undefined} onCompareToggle={toggleCompare} isCompared={compared.some(item=>item.id===ws.id)} /></div> })}</div> : <div className="rounded-lg border border-dashed border-border p-10 text-center"><Search size={26} className="mx-auto mb-4 text-muted-foreground" /><h2 className="font-medium">{tab==="favorites" ? "No saved spaces in these results" : "A little more room to explore?"}</h2><p className="mt-2 text-base leading-6 text-muted-foreground">{tab==="favorites" ? "Save spaces using the heart, or view your complete favorites list." : "Try a higher budget, a different neighborhood, or fewer filters."}</p>{tab==="favorites" ? <Link href="/favorites" className="text-link mt-4">View all favorites</Link> : <Button variant="outline" className="mt-5" onClick={reset}>Reset filters</Button>}</div>}
        {visible.length > displayLimit && <div className="text-center"><Button variant="outline" onClick={() => setDisplayLimit(limit => limit + 12)}>Show more offices ({visible.length - displayLimit} remaining)</Button></div>}
        {visible.some(space => space.distanceApproximate) && <p className="text-xs text-muted-foreground">Area distance estimates use neighborhood centers, not exact office entrances. Area data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap contributors</a>.</p>}
        {workspaces.some(ws => ws.listingSource) && <p className="text-sm leading-6 text-muted-foreground">Includes published operator and marketplace listings. Prices and availability require venue confirmation. Source links appear on each office.</p>}
      </section>
      {showMap && <aside className="rounded-lg border border-border bg-card lg:col-span-5"><div className="border-b border-border p-5"><p className="eyebrow">GET TO KNOW THE NEIGHBORHOOD</p><h2 className="mt-2 font-medium">Find your daily surroundings</h2><p className="mt-1 text-sm text-muted-foreground">Select a marker or a workspace card to see its details below the map.</p></div><GoogleMapView city={draft.city} userLocation={location} spaces={visible} selectedSpace={selectedMapSpace} onSelectSpace={setSelectedMapSpace} />{selectedMapSpace && <div ref={selectedSpaceDetailsRef} className="space-y-3 p-5 scroll-mt-24" aria-live="polite"><Link href={`/workspace/${selectedMapSpace.id}`} className="font-semibold hover:underline">{selectedMapSpace.name}</Link><p className="text-sm leading-5 text-muted-foreground">{selectedMapSpace.address}</p><div className="flex flex-wrap gap-4 text-sm"><span>{workspacePrice(selectedMapSpace)}</span><span>{workspaceNumber(selectedMapSpace, "metroDistance", " km to metro")}</span></div><div className="flex flex-wrap items-center gap-3"><Link className="discovery-button" href={`/workspace/${selectedMapSpace.id}`}>Explore space</Link><Button size="sm" onClick={()=>setBookingWorkspace(selectedMapSpace)}>Book visit</Button></div></div>}</aside>}
    </div>
    <AnimatePresence>{compared.length>0 && <motion.aside initial={reduced ? false : {y:16,opacity:0}} animate={{y:0,opacity:1}} exit={{y:16,opacity:0}} aria-label="Selected comparison spaces" className="fixed bottom-4 left-4 right-4 z-40 flex max-w-2xl flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-4 shadow-xl sm:bottom-6 sm:left-6 sm:right-auto"><ArrowLeftRight size={20} /><div className="mr-auto"><p className="text-sm font-semibold">Your shortlist</p><p className="text-sm text-muted-foreground">{compared.length} of 3 spaces</p></div><Link href={`/compare?ids=${compared.map(ws=>encodeURIComponent(ws.id)).join(",")}`} className="discovery-button">Compare spaces</Link><Button variant="ghost" onClick={()=>setCompared([])}>Clear</Button><div className="flex w-full flex-wrap gap-2">{compared.map(ws=><button className="filter-chip" key={ws.id} aria-label={`Remove ${ws.name} from comparison`} onClick={()=>toggleCompare(ws,false)}>{ws.name}<X size={12} /></button>)}</div></motion.aside>}</AnimatePresence>
    <BookingModal open={!!bookingWorkspace} onOpenChange={open=>{if(!open)setBookingWorkspace(null)}} workspace={bookingWorkspace} />
  </div>
}
