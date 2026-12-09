"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Wifi, VolumeX, MapPin, Heart, ArrowLeftRight, Calendar, Sparkles, ArrowUpRight, Star, Coffee, Video } from "lucide-react"
import { Button } from "../ui/button"
import { Workspace } from "../../types"
import { toggleFavoriteAction, isFavoriteAction } from "../../actions/workspaces"
import { hasWorkspaceValue, workspaceNumber, workspacePrice } from "../../lib/workspace-data"
import { PhotoAttributions, PhotoFrame } from "../motion/PhotoFrame"
import { authService } from "../../lib/supabase"

interface WorkspaceCardProps {
  workspace: Workspace
  score?: number
  reasons?: string[]
  onBookClick?: (ws: Workspace) => void
  onShowOnMap?: (ws: Workspace) => void
  onCompareToggle?: (ws: Workspace, isChecked: boolean) => void
  isCompared?: boolean
  initialFavorite?: boolean
  onFavoriteChange?: (id: string, saved: boolean) => void
}

export default function WorkspaceCard({ workspace, score, reasons, onBookClick, onShowOnMap, onCompareToggle, isCompared = false, initialFavorite, onFavoriteChange }: WorkspaceCardProps) {
  const [isFav, setIsFav] = useState(initialFavorite ?? false)
  const [favLoading, setFavLoading] = useState(false)
  const [feedback, setFeedback] = useState("")
  const [favoriteError, setFavoriteError] = useState(false)
  useEffect(() => {
    if (initialFavorite !== undefined) { setIsFav(initialFavorite); return }
    let active = true
    authService.getSessionUser().then(user => user ? isFavoriteAction(workspace.id) : false).then(result => { if (active) setIsFav(result) }).catch(() => {})
    return () => { active = false }
  }, [workspace.id, initialFavorite])
  const handleFavoriteClick = async () => {
    setFavLoading(true)
    setFeedback("")
    setFavoriteError(false)
    try {
      const saved = await toggleFavoriteAction(workspace.id)
      setIsFav(saved)
      setFeedback(saved ? "Saved to favorites" : "Removed from favorites")
      onFavoriteChange?.(workspace.id, saved)
      window.dispatchEvent(new CustomEvent("workspace-favorite", { detail: { id: workspace.id, saved } }))
    } catch {
      setFavoriteError(true)
      setFeedback("Could not update favorites. Check your connection or sign in.")
    } finally { setFavLoading(false) }
  }
  return <article className={`workspace-card group flex h-full flex-col overflow-hidden rounded-lg border bg-card ${isCompared ? "border-primary ring-1 ring-primary" : "border-border"}`}>
    <div className="relative">
      <Link href={`/workspace/${workspace.id}`} className="block" aria-label={`Explore ${workspace.name}`}>
        <PhotoFrame venueFallback sources={workspace.images} alt={workspace.imageIsIllustrative ? `${workspace.operator} illustrative website image` : `${workspace.name} workspace photo`} className="aspect-[4/3]" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 45vw, 30vw" />
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded bg-background/95 px-3 py-2 text-[14px] font-medium">Explore space <ArrowUpRight size={14} /></span>
      </Link>
      {workspace.imageIsIllustrative && <span className="absolute bottom-16 left-3 rounded bg-white/95 px-2 py-1 text-xs text-slate-700">Illustrative image</span>}
      <button type="button" onClick={handleFavoriteClick} disabled={favLoading} aria-label={`${isFav ? "Remove" : "Save"} ${workspace.name} ${isFav ? "from" : "to"} favorites`} aria-pressed={isFav} className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-primary shadow-sm transition-transform active:scale-95">
        <Heart size={18} className={isFav ? "fill-[#6452B3] text-[#6452B3]" : ""} />
      </button>
      {score !== undefined && <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded bg-primary px-3 py-2 text-[14px] font-medium text-white"><Sparkles size={13} />{Math.round(score)}% match</span>}
    </div>
    <div className="flex flex-1 flex-col gap-4 p-5"><PhotoAttributions authors={workspace.imageAttributions} />
      <div><Link href={`/workspace/${workspace.id}`} className="hover:text-primary"><h3 className="text-xl font-semibold leading-snug tracking-tight">{workspace.name}</h3></Link><p className="mt-2 flex items-start gap-1.5 text-sm leading-5 text-muted-foreground"><MapPin size={13} className="mt-1 shrink-0" />{workspace.address}</p></div>
      {workspace.distanceKm !== undefined && <p className="inline-flex items-center gap-1.5 text-sm font-medium text-primary"><MapPin size={14} />{workspace.distanceApproximate ? "About " : ""}{workspace.distanceKm < 1 ? `${Math.round(workspace.distanceKm * 1000)} m` : `${workspace.distanceKm.toFixed(1)} km`} from you{workspace.distanceApproximate ? " (area estimate)" : ""}</p>}
      {workspace.operator && <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-accent px-3 py-1 font-medium text-primary">{workspace.operator}</span>{workspace.supportedSpaceTypes?.slice(0, 3).map(type => <span key={type} className="rounded-full border border-border px-3 py-1 text-muted-foreground">{type}</span>)}</div>}
      {workspace.sourceUrl && <a href={workspace.sourceUrl} target="_blank" rel="noreferrer" className="text-sm text-primary underline underline-offset-4">View published listing <ArrowUpRight size={12} className="inline" /></a>}
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-[14px] text-muted-foreground"><span className="flex items-center gap-1.5"><Wifi size={14} />{workspaceNumber(workspace, "wifiSpeed", " Mbps")}</span><span className="flex items-center gap-1.5"><VolumeX size={14} />{workspaceNumber(workspace, "noiseLevel")} noise</span>{workspace.cafeteria && <span className="flex items-center gap-1.5"><Coffee size={14} />Cafeteria</span>}{workspace.meetingRooms && <span className="flex items-center gap-1.5"><Video size={14} />Meeting rooms</span>}</div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">{workspace.rating > 0 && <span className="flex items-center gap-1"><Star size={12} className="text-[#6452B3]" />{workspace.rating} rating</span>}<span className="text-muted-foreground">{hasWorkspaceValue(workspace, "availableSeats") ? `${workspace.availableSeats} desks available` : "Availability on inquiry"}</span></div>
      {reasons && reasons.length > 0 && <details className="rounded bg-accent/60 px-3 text-sm"><summary className="flex min-h-11 items-center gap-2 font-medium"><Sparkles size={13} />Why this matches you</summary><ul className="space-y-2 pb-3 text-muted-foreground">{reasons.map(reason => <li key={reason}>{reason}</li>)}</ul></details>}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"><div><span className="text-lg font-semibold">{workspacePrice(workspace)}</span>{hasWorkspaceValue(workspace, "pricePerHour") && <span className="text-sm text-muted-foreground"> / hr</span>}</div><div className="flex flex-wrap gap-2">{onCompareToggle && <Button size="icon" variant={isCompared ? "secondary" : "outline"} onClick={() => onCompareToggle(workspace, !isCompared)} aria-pressed={isCompared} aria-label={`${isCompared ? "Remove" : "Add"} ${workspace.name} ${isCompared ? "from" : "to"} comparison`}><ArrowLeftRight size={16} /></Button>}{onShowOnMap && <Button size="sm" variant="outline" onClick={() => onShowOnMap(workspace)}><MapPin size={14} className="mr-2" />Show on map</Button>}{onBookClick ? <Button size="sm" onClick={() => onBookClick(workspace)}><Calendar size={14} className="mr-2" />Book visit</Button> : <Link className="text-link" href={`/workspace/${workspace.id}`}>View details <ArrowUpRight size={14} /></Link>}</div></div>
      <div aria-live="polite" className={`text-sm ${favoriteError ? "text-destructive" : "text-primary"}`}>{feedback}{favoriteError && <Link href="/login" className="ml-1 underline">Sign in</Link>}</div>
    </div>
  </article>
}
