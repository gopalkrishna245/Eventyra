import { SiteFooter, SiteHeader } from "@/components/catalog/site-chrome";

export default function CatalogLayout({ children }: { children: React.ReactNode }) {
  return <>
    <SiteHeader />
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl space-y-7 px-5 py-8 sm:py-12">{children}</main>
    <SiteFooter />
  </>;
}
