import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

export default function Footer() {
  return <footer className="mt-20 border-t border-border bg-[#F1F5F9]">
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10">
      <div className="grid gap-10 md:grid-cols-2 xl:grid-cols-[1fr_1.2fr_1fr]">
        <div><Link href="/" className="text-xl font-semibold tracking-tight">Coworking <span className="font-normal">IQ</span></Link><p className="mt-4 max-w-xs text-sm leading-7 text-muted-foreground">Thoughtful spaces. Clearer choices.<br />A better place for your working day.</p></div>
        <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-x-12 gap-y-1 text-sm">
          <Link className="text-link" href="/dashboard">Discover spaces <ArrowUpRight size={14} /></Link><Link className="text-link" href="/compare">Compare spaces</Link><Link className="text-link" href="/favorites">Your favorites</Link><Link className="text-link" href="/profile">Your preferences</Link><Link className="text-link" href="/bookings">My requests</Link>
        </nav>
        <div className="text-sm leading-7 text-muted-foreground"><p className="eyebrow mb-2">FIND YOUR WORKDAY</p><p>Hyderabad · Bengaluru · Mumbai</p><p>Delhi/NCR · Visakhapatnam</p></div>
      </div>
      <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-border pt-5 text-[14px] text-muted-foreground"><p>© {new Date().getFullYear()} Coworking IQ</p><p>Make room for what’s next.</p></div>
    </div>
  </footer>
}
