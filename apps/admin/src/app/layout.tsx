import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { currentAdmin } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "FitEat Admin",
  robots: { index: false, follow: false },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "FitEat Admin", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1d2939" };
export const dynamic = "force-dynamic";

const NAV = [
  ["/", "Overview"],
  ["/features", "Features"],
  ["/retention", "Funnel & retention"],
  ["/text", "What people type"],
  ["/users", "Users"],
  ["/audit", "Audit log"],
] as const;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  return (
    <html lang="en">
      <body>
        <div className="mx-auto max-w-6xl px-4 py-4">
          <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="text-lg font-bold">
              FitEat <span className="muted font-medium">Admin</span>
            </Link>
            {admin && (
              <form action="/logout" method="post" className="flex items-center gap-3 text-sm">
                <span className="muted hidden sm:inline">{admin}</span>
                <button className="link">Sign out</button>
              </form>
            )}
          </header>
          {admin && (
            <nav className="mb-5 flex gap-1 overflow-x-auto text-sm" aria-label="Sections">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="card shrink-0 !rounded-full !px-3 !py-1.5">
                  {label}
                </Link>
              ))}
            </nav>
          )}
          <main>{children}</main>
          <footer className="muted mt-8 text-xs">
            People appear as random IDs. Emails and phone numbers are removed from text. Every view of user text is recorded in the audit log.
          </footer>
        </div>
      </body>
    </html>
  );
}
