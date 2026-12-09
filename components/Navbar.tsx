"use client"

import React, { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import {
  LayoutDashboard,
  Heart,
  User,
  LogOut,
  ShieldAlert,
  ArrowLeftRight,
  Menu,
  CalendarDays,
  X,
} from "lucide-react"
import { Button } from "./ui/button"
import { authService, mapSupabaseUser, SessionUser, supabase } from "../lib/supabase"

const NAV_ITEMS = [
  { href: "/dashboard", label: "Discover", icon: LayoutDashboard },
  { href: "/compare", label: "Compare", icon: ArrowLeftRight },
  { href: "/favorites", label: "Favorites", icon: Heart },
  { href: "/bookings", label: "My requests", icon: CalendarDays },
  { href: "/profile", label: "Preferences", icon: User },
]

export default function Navbar() {
  const pathname = usePathname()
  const router = useRouter()
  const [user, setUser] = useState<SessionUser | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const menuPanel = useRef<HTMLDivElement>(null)

  useEffect(() => { setMobileOpen(false) }, [pathname])
  useEffect(() => {
    if (!mobileOpen) return
    menuPanel.current?.querySelector<HTMLElement>("a,button")?.focus()
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setMobileOpen(false); menuButton.current?.focus() }
    }
    const handleOutside = (event: PointerEvent) => {
      if (!menuPanel.current?.contains(event.target as Node) && !menuButton.current?.contains(event.target as Node)) setMobileOpen(false)
    }
    const handleResize = () => { if (window.innerWidth >= 1280) setMobileOpen(false) }
    document.addEventListener("keydown", handleKey)
    document.addEventListener("pointerdown", handleOutside)
    window.addEventListener("resize", handleResize)
    return () => { document.removeEventListener("keydown", handleKey); document.removeEventListener("pointerdown", handleOutside); window.removeEventListener("resize", handleResize) }
  }, [mobileOpen])

  useEffect(() => {
    let mounted = true
    authService.getSessionUser().then((u) => {
      if (mounted) setUser(u)
    })

    if (supabase) {
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!mounted) return
        if (session?.user) {
          setUser(mapSupabaseUser(session.user))
        } else {
          setUser(null)
        }
      })
      return () => {
        mounted = false
        listener.subscription.unsubscribe()
      }
    }
    return () => {
      mounted = false
    }
  }, [])

  const handleLogout = async () => {
    await authService.signOut()
    setUser(null)
    setMobileOpen(false)
    router.push("/login")
    router.refresh()
  }

  const isAuthPage =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password"
  if (isAuthPage) return null

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
        {/* Brand */}
        <Link href="/" className="flex items-center space-x-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-t-xl bg-primary text-white font-medium text-base tracking-tight transition-transform group-hover:scale-105">
            iq
          </div>
          <span className="font-semibold text-lg tracking-tight text-slate-900">
            Coworking <span className="text-primary font-normal">IQ</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden xl:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-11 items-center space-x-1.5 px-3 py-2 text-sm font-medium transition-colors ${
                  active ? "text-primary" : "text-muted-foreground hover:text-primary"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute bottom-0 inset-x-3 h-px bg-primary"
                  />
                )}
                <Icon className="relative z-10 hidden lg:block h-3.5 w-3.5" />
                <span className="relative z-10">{item.label}</span>
              </Link>
            )
          })}

          {user?.role === "admin" && (
            <Link
              href="/admin"
              className={`relative flex items-center space-x-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                pathname === "/admin" ? "bg-red-600 text-white" : "text-red-600 hover:bg-red-50"
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Admin</span>
            </Link>
          )}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center space-x-3">
          {user ? (
            <div className="hidden xl:flex items-center space-x-3">
              <div className="text-right">
                <p className="text-sm font-bold text-slate-900 truncate max-w-[140px]">{user.name}</p>
                <p className="text-[14px] font-medium text-slate-500 truncate max-w-[140px]">{user.email}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="h-9 rounded-xl border-slate-200 text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 mr-1.5" />
                Sign Out
              </Button>
            </div>
          ) : (
            <div className="hidden xl:flex items-center space-x-2">
              <Link href="/login">
                <Button variant="ghost" size="sm" className="h-9 rounded-xl text-slate-700 font-semibold cursor-pointer">
                  Sign In
                </Button>
              </Link>
              <Link href="/signup">
                <Button size="sm" className="h-9 rounded-xl bg-[#3659D9] hover:bg-[#2945AD] text-white font-semibold shadow-sm cursor-pointer">
                  Get Started
                </Button>
              </Link>
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            ref={menuButton}
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            className="xl:hidden flex h-11 w-11 items-center justify-center rounded-xl border border-border text-primary hover:bg-secondary"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            id="mobile-navigation"
            ref={menuPanel}
            role="navigation"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="xl:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 overflow-hidden"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = pathname === item.href
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center space-x-2.5 rounded-xl px-3.5 py-2.5 text-base font-semibold ${
                    active ? "bg-[#3659D9] text-white" : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
            <div className="pt-2 border-t border-slate-100">
              {user ? (
                <Button
                  variant="outline"
                  onClick={handleLogout}
                  className="w-full justify-start rounded-xl text-red-600 border-red-200 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign Out ({user.name})
                </Button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" className="w-full rounded-xl">Sign In</Button>
                  </Link>
                  <Link href="/signup" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full rounded-xl bg-[#3659D9] text-white">Get Started</Button>
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
