import Link from "next/link";

export const metadata = { referrer: "no-referrer" } as const;

export default function IdentityLayout({ children }: { children: React.ReactNode }) {
  return <div className="identity-frame mx-auto max-w-4xl px-4 py-6 sm:px-5 sm:py-10">
    <a href="#main-content" tabIndex={0} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-card focus:p-3">Skip to content</a>
    <Link className="text-xl font-bold tracking-tight text-primary" href="/">Eventyra</Link>
    <main id="main-content" tabIndex={-1} className="identity-content mt-6 space-y-5 rounded-2xl border border-border bg-card p-6 sm:p-10 [&_a]:underline [&_a]:underline-offset-4">
      {children}
    </main>
  </div>;
}
