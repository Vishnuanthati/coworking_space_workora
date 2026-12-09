"use client"

import React from "react"
import { motion, MotionConfig, useReducedMotion } from "framer-motion"
import { motionTokens } from "./tokens"

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user" transition={{ duration: motionTokens.interface, ease: motionTokens.ease }}>{children}</MotionConfig>
}

export function PageTransition({
  children,
  className = "",
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function ScrollReveal({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      initial={{ y: reduced ? 0 : 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: reduced ? 0 : motionTokens.entrance, delay: reduced ? 0 : delay, ease: motionTokens.ease }}
      className={`reveal-section ${className}`}
    >
      {children}
    </motion.div>
  )
}

export function StaggerContainer({
  children,
  className = "",
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: motionTokens.stagger } },
      }}
      className={`stagger-group ${className}`}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({
  children,
  className = "",
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 1, y: 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
        },
      }}
      className={`reveal-section ${className}`}
    >
      {children}
    </motion.div>
  )
}

export function TextReveal({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={`text-entrance ${className}`}
      style={{ animationDelay: `${delay}s` }}
    >
      {children}
    </motion.div>
  )
}

export function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm animate-pulse space-y-3">
      <div className="h-44 w-full rounded-xl bg-slate-200/70" />
      <div className="h-4 w-2/3 rounded bg-slate-200/80" />
      <div className="h-3 w-1/2 rounded bg-slate-100" />
      <div className="grid grid-cols-3 gap-2 pt-2">
        <div className="h-8 rounded-lg bg-slate-100" />
        <div className="h-8 rounded-lg bg-slate-100" />
        <div className="h-8 rounded-lg bg-slate-100" />
      </div>
    </div>
  )
}
