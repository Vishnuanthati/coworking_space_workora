"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { 
  Wifi, VolumeX, MapPin, Heart, Calendar, ArrowLeft, 
  Users, Train, Coffee, Sparkles,
  Car, Video, Star
} from "lucide-react"
import { Button } from "../../../components/ui/button"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../../components/ui/card"
import WorkspaceGallery from "../../../components/workspace/WorkspaceGallery"
import BookingModal from "../../../components/workspace/BookingModal"
import { getWorkspaceDetails, toggleFavoriteAction, isFavoriteAction, submitReview, summarizeWorkspaceReviews } from "../../../actions/workspaces"
import type { ReviewSummary } from "../../../lib/ai"
import { hasWorkspaceValue, workspaceNumber, workspacePrice } from "../../../lib/workspace-data"
import { Workspace } from "../../../types"

export default function WorkspaceDetailsPage() {
  const { id } = useParams()
  const router = useRouter()
  const workspaceId = id as string

  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [loading, setLoading] = useState(true)
  const [isFav, setIsFav] = useState(false)
  const [favLoading, setFavLoading] = useState(false)

  // AI Review Summary
  const [aiSummary, setAiSummary] = useState<ReviewSummary | null>(null)
  const [aiSummaryLoading, setAiSummaryLoading] = useState(true)

  // Write new review
  const [newRating, setNewRating] = useState(5)
  const [newComment, setNewComment] = useState("")
  const [reviewSubmitting, setReviewSubmitting] = useState(false)

  // Booking Modal
  const [showBookingModal, setShowBookingModal] = useState(false)

  const [feedback, setFeedback] = useState("")

  const fetchDetails = useCallback(async () => {
    try {
      const data = await getWorkspaceDetails(workspaceId)
      if (!data) {
        router.push("/dashboard")
        return
      }
      setWorkspace(data)
      setLoading(false)

      // Fetch favorite status
      const fav = await isFavoriteAction(workspaceId).catch(() => false)
      setIsFav(fav)

      // Fetch AI summary
      if (data.reviews && data.reviews.length > 0) {
        setAiSummaryLoading(true)
        const summary = await summarizeWorkspaceReviews(workspaceId)
        setAiSummary(summary)
      } else {
        setAiSummary({
          pros: [],
          cons: ["No reviews written yet"],
          summary: "There are no reviews to summarize yet. Share your experience after a visit."
        })
      }
    } catch (e) {
      console.error(e)
      setFeedback("Something went wrong. Check your connection and sign in, then try again.")
    } finally {
      setLoading(false)
      setAiSummaryLoading(false)
    }
  }, [workspaceId, router])

  useEffect(() => {
    if (workspaceId) {
      fetchDetails()
    }
  }, [workspaceId, fetchDetails])

  const handleFavoriteToggle = async () => {
    setFeedback("")
    setFavLoading(true)
    try {
      const result = await toggleFavoriteAction(workspaceId)
      setIsFav(result)
      setFeedback(result ? "Workspace saved." : "Workspace removed from favorites.")
    } catch (e) {
      console.error(e)
      setFeedback("Something went wrong. Check your connection and sign in, then try again.")
    } finally {
      setFavLoading(false)
    }
  }

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return

    setFeedback("")
    setReviewSubmitting(true)
    try {
      await submitReview(workspaceId, newRating, newComment)
      setNewComment("")
      setNewRating(5)
      // Reload workspace details
      await fetchDetails()
      setFeedback("Thank you. Your review has been published.")
    } catch (e) {
      console.error(e)
      setFeedback("Something went wrong. Check your connection and sign in, then try again.")
    } finally {
      setReviewSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-[70vh] flex-col items-center justify-center space-y-4">
        <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-base text-muted-foreground font-semibold">Loading workspace details...</p>
      </div>
    )
  }

  if (!workspace) return null

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Back button */}
      <button 
        onClick={() => router.back()}
        className="inline-flex items-center space-x-1 text-base font-semibold text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Search</span>
      </button>

      <p role="status" className="text-base text-primary">{feedback}</p>
      {workspace.sourceUrl && <div className="rounded-lg border border-border bg-accent p-4 text-sm leading-6"><p>Published office listing · Checked {workspace.sourceCheckedAt}. Confirm current plans, rates and availability with the venue.</p><a href={workspace.sourceUrl} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-4">View source listing</a></div>}
      {/* Header Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold text-foreground tracking-tight">{workspace.name}</h1>
          <p className="text-base text-muted-foreground flex items-center">
            <MapPin className="h-4 w-4 mr-1 text-muted-foreground" />
            {workspace.address}
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {/* Favorite Toggle */}
          <Button
            variant={isFav ? "secondary" : "outline"}
            onClick={handleFavoriteToggle}
            disabled={favLoading}
            aria-pressed={isFav}
            className={`cursor-pointer ${isFav ? "text-red-500 border-red-500/20 bg-red-50/40 dark:bg-red-950/20" : ""}`}
          >
            <Heart className={`h-4.5 w-4.5 mr-1.5 ${isFav ? "fill-red-500 text-red-500" : ""}`} />
            <span>{isFav ? "Saved to Favorites" : "Add to Favorites"}</span>
          </Button>

          {/* Book visit button */}
          <Button
            onClick={() => setShowBookingModal(true)}
            className="shadow-lg font-bold cursor-pointer"
          >
            <Calendar className="h-4 w-4 mr-1.5" />
            Book a Visit
          </Button>
        </div>
      </div>

      {workspace.imageIsIllustrative && <p className="text-sm text-muted-foreground">The operator website image below is illustrative; it is not a confirmed photograph of this office.</p>}
      <WorkspaceGallery images={workspace.images || []} name={workspace.name} authors={workspace.imageAttributions} />

      {/* Page Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Specifications & Details (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Workspace Description */}
          <Card className="bg-card/50 border-border shadow-sm">
            <CardHeader className="p-6 pb-2">
              <CardTitle className="text-lg font-bold">About the Workspace</CardTitle>
            </CardHeader>
            <CardContent className="p-6 pt-2">
              <p className="text-base text-foreground leading-relaxed">{workspace.description}</p>
            </CardContent>
          </Card>

          {/* Core Specs metrics card */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="glass-panel p-4 rounded-xl border border-border flex flex-col justify-center space-y-1 bg-card/60">
              <Wifi className="h-5 w-5 text-blue-500" />
              <span className="text-[14px] font-bold text-muted-foreground uppercase tracking-wide">Internet Speed</span>
              <span className="text-base font-semibold text-foreground">{workspaceNumber(workspace, "wifiSpeed", " Mbps")}</span>
            </div>

            <div className="glass-panel p-4 rounded-xl border border-border flex flex-col justify-center space-y-1 bg-card/60">
              <VolumeX className="h-5 w-5 text-indigo-500" />
              <span className="text-[14px] font-bold text-muted-foreground uppercase tracking-wide">Noise Level</span>
              <span className="text-base font-semibold text-foreground">{workspace.noiseLevel} Zone</span>
            </div>

            <div className="glass-panel p-4 rounded-xl border border-border flex flex-col justify-center space-y-1 bg-card/60">
              <Train className="h-5 w-5 text-emerald-500" />
              <span className="text-[14px] font-bold text-muted-foreground uppercase tracking-wide">Metro distance</span>
              <span className="text-base font-semibold text-foreground">{workspaceNumber(workspace, "metroDistance", " km")}</span>
            </div>

            <div className="glass-panel p-4 rounded-xl border border-border flex flex-col justify-center space-y-1 bg-card/60">
              <Users className="h-5 w-5 text-primary" />
              <span className="text-[14px] font-bold text-muted-foreground uppercase tracking-wide">Seats Available</span>
              <span className="text-base font-semibold text-foreground">{workspaceNumber(workspace, "availableSeats", " Seats")}</span>
            </div>
          </div>

          {/* Amenities checklist */}
          <Card className="bg-card/50 border-border shadow-sm">
            <CardHeader className="p-6 pb-2">
              <CardTitle className="text-lg font-bold">Workspace Amenities</CardTitle>
            </CardHeader>
            <CardContent className="p-6 pt-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className={`flex items-center space-x-2 text-sm font-semibold ${workspace.parking ? "text-foreground" : "text-muted-foreground line-through"}`}>
                <Car className="h-4 w-4 shrink-0 text-primary" />
                <span>{hasWorkspaceValue(workspace, "parking") ? workspace.parking ? "Parking listed" : "Parking unavailable" : "Parking: not provided"}</span>
              </div>
              <div className={`flex items-center space-x-2 text-sm font-semibold ${workspace.cafeteria ? "text-foreground" : "text-muted-foreground line-through"}`}>
                <Coffee className="h-4 w-4 shrink-0 text-primary" />
                <span>{hasWorkspaceValue(workspace, "cafeteria") ? workspace.cafeteria ? "Cafeteria" : "Cafeteria unavailable" : "Cafeteria: not provided"}</span>
              </div>
              <div className={`flex items-center space-x-2 text-sm font-semibold ${workspace.meetingRooms ? "text-foreground" : "text-muted-foreground line-through"}`}>
                <Video className="h-4 w-4 shrink-0 text-primary" />
                <span>{hasWorkspaceValue(workspace, "meetingRooms") ? workspace.meetingRooms ? "Meeting rooms" : "Meeting rooms unavailable" : "Meeting rooms: not provided"}</span>
              </div>
              <div className="flex items-center space-x-2 text-sm font-semibold text-foreground">
                <Wifi className="h-4 w-4 shrink-0 text-primary" />
                <span>{hasWorkspaceValue(workspace, "wifiSpeed") ? "WiFi" : "WiFi: not provided"}</span>
              </div>
              {workspace.workspaceAmenities?.map(item => item.amenity && <div key={item.amenityId} className="flex items-center gap-2 text-sm"><span>{item.amenity.name}</span></div>)}
              {workspace.publishedAmenities?.filter(name => !["Parking", "Cafeteria", "Meeting rooms"].includes(name)).map(name => <div key={name} className="flex items-center gap-2 text-sm font-medium text-foreground"><span>{name}</span></div>)}
            </CardContent>
          </Card>

          {/* AI Reviews Summary Section */}
          <Card className="border border-primary/20 bg-primary/5 shadow-md relative overflow-hidden">
            {/* Ambient glows */}
            <div className="absolute top-0 right-0 h-24 w-24 bg-yellow-500/10 blur-xl rounded-full" />
            <CardHeader className="p-6 pb-2">
              <CardTitle className="text-lg font-bold flex items-center space-x-1.5 text-primary">
                <Sparkles className="h-5 w-5 text-yellow-500 fill-yellow-500" />
                <span>AI review insights</span>
              </CardTitle>
              <CardDescription className="text-sm font-medium text-slate-500">AI-generated summary of workspace reviews. Check the original reviews below.</CardDescription>
            </CardHeader>
            <CardContent className="p-6 pt-2 space-y-4">
              <details open className="insight-panel">
              <summary className="min-h-11 cursor-pointer text-base font-medium">Review summary and key points</summary>
              {aiSummaryLoading ? (
                <div className="flex items-center space-x-3 py-4 text-sm font-semibold text-primary">
                  <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <span>AI is parsing reviews...</span>
                </div>
              ) : aiSummary ? (
                <div className="space-y-4">
                  {/* Suitability summary */}
                  <div className="bg-card/75 border border-border p-3.5 rounded-lg text-sm leading-relaxed text-foreground shadow-sm">
                    <strong>Overall Summary:</strong> {aiSummary.summary}
                  </div>

                  {/* Pros & Cons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Pros */}
                    <div className="space-y-2">
                      <span className="text-[14px] font-bold text-green-600 dark:text-green-400 uppercase tracking-wide block">Pros</span>
                      <ul className="text-sm space-y-1 bg-green-500/5 p-3 rounded-lg border border-green-500/10">
                        {aiSummary.pros.map((p, idx) => (
                          <li key={idx} className="flex items-center text-foreground font-medium">
                            <span className="h-1.5 w-1.5 bg-green-500 rounded-full mr-2 shrink-0" />
                            {p}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Cons */}
                    <div className="space-y-2">
                      <span className="text-[14px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wide block">Cons</span>
                      <ul className="text-sm space-y-1 bg-red-500/5 p-3 rounded-lg border border-red-500/10">
                        {aiSummary.cons.map((c, idx) => (
                          <li key={idx} className="flex items-center text-foreground font-medium">
                            <span className="h-1.5 w-1.5 bg-red-500 rounded-full mr-2 shrink-0" />
                            {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Unable to generate AI review summary at this moment.</p>
              )}
              </details>
            </CardContent>
          </Card>

          {/* User Reviews list & write review */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-foreground">User Reviews ({workspace.reviews?.length || 0})</h3>
            
            {/* Reviews stream */}
            {workspace.reviews && workspace.reviews.length > 0 ? (
              <div className="space-y-3">
                {workspace.reviews.map(r => (
                  <Card key={r.id} className="bg-card/40 border-border/80 shadow-sm p-4">
                    <div className="flex items-center justify-between border-b border-border/30 pb-2 mb-2">
                      <div className="flex items-center space-x-2">
                        <div className="h-7 w-7 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-sm uppercase">
                          {r.user?.name?.charAt(0) || "U"}
                        </div>
                        <span className="font-bold text-sm text-foreground">{r.user?.name || "Anonymous User"}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-[14px] font-bold text-muted-foreground">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </span>
                        <span className="text-sm font-semibold text-yellow-500">⭐ {r.rating}</span>
                      </div>
                    </div>
                    <p className="text-sm text-foreground leading-relaxed">{r.comment}</p>
                  </Card>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground italic pl-2">No reviews available yet.</p>
            )}

            {/* Write a review */}
            <Card className="bg-card/65 border-border shadow-sm">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-base font-bold">Write a Review</CardTitle>
                <CardDescription className="text-[14px]">Share your experience to help the community</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-2">
                <form onSubmit={handleReviewSubmit} className="space-y-3">
                  <div className="flex items-center space-x-3">
                    <span className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Rating:</span>
                    <div className="flex items-center space-x-1.5">
                      {[1, 2, 3, 4, 5].map(val => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setNewRating(val)}
                          aria-label={`Rate ${val} out of 5`}
                          aria-pressed={newRating === val}
                          className="focus:outline-none cursor-pointer"
                        >
                          <Star className={`h-5 w-5 ${val <= newRating ? "fill-yellow-500 text-yellow-500" : "text-muted-foreground/40"}`} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <textarea
                      aria-label="Your workspace review"
                      value={newComment}
                      onChange={e => setNewComment(e.target.value)}
                      placeholder="Explain how the WiFi, noise level, and washroom hygiene were..."
                      required
                      rows={3}
                      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary disabled:opacity-50"
                      disabled={reviewSubmitting}
                    />
                  </div>

                  <div className="flex justify-end">
                    <Button 
                      type="submit" 
                      size="sm" 
                      className="font-bold cursor-pointer text-sm h-8"
                      disabled={reviewSubmitting || !newComment.trim()}
                    >
                      {reviewSubmitting ? "Submitting..." : "Submit Review"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Pricing Sidebar & Map (4 cols) */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start space-y-6">
          
          {/* Pricing Panel */}
          <Card className="border border-border shadow-md bg-card/65 backdrop-blur-md">
            <CardHeader className="p-6 border-b border-border/40">
              <span className="text-[14px] font-bold text-muted-foreground uppercase tracking-wider block">Pricing options</span>
              <div className="flex items-baseline space-x-1.5 mt-2">
                <span className="text-3xl font-semibold text-foreground">{workspacePrice(workspace)}</span>
                <span className="text-base font-semibold text-muted-foreground">/hr</span>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-border/40 pb-3 text-sm">
                <span className="font-semibold text-muted-foreground">Monthly Hot desk</span>
                <span className="font-semibold text-foreground">{workspacePrice(workspace, "pricePerMonth")}/month</span>
              </div>

              <div className="flex items-center justify-between pb-1 text-sm">
                <span className="font-semibold text-muted-foreground">Washroom Rating</span>
                <span className="font-semibold text-foreground">{workspaceNumber(workspace, "washroomRating", " / 5")}</span>
              </div>

              <Button
                onClick={() => setShowBookingModal(true)}
                className="w-full font-bold shadow-lg mt-4 h-11 cursor-pointer"
              >
                Schedule Visit Booking
              </Button>
            </CardContent>
          </Card>

          <Card><CardHeader><CardTitle className="text-base">Getting here</CardTitle></CardHeader><CardContent><p className="text-base leading-6 text-muted-foreground">{workspace.address}</p><p className="mt-3 flex items-center gap-2 text-base"><Train size={16} />{workspaceNumber(workspace, "metroDistance", " km")} to metro</p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(workspace.address)}`} target="_blank" rel="noreferrer" className="text-link mt-3">Open in Google Maps</a></CardContent></Card>
        </div>
      </div>

      <div className="booking-bar sticky bottom-0 z-30 -mx-5 flex items-center justify-between gap-3 border-t border-border bg-background/95 px-5 py-3 backdrop-blur lg:hidden"><p className="text-base"><strong>{workspacePrice(workspace)}</strong> / hr</p><Button onClick={() => setShowBookingModal(true)}>Schedule a visit</Button></div>
      {/* Booking Dialog */}
      <BookingModal
        open={showBookingModal}
        onOpenChange={setShowBookingModal}
        workspace={workspace}
      />
    </div>
  )
}
