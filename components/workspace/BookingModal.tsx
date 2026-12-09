"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Calendar, Clock, Users, CheckCircle2, ArrowUpRight } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../ui/dialog"
import { Button } from "../ui/button"
import { Workspace } from "../../types"
import { createBookingAction } from "../../actions/bookings"
import { hourlyQuote, indiaToday, validateVisit } from "../../lib/booking-rules"
import { workspacePrice } from "../../lib/workspace-data"

interface BookingModalProps { open: boolean; onOpenChange: (open: boolean) => void; workspace: Workspace | null }
export default function BookingModal({ open, onOpenChange, workspace }: BookingModalProps) {
  const [date, setDate] = useState("")
  const [time, setTime] = useState("10:00 AM")
  const [teamSize, setTeamSize] = useState(1)
  const [durationHours, setDuration] = useState(1)
  const [requestType, setRequestType] = useState<"Tour" | "Hourly" | "Team inquiry">("Tour")
  const [purpose, setPurpose] = useState("Workspace visit")
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState("")
  useEffect(() => { if (open) { setSuccess(false); setError(""); setDate(""); setTeamSize(1); setDuration(1); setRequestType("Tour") } }, [open, workspace?.id])
  if (!workspace) return null
  const quote = requestType === "Hourly" ? hourlyQuote(workspace, durationHours, teamSize) : null
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError("")
    try {
      validateVisit({ date, time, teamSize, durationHours, requestType, purpose })
      setLoading(true)
      await createBookingAction({workspaceId:workspace.id,date,time,teamSize,durationHours,requestType,purpose})
      setSuccess(true)
    } catch (error) { setError(error instanceof Error ? error.message : "We could not save your request. Please try again.") }
    finally { setLoading(false) }
  }
  const field = "mt-2 w-full rounded-lg border border-input bg-background px-3 py-3 text-base"
  return <Dialog open={open} onOpenChange={value => { if (!loading) onOpenChange(value) }}><DialogContent>
    <DialogHeader><DialogTitle>Make room for your next plan</DialogTitle><DialogDescription>{workspace.name}</DialogDescription></DialogHeader>
    {success ? <div role="status" className="space-y-5 py-6 text-center"><CheckCircle2 className="mx-auto text-primary" size={40} /><h3 className="text-xl font-semibold">Your request is saved</h3><p className="text-base text-muted-foreground">Your request is pending review. It becomes a confirmed visit or hourly reservation only after confirmation.</p><Link href="/bookings" onClick={() => onOpenChange(false)} className="discovery-button">View my requests <ArrowUpRight size={16} /></Link><Button variant="ghost" onClick={() => onOpenChange(false)}>Done</Button></div> :
      <form onSubmit={submit} aria-busy={loading} className="space-y-5">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <label className="block text-sm font-medium">What would you like to do?<select className={field} value={requestType} disabled={loading} onChange={event=>setRequestType(event.target.value as typeof requestType)}><option>Tour</option><option>Hourly</option><option>Team inquiry</option></select></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium"><span className="flex items-center gap-2"><Calendar size={15} />Preferred date</span><input type="date" required min={indiaToday()} className={field} value={date} onChange={event=>setDate(event.target.value)} disabled={loading} /></label><label className="text-sm font-medium"><span className="flex items-center gap-2"><Clock size={15} />Preferred time · IST</span><select className={field} value={time} disabled={loading} onChange={event=>setTime(event.target.value)}>{Array.from({length:15},(_,i)=>i+7).map(hour=>{const value=`${String(hour%12||12).padStart(2,"0")}:00 ${hour>=12?"PM":"AM"}`;return <option key={value}>{value}</option>})}</select></label></div>
        <div className="grid grid-cols-2 gap-4"><label className="text-sm font-medium"><span className="flex items-center gap-2"><Users size={15} />Team size</span><input className={field} type="number" required min={1} max={100} value={teamSize} onChange={event=>setTeamSize(Number(event.target.value))} disabled={loading} /></label><label className="text-sm font-medium">Duration (hr)<select className={field} value={durationHours} disabled={loading} onChange={event=>setDuration(Number(event.target.value))}>{[1,2,3,4,5,6,7,8].map(hours=><option key={hours} value={hours}>{hours} hr</option>)}</select></label></div>
        <label className="block text-sm font-medium">Purpose<select className={field} value={purpose} disabled={loading} onChange={event=>setPurpose(event.target.value)}>{["Workspace visit","Focused work","Team meeting","Client presentation","Training / workshop","Networking / event","Private office inquiry"].map(option=><option key={option}>{option}</option>)}</select></label>
        {requestType === "Hourly" && <div className="rounded-xl border border-border bg-accent p-4"><div className="flex justify-between gap-3 text-base"><span>{quote===null ? "Hourly rate" : "Estimated total"}</span><strong>{quote===null ? workspacePrice(workspace) : `INR ${quote.toLocaleString("en-IN")}`}</strong></div><p className="mt-2 text-sm text-muted-foreground">{quote===null ? "The venue’s hourly rate has not been provided. Request pricing before confirming." : `${durationHours} hr${workspace.hourlyRateUnit==="seat" ? ` × ${teamSize} ${teamSize===1?"seat":"seats"}` : " · room rate"}. Taxes, availability and final terms require venue confirmation.`}</p></div>}
        <p className="text-sm leading-6 text-muted-foreground">Submitting a request does not take a payment or guarantee availability. Track the status in My requests.</p>
        <Button type="submit" className="w-full h-12" disabled={loading}>{loading?"Saving request…":"Send request"}</Button>
      </form>}
  </DialogContent></Dialog>
}
