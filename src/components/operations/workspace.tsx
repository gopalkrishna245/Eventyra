"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ChartNoAxesCombined, ClipboardList, Heart, House, Settings, Ticket, Users, Bell, ShieldCheck, Tags, ReceiptText, MessageSquare, Star } from "lucide-react";
import { useEffect } from "react";

type Role = "CUSTOMER" | "ORGANIZER" | "ADMIN";
const links = {
  account: [
    ["/account", "Overview", House], ["/account/bookings", "My bookings", CalendarDays], ["/account/tickets", "My tickets", Ticket],
    ["/account/wishlist", "Wishlist", Heart], ["/account/reviews", "My reviews", Star], ["/account/notifications", "Notifications", Bell],
    ["/account/profile", "Profile", Settings],
  ],
  organizer: [
    ["/organizer", "Overview", House], ["/organizer/events", "My events", CalendarDays], ["/organizer/bookings", "Bookings", ClipboardList],
    ["/organizer/analytics", "Analytics", ChartNoAxesCombined], ["/organizer/settings", "Settings", Settings],
  ],
  admin: [
    ["/admin", "Overview", House], ["/admin/users", "Users", Users], ["/admin/organizers", "Organizers", ShieldCheck],
    ["/admin/event-approvals", "Event approvals", CalendarDays], ["/admin/events", "Events", CalendarDays], ["/admin/categories", "Categories", Tags],
    ["/admin/bookings", "Bookings", ClipboardList], ["/admin/payments", "Payments", ReceiptText], ["/admin/reports", "Reports", MessageSquare],
    ["/admin/reviews", "Reviews", Star], ["/admin/analytics", "Analytics", ChartNoAxesCombined], ["/admin/audit", "Audit history", ShieldCheck],
    ["/admin/settings", "Settings", Settings],
  ],
} as const;

export function Workspace({ area, user, children }: { area: keyof typeof links; user: { name: string; role: Role; verified: boolean; theme: string }; children: React.ReactNode }) {
  const path = usePathname();
  useEffect(() => {
    document.documentElement.dataset.theme = user.theme.toLowerCase();
  }, [user.theme]);
  const items = !user.verified ? links.account.slice(0, 1) : links[area];
  return <div data-workspace className="grid min-w-0 gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6">
    <aside className="min-w-0 self-start rounded-xl border border-border bg-card p-4 lg:sticky lg:top-5">
      <div className="mb-4 flex items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-muted text-sm font-bold text-primary" aria-hidden>{user.name.slice(0, 2).toUpperCase()}</div>
        <div className="min-w-0"><p className="truncate font-semibold">{user.name}</p><p className="text-xs capitalize text-muted-foreground">{area} workspace</p></div>
      </div>
      <nav aria-label={area + " navigation"} className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
        {items.map(([href, label, Icon]) => {
          const active = href === "/" + area ? path === href : path === href || path.startsWith(href + "/");
          return <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium no-underline! ${active ? "bg-surface-muted font-semibold text-primary" : "hover:bg-background"}`}>
            <Icon aria-hidden className="size-4 shrink-0" />{label}
          </Link>;
        })}
        {area === "account" && user.role === "CUSTOMER" && user.verified && <Link href="/account/organizer-application" className="shrink-0 px-3 py-2.5 text-sm">Organizer application</Link>}
      </nav>
      {user.verified && <div className="mt-3 flex flex-wrap gap-3 border-t border-border pt-3 text-xs font-medium">
        {area !== "account" && <Link href="/account">Personal account</Link>}
        {area !== "organizer" && user.role === "ORGANIZER" && <Link href="/organizer">Organizer workspace</Link>}
        {area !== "admin" && user.role === "ADMIN" && <Link href="/admin">Administration</Link>}
        <Link href="/explore">Explore events</Link>
      </div>}
    </aside>
    <div className="min-w-0 space-y-5 rounded-xl border border-border bg-card p-4 sm:p-7">{children}</div>
  </div>;
}
