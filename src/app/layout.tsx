import type { Metadata } from "next";
import "./globals.css";
import { cookies } from "next/headers";

export const metadata: Metadata = {
  title: "Eventyra | Discover events",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const stored = (await cookies()).get("eventora-theme")?.value;
  const theme = ["light", "dark", "system"].includes(stored ?? "") ? stored : "system";
  return <html lang="en" data-theme={theme}><body>{children}</body></html>;
}
