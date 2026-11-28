import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { Nav } from "@/components/Nav";
import { getAI } from "@/lib/ai";

export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const ai = getAI().name;
  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4">
      <header className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/dashboard" className="text-xl font-bold text-brand-700">
          FitEat
        </Link>
        <Nav />
      </header>
      {ai === "mock" && (
        <div className="mb-4 rounded-xl bg-amber-50 px-4 py-2 text-xs text-amber-800">
          Demo mode: AI features return sample data. Set <code>OPENROUTER_API_KEY</code> to use free OpenRouter models.
        </div>
      )}
      <main className="flex-1 pb-10">{children}</main>
      <footer className="border-t border-stone-200 py-4">
        <Disclaimer />
      </footer>
    </div>
  );
}
