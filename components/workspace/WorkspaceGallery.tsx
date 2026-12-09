"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { ChevronLeft, ChevronRight, Expand } from "lucide-react"
import { normalizeImageSources } from "../../lib/workspace-data"
import { PhotoAttributions, PhotoFrame } from "../motion/PhotoFrame"
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog"
import { motionTokens } from "../motion/tokens"

export default function WorkspaceGallery({ images, name, authors }: { images: string[]; name: string; authors?: { displayName: string; uri?: string }[] }) {
  const photos = normalizeImageSources(images)
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const reduced = useReducedMotion()
  const move = (direction: number) => setIndex(current => (current + direction + photos.length) % photos.length)
  useEffect(() => {
    if (!open || photos.length < 2) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault()
        setIndex(current => (current + (event.key === "ArrowRight" ? 1 : -1) + photos.length) % photos.length)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, photos.length])
  const picture = (lightbox = false) => <motion.div className={`relative overflow-hidden rounded-lg bg-secondary ${lightbox ? "h-[55vh]" : "h-[310px] sm:h-[460px]"}`}
    onPanEnd={(_, info) => { if (photos.length > 1 && Math.abs(info.offset.x) > 45) move(info.offset.x < 0 ? 1 : -1) }} style={{ touchAction: "pan-y" }}>
    <AnimatePresence initial={false} mode="sync"><motion.div key={index} initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : motionTokens.interface }} className="absolute inset-0">
      <PhotoFrame venueFallback src={photos[index]} alt={`${name}, photo ${index + 1}`} className="h-full w-full" sizes={lightbox ? "90vw" : "(max-width: 768px) 100vw, 80vw"} />
    </motion.div></AnimatePresence>
    {!lightbox && photos.length > 0 && <button onClick={() => setOpen(true)} className="absolute bottom-4 right-4 inline-flex min-h-11 items-center gap-2 rounded bg-background px-4 text-sm font-medium"><Expand size={16} />View gallery</button>}
  </motion.div>
  const controls = <div className="gallery-controls"><button onClick={() => move(-1)} disabled={photos.length < 2} aria-label="Previous photo"><ChevronLeft size={18} /></button><button onClick={() => move(1)} disabled={photos.length < 2} aria-label="Next photo"><ChevronRight size={18} /></button></div>
  return <section aria-label={`${name} photo gallery`}>
    {picture()}
    <PhotoAttributions authors={authors} />
    <div className="mt-3 flex items-center justify-between gap-4">
      <div className="flex gap-2 overflow-x-auto py-1">{photos.map((src, i) => <button key={`${src}-${i}`} onClick={() => setIndex(i)} aria-label={`Show photo ${i + 1}`} aria-pressed={i === index} className={`h-14 w-20 shrink-0 overflow-hidden rounded border-2 ${i === index ? "border-primary" : "border-transparent"}`}><PhotoFrame src={src} alt="" decorative className="h-full w-full" sizes="80px" /></button>)}</div>
      {controls}
    </div>
    <p aria-live="polite" className="mt-1 text-sm text-muted-foreground">{photos.length ? `Photo ${index + 1} of ${photos.length}` : "No workspace photography available"}</p>
    <Dialog open={open} onOpenChange={setOpen} wide><DialogContent className="!max-w-none"><DialogTitle>{name} gallery</DialogTitle><div className="mt-5">{picture(true)}<PhotoAttributions authors={authors} /></div><div className="mt-4 flex items-center justify-between"><p aria-live="polite" className="text-sm">Photo {index + 1} of {photos.length}</p>{controls}</div><p className="mt-3 text-sm text-muted-foreground">Use arrow keys or swipe to browse. Escape closes the gallery.</p></DialogContent></Dialog>
  </section>
}
