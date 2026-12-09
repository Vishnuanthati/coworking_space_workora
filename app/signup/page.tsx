"use client"

import React, { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { PhotoFrame } from "../../components/motion/PhotoFrame"
import { motion } from "framer-motion"
import { Mail, Lock, User as UserIcon, ArrowRight, Loader2, AlertCircle, CheckCircle2, Sparkles } from "lucide-react"
import { Button } from "../../components/ui/button"
import { safeNextPath } from "../../lib/access-policy"
import { authService } from "../../lib/supabase"

function SignupForm() {
  const params = useSearchParams()
  const nextPath = safeNextPath(params.get("next"))
  const router = useRouter()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [verificationSent, setVerificationSent] = useState(false)

  useEffect(() => {
    authService.getSessionUser().then((user) => {
      if (user) router.replace(nextPath)
    })
  }, [router, nextPath])

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (name.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).")
      return
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.")
      return
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    setLoading(true)
    const { needsVerification, error: authErr } = await authService.signUp(email, password, name, nextPath)
    setLoading(false)

    if (authErr) {
      setError(authErr)
      return
    }

    if (needsVerification) {
      setVerificationSent(true)
      return
    }

    router.push(nextPath)
    router.refresh()
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden border border-slate-200/80 bg-white shadow-2xl shadow-slate-200/60">
        {/* Left Visual Panel */}
        <div className="relative hidden lg:flex flex-col justify-between p-10 auth-photo-panel text-white">
          <div className="absolute inset-0">
            <PhotoFrame src="https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80" alt="Collaborative coworking lounge" className="h-full w-full" sizes="(max-width: 1024px) 0px, 45vw" />
          </div>
          <div className="relative z-10">
            <Link href="/" className="inline-flex items-center space-x-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#3659D9] font-semibold text-lg shadow-md">
                CO
              </div>
              <span className="font-semibold text-xl tracking-tight">Coworking IQ</span>
            </Link>
          </div>
          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center space-x-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Personalized Workspace Intelligence</span>
            </div>
            <h2 className="text-3xl font-semibold leading-tight">
              Create your account in seconds.
            </h2>
            <p className="text-base text-white/80 leading-relaxed">
              Save favorite workspaces, set your daily budget and WiFi requirements, and book visits with workspace venues.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <motion.div
          initial={false}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
          className="p-8 sm:p-12 flex flex-col justify-center"
        >
          {verificationSent ? (
            <div className="text-center space-y-4 py-6">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h2 className="text-2xl font-semibold text-slate-900">Check your email</h2>
              <p className="text-base text-slate-600 max-w-sm mx-auto">
                We sent a verification link to <span className="font-semibold text-slate-900">{email}</span>.
                Click the link in your inbox to activate your account and sign in.
              </p>
              <Link href={`/login?next=${encodeURIComponent(nextPath)}`}>
                <Button className="mt-2 rounded-xl bg-primary hover:bg-[#2945AD] text-white cursor-pointer">
                  Back to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-7">
                <h1 className="text-2xl font-semibold text-slate-900">Create your free account</h1>
                <p className="text-base text-slate-500 mt-1">
                  Already have an account?{" "}
                  <Link href="/login" className="font-semibold text-[#3659D9] hover:underline">
                    Sign in
                  </Link>
                </p>
              </div>

              {error && (
                <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5" htmlFor="signup-name">Full Name</label>
                  <div className="relative">
                    <UserIcon className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="signup-name"
                      autoComplete="name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Sharma"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-3.5 text-base text-slate-900 focus:border-[#3659D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3659D9]/20 transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-email" className="block text-sm font-semibold text-slate-700 mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="signup-email"
                  autoComplete="email"
                  type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-3.5 text-base text-slate-900 focus:border-[#3659D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3659D9]/20 transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-password" className="block text-sm font-semibold text-slate-700 mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="signup-password"
                  autoComplete="new-password"
                  type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-3.5 text-base text-slate-900 focus:border-[#3659D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3659D9]/20 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5" htmlFor="signup-confirm-password">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="signup-confirm-password"
                      autoComplete="new-password"
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-3.5 text-base text-slate-900 focus:border-[#3659D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3659D9]/20 transition"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl bg-primary hover:bg-[#2945AD] text-white font-semibold shadow-md cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <ArrowRight className="h-4 w-4 mr-2" />
                  )}
                  {loading ? "Creating account..." : "Create Account"}
                </Button>
              </form>
            </>
          )}
        </motion.div>
      </div>
    </div>
  )
}

export default function SignupPage() { return <Suspense fallback={<p role="status">Loading sign up…</p>}><SignupForm /></Suspense> }
