"use client"

import * as React from "react"
import { X } from "lucide-react"
import { cn } from "../../lib/utils"

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
  wide?: boolean
}

export function Dialog({ open, onOpenChange, children, wide = false }: DialogProps) {
  const container = React.useRef<HTMLDivElement>(null)
  const closeRef = React.useRef(onOpenChange)
  const titleId = React.useId()
  closeRef.current = onOpenChange
  React.useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const panel = container.current
    const getFocusable = () => Array.from(panel?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]') || []).filter(element => element.getClientRects().length > 0)
    const autofocus = requestAnimationFrame(() => (getFocusable()[0] || panel)?.focus())
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeRef.current(false) }
      if (event.key === "Tab") {
        const elements = getFocusable()
        const first = elements[0]
        const last = elements[elements.length - 1]
        if (!first) { event.preventDefault(); panel?.focus(); return }
        if (event.shiftKey && (document.activeElement === first || !panel?.contains(document.activeElement))) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && (document.activeElement === last || !panel?.contains(document.activeElement))) { event.preventDefault(); first.focus() }
      }
    }
    document.addEventListener("keydown", handleKey)
    return () => {
      cancelAnimationFrame(autofocus)
      document.removeEventListener("keydown", handleKey)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-background/80 backdrop-blur-sm transition-opacity duration-300 animate-in fade-in"
        onClick={() => onOpenChange(false)}
      />
      {/* Content wrapper */}
      <div ref={container} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={`relative z-50 w-full ${wide ? "max-w-5xl" : "max-w-lg"} transition-all duration-300 animate-in fade-in zoom-in-95`}>
        <DialogTitleContext.Provider value={titleId}>
        {React.Children.map(children, child => {
          if (React.isValidElement<{ onClose?: () => void }>(child)) {
            // Pass close handler
            return React.cloneElement(child, { onClose: () => onOpenChange(false) })
          }
          return child
        })}
        </DialogTitleContext.Provider>
      </div>
    </div>
  )
}

interface DialogContentProps {
  children: React.ReactNode
  className?: string
  onClose?: () => void
}

export function DialogContent({ children, className, onClose }: DialogContentProps) {
  return (
    <div className={cn("glass-panel relative rounded-xl border border-border p-6 shadow-lg bg-card/90 max-h-[90vh] overflow-y-auto", className)}>
      <button 
        onClick={onClose}
        type="button"
        className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none cursor-pointer"
      >
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </button>
      {children}
    </div>
  )
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex flex-col space-y-1.5 text-center sm:text-left pb-4 mb-4 border-b border-border/40", className)} {...props} />
  )
}

const DialogTitleContext = React.createContext<string | undefined>(undefined)

export function DialogTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  const id = React.useContext(DialogTitleContext)
  return (
    <h2 id={id} className={cn("text-lg font-semibold leading-none tracking-tight text-foreground pr-8", className)} {...props} />
  )
}

export function DialogDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-base text-muted-foreground", className)} {...props} />
  )
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 pt-4 mt-6 border-t border-border/40", className)} {...props} />
  )
}
