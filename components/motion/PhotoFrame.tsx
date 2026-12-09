"use client"

import Image, { type ImageLoaderProps } from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"
import { ImageOff } from "lucide-react"
import { motion, useInView, useReducedMotion } from "framer-motion"
import { motionTokens } from "./tokens"
import { normalizeImageSources } from "../../lib/workspace-data"

export const INTERIOR_PHOTO = "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=85"
export const MEETING_PHOTO = "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=900&q=80"

type PhotoProps = { src?: string; sources?: unknown; alt: string; className?: string; priority?: boolean; sizes?: string; decorative?: boolean; delay?: number; venueFallback?: boolean }
const unsplashLoader = ({ src, width, quality }: ImageLoaderProps) => {
  const url = new URL(src)
  url.searchParams.set("w", String(width))
  url.searchParams.set("q", String(quality || 80))
  url.searchParams.set("auto", "format")
  return url.href
}

export function PhotoFrame(props: PhotoProps) {
  const sources = normalizeImageSources(props.sources ?? props.src)
  if (props.venueFallback && !sources.includes("/workspace-photos/illustrative-workspace.jpg")) sources.push("/workspace-photos/illustrative-workspace.jpg")
  // A different workspace/source set gets a fresh error state, without retrying failed URLs.
  return <ResolvedPhotoFrame key={sources.join("|")} {...props} candidates={sources} />
}
function ResolvedPhotoFrame({ candidates, alt, className = "", priority = false, sizes = "(max-width: 768px) 100vw, 50vw", decorative = false, delay = 0 }: PhotoProps & { candidates: string[] }) {
  const [index, setIndex] = useState(0)
  const onError = useCallback(() => setIndex(current => current + 1), [])
  const reduced = useReducedMotion()
  const src = candidates[index]
  const illustrative = src === "/workspace-photos/illustrative-workspace.jpg"
  const unsplash = src?.startsWith("https://images.unsplash.com/")
  return <div className={`photo-frame relative overflow-hidden bg-secondary ${className}`}>
    {src ? <motion.div className="photo-reveal absolute inset-0" initial={{ y: reduced ? 0 : 12, scale: reduced ? 1 : 1.04 }} whileInView={{ y: 0, scale: 1 }} viewport={{ once: true }} transition={{ duration: reduced ? 0 : motionTokens.entrance, delay: reduced ? 0 : delay, ease: motionTokens.ease }}>
      {src.startsWith("/api/workspace-photo?") ? <PlacePhoto source={src} alt={decorative ? "" : alt} sizes={sizes} priority={priority} onError={onError} /> :
      <Image key={src} src={src} alt={decorative ? "" : illustrative ? "Illustrative coworking interior; not a photograph of this venue" : alt} fill sizes={sizes} priority={priority} loader={unsplash ? unsplashLoader : undefined}
        className={`object-cover ${reduced ? "" : "photo-image"}`} onError={onError}
        unoptimized={!unsplash && !src.startsWith("/")} />}
      {illustrative && !decorative && <span className="absolute right-2 top-2 max-w-[70%] rounded bg-white/95 px-2 py-1 text-xs font-medium text-slate-700">Illustrative photo · Unsplash</span>}
    </motion.div> : <div role={decorative ? undefined : "img"} aria-label={decorative ? undefined : `${alt}: photo unavailable`} className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground"><ImageOff size={28} strokeWidth={1.4} /><span>Photo unavailable</span></div>}
  </div>
}

function PlacePhoto({ source, alt, sizes, priority, onError }: { source: string; alt: string; sizes: string; priority: boolean; onError: () => void }) {
  const [photo, setPhoto] = useState<{ src: string; authors: { displayName: string }[] } | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  const inView = useInView(frame, { once: true, margin: "200px" })
  const enabled = priority || inView
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    fetch(`${source}&metadata=1`, { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error("Photo unavailable")
      return response.json()
    }).then(data => { if (!controller.signal.aborted) setPhoto(data) }).catch(() => { if (!controller.signal.aborted) onError() })
    return () => controller.abort()
  }, [source, onError, enabled])
  return <div ref={frame} className="absolute inset-0">{photo ? <><Image src={photo.src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover photo-image" unoptimized onError={onError} />{photo.authors.length > 0 && <span className="absolute inset-x-0 bottom-0 bg-slate-950/80 px-3 py-1 text-sm text-white">Photo: {photo.authors.map(author => author.displayName).join(", ")}</span>}</> : <div role="status" aria-label="Loading workspace photo" className="absolute inset-0 bg-secondary" />}</div>
}

export function PhotoAttributions({ authors }: { authors?: { displayName: string; uri?: string }[] }) {
  if (!authors?.length) return null
  return <p className="mt-2 flex flex-wrap gap-2 text-sm text-muted-foreground">Photo: {[...new Map(authors.map(author => [author.displayName, author])).values()].map(author => {
    const uri = author.uri?.startsWith("//") ? `https:${author.uri}` : author.uri
    return uri?.startsWith("https://") ? <a key={author.displayName} href={uri} target="_blank" rel="noreferrer" className="underline">{author.displayName}</a> : <span key={author.displayName}>{author.displayName}</span>
  })}</p>
}
