"use client"

import React, { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { PhotoFrame } from "../../components/motion/PhotoFrame"
import { motion } from "framer-motion"
import { Mail, Lock, ArrowRight, Loader2, AlertCircle, CheckCircle2, Sparkles } from "lucide-react"
import { Button } from "../../components/ui/button"
import { safeNextPath } from "../../lib/access-policy"
import { authService } from "../../lib/supabase"

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = safeNextPath(searchParams.get("next"))
  const callbackError = searchParams.get("error")

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [emailEditable, setEmailEditable] = useState(false)
  const [passwordEditable, setPasswordEditable] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState<string | null>(
    callbackError === "auth_callback_failed"
      ? "Authentication link expired or invalid. Please sign in again."
      : null
  )
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    authService.getSessionUser().then((user) => {
      if (user) router.replace(nextPath)
    })
  }, [router, nextPath])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.")
      return
    }

    setLoading(true)
    const { user, error: authErr } = await authService.signIn(email, password)
    setLoading(false)

    if (authErr || !user) {
      setError(authErr || "Invalid email or password.")
      return
    }

    setSuccess("Signed in successfully! Redirecting...")
    router.push(nextPath)
    router.refresh()
  }

  const handleGoogleLogin = async () => {
    setError(null)
    setGoogleLoading(true)
    const { error: oauthErr } = await authService.signInWithGoogle(nextPath)
    if (oauthErr) {
      setGoogleLoading(false)
      setError(oauthErr)
    }
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden border border-slate-200/80 bg-white shadow-2xl shadow-slate-200/60">
        {/* Left Visual Panel */}
        <div className="relative hidden lg:flex flex-col justify-between p-10 auth-photo-panel text-white">
          <div className="absolute inset-0">
            <PhotoFrame src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80" alt="Modern coworking workspace" className="h-full w-full" sizes="(max-width: 1024px) 0px, 45vw" />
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
              <span>Thoughtful spaces & smart matching</span>
            </div>
            <h2 className="text-3xl font-semibold leading-tight">
              Welcome back to your smart workspace hub.
            </h2>
            <p className="text-base text-white/80 leading-relaxed">
              Sign in to access your saved favorites, personalized budget & amenity preferences, and instant visit bookings.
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
          <div className="mb-8">
            <h1 className="text-2xl font-semibold text-slate-900">Sign in to your account</h1>
            <p className="text-base text-slate-500 mt-1">
              Don&apos;t have an account?{" "}
              <Link href={`/signup?next=${encodeURIComponent(nextPath)}`} className="font-semibold text-[#3659D9] hover:underline">
                Create one free
              </Link>
            </p>
          </div>

          {error && (
                <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
                <div role="status" className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-slate-700 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="login-email"
                  autoComplete="off"
                  readOnly={!emailEditable}
                  onFocus={() => setEmailEditable(true)}
                  autoCapitalize="none"
                  spellCheck={false}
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
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700">Password</label>
                <Link href="/forgot-password" className="text-sm font-semibold text-[#3659D9] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="login-password"
                  autoComplete="new-password"
                  readOnly={!passwordEditable}
                  onFocus={() => setPasswordEditable(true)}
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[14px] font-semibold uppercase tracking-wider text-slate-400">Or continue with</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={googleLoading}
            onClick={handleGoogleLogin}
            className="w-full h-12 rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            Continue with Google
          </Button>
        </motion.div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[80vh] flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-[#3659D9]" /></div>}>
      <LoginForm />
    </Suspense>
  )
}
