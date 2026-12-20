import Link from "next/link";
import { Plus, Ticket, UserRound } from "lucide-react";

export function SiteHeader() {
  return <>
    <a href="#main-content" tabIndex={0} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-card focus:p-3">Skip to content</a>
    <header className="border-b border-border bg-card">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 sm:gap-x-8 sm:py-5">
        <Link href="/" className="mr-auto inline-flex min-h-11 items-center gap-2 text-xl font-bold tracking-tight">
          <Ticket aria-hidden className="size-6 text-primary" strokeWidth={1.8} />Eventyra
        </Link>
        <Link href="/explore" className="inline-flex min-h-11 items-center text-sm font-medium hover:text-primary">Explore</Link>
        <Link href="/host" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
          <Plus aria-hidden className="size-4" />Host an event
        </Link>
        <Link href="/about" className="inline-flex min-h-11 items-center text-sm font-medium hover:text-primary">About</Link>
        <Link href="/contact" className="inline-flex min-h-11 items-center text-sm font-medium hover:text-primary">Contact</Link>
        <Link href="/account" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:border-primary">
          <UserRound aria-hidden className="size-4" />Account
        </Link>
      </nav>
    </header>
  </>;
}

export function SiteFooter() {
  return <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-6 text-sm text-muted-foreground">
    <span>Eventyra</span>
    <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
      <Link href="/terms" className="hover:text-primary">Terms</Link>
      <Link href="/privacy" className="hover:text-primary">Privacy</Link>
      <Link href="/contact" className="hover:text-primary">Support</Link>
    </nav>
  </footer>;
}
