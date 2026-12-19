import Link from "next/link";

export default function CatalogLayout({ children }: { children: React.ReactNode }) {
  return <>
    <a href="#main-content" tabIndex={0} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-card focus:p-3">Skip to content</a>
    <header className="border-b border-border bg-card">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-5 px-5 py-4 sm:gap-8">
        <Link href="/" className="mr-auto text-xl font-bold text-primary">Eventyra</Link>
        <Link href="/explore">Explore</Link><Link href="/about">About</Link>
        <Link href="/contact">Contact</Link><Link href="/account">Account</Link>
      </nav>
    </header>
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl space-y-7 px-5 py-8 sm:py-12">{children}</main>
    <footer className="mx-auto flex max-w-6xl flex-wrap gap-4 border-t border-border px-5 py-5 text-sm text-muted-foreground">
      <Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/contact">Support</Link>
    </footer>
  </>;
}
