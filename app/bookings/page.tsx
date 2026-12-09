"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { CalendarDays, Clock, Users, ArrowUpRight, Download, RefreshCw } from "lucide-react"
import { getUserBookings, cancelBookingAction } from "../../actions/bookings"
import { bookingCalendar, bookingLocalDate } from "../../lib/calendar"
import type { Booking } from "../../types"
import { Button } from "../../components/ui/button"

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState("All")
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const load = useCallback(async () => {
    setError("")
    try { setBookings((await getUserBookings()).sort((a,b)=>new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime())) }
    catch { setError("We couldn’t load your requests. Check your connection and try again.") }
    finally { setLoading(false) }
  }, [])
  useEffect(()=>{load()},[load])
  const cancel = async (id: string) => {
    setCancelling(id); setError("")
    try {
      if (!await cancelBookingAction(id)) throw new Error("Request not found")
      setBookings(items=>items.map(item=>item.id===id?{...item,status:"Cancelled"}:item))
      setConfirmId(null)
    } catch { setError("We couldn’t cancel this request. Please try again.") }
    finally { setCancelling(null) }
  }
  const download = (booking: Booking) => {
    try {
      const uri=URL.createObjectURL(new Blob([bookingCalendar(booking)],{type:"text/calendar;charset=utf-8"}))
      const link=document.createElement("a"); link.href=uri; link.download="coworking-iq-visit.ics"; link.click(); setTimeout(()=>URL.revokeObjectURL(uri),1000)
    } catch { setError("A calendar event could not be created for this request.") }
  }
  const visible=bookings.filter(booking=>filter==="All"||booking.status===filter)
  return <div className="space-y-8"><header className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">YOUR PLANS, IN ONE PLACE</p><h1 className="section-heading">My requests</h1><p className="mt-3 text-base text-muted-foreground">Track tours, hourly workspace requests and team inquiries.</p></div><Button variant="outline" onClick={load}><RefreshCw size={16} className="mr-2" />Refresh</Button></header>
    <nav aria-label="Request status filters" className="flex gap-2 overflow-x-auto">{["All","Pending","Confirmed","Cancelled"].map(status=><button key={status} aria-pressed={filter===status} onClick={()=>setFilter(status)} className={`filter-chip whitespace-nowrap ${filter===status?"!bg-primary text-white":""}`}>{status}</button>)}</nav>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}</p>}
    {loading ? <p role="status" className="py-12 text-muted-foreground">Loading your requests…</p> : visible.length ? <div className="grid gap-5 lg:grid-cols-2">{visible.map(booking=><article key={booking.id} className="rounded-2xl border border-border bg-card p-6"><div className="flex items-start justify-between gap-4"><div><p className="eyebrow">{booking.requestType || "Tour"}</p><h2 className="mt-2 text-xl font-semibold">{booking.workspace?.name || "Workspace request"}</h2></div><span className={`rounded-full px-3 py-1 text-sm ${booking.status==="Confirmed"?"bg-emerald-50 text-emerald-800":booking.status==="Cancelled"?"bg-slate-100 text-slate-600":"bg-amber-50 text-amber-900"}`}>{booking.status}</span></div><div className="mt-5 flex flex-wrap gap-5 text-sm text-muted-foreground"><span className="flex items-center gap-2"><CalendarDays size={16} />{bookingLocalDate(booking.date)}</span><span className="flex items-center gap-2"><Clock size={16} />{booking.time} IST · {booking.durationHours||1} hr</span><span className="flex items-center gap-2"><Users size={16} />{booking.teamSize} people</span></div><p className="mt-4 text-base">{booking.purpose}</p>{booking.requestType==="Hourly" && <p className="mt-3 text-sm text-muted-foreground">{booking.quotedTotal ? `Estimate: INR ${booking.quotedTotal.toLocaleString("en-IN")} · subject to venue confirmation` : "Hourly pricing to be confirmed by the venue"}</p>}<div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4"><Link className="text-link mr-auto" href={`/workspace/${booking.workspaceId}`}>Workspace details <ArrowUpRight size={15} /></Link>{booking.status==="Confirmed" && <Button variant="outline" size="sm" onClick={()=>download(booking)}><Download size={15} className="mr-2" />Calendar</Button>}{booking.status!=="Cancelled" && <Button variant="ghost" size="sm" onClick={()=>setConfirmId(booking.id)}>Cancel request</Button>}</div>{confirmId===booking.id && <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-border p-3"><p className="mr-auto text-sm">Cancel this request?</p><Button size="sm" variant="destructive" disabled={cancelling===booking.id} onClick={()=>cancel(booking.id)}>{cancelling===booking.id?"Cancelling…":"Yes, cancel"}</Button><Button size="sm" variant="ghost" onClick={()=>setConfirmId(null)}>Keep request</Button></div>}</article>)}</div> : <section className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center"><CalendarDays size={32} className="mx-auto text-primary" /><h2 className="mt-5 text-xl font-semibold">No {filter==="All"?"":filter.toLowerCase()} requests yet</h2><p className="mt-3 text-muted-foreground">Find a workspace and schedule your next visit.</p><Link className="discovery-button mt-6" href="/dashboard">Find a workspace <ArrowUpRight size={16} /></Link></section>}
  </div>
}
