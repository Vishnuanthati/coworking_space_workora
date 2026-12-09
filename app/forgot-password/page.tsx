"use client"

import React, { useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { Mail, ArrowLeft, Loader2, AlertCircle, CheckCircle2 } from "lucide-react"
import { Button } from "../../components/ui/button"
import { authService } from "../../lib/supabase"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim()) {
      setError("Please enter your registered email address.")
      return
    }
    setLoading(true)
    const { error: resetErr } = await authService.sendPasswordReset(email)
    setLoading(false)
    if (resetErr) {
      setError(resetErr)
      return
    }
    setSent(true)
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 sm:p-10 shadow-xl shadow-slate-200/60"
      >
        <Link href="/login" className="inline-flex items-center text-sm font-semibold text-slate-500 hover:text-[#3659D9] mb-6">
          <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
          Back to Sign In
        </Link>

        {sent ? (
          <div className="text-center space-y-4 py-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900">Reset link sent</h1>
            <p className="text-base text-slate-600">
              If an account exists for <span className="font-semibold text-slate-900">{email}</span>, you will receive a password recovery link shortly.
            </p>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-semibold text-slate-900">Forgot your password?</h1>
            <p className="text-base text-slate-500 mt-1 mb-6">
              Enter your email address and we&apos;ll send you a secure link to reset your password.
            </p>

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-2.5 text-base text-slate-900 focus:border-[#3659D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3659D9]/20 transition"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#3659D9] hover:bg-[#2945AD] text-white font-semibold cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                {loading ? "Sending link..." : "Send Reset Link"}
              </Button>
            </form>
          </>
        )}
      </motion.div>
    </div>
  )
}
