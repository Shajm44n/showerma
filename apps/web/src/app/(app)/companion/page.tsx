import { allowanceFor, formatMoney } from "@fiteat/core";
import Link from "next/link";
import { AiNotice } from "@/components/AiNotice";
import { nextMealSlot } from "@/lib/context";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/page";
import { premiumVoiceEnabled } from "@/lib/tts";
import { Chat } from "./Chat";

export default async function CompanionPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { userId, ctx } = await requireContext();
  const { q } = await searchParams;
  const messages = await db.chatMessage.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, take: 100 });

  // Openers that fit this moment: the next meal and its own share of today's calories and budget.
  const slot = nextMealSlot(ctx);
  const a = allowanceFor(ctx.allowances, slot);
  const money = a.budget !== null ? ` and ${formatMoney(a.budget, ctx.profile.currency)}` : "";
  const starters = [
    `What should I have for ${slot}? I've got about ${a.calories} kcal${money}.`,
    "Be honest: how's my week going?",
    "Cheap high-protein ideas I'd actually eat?",
    ctx.labs?.constraints.length ? "What does my blood report mean for my plate?" : "Swap something boring in my plan.",
  ];

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-2xl font-bold">Your food consultant</h1>
        <p className="text-sm text-stone-600">Straight answers on what to eat, where to get it and what it costs. Talk or type.</p>
      </div>
      <AiNotice compact />
      <Link href="/ask" className="flex items-center gap-2 rounded-2xl bg-white p-3 text-sm font-semibold shadow-sm ring-1 ring-stone-200" data-testid="coach-ask">
        📷 Looking at a menu? Show me a photo or screenshot and I&apos;ll pick for you ›
      </Link>
      <Chat
        name={ctx.profile.name}
        initial={messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))}
        prefill={q}
        starters={starters}
        lang={ctx.profile.language}
        premiumVoice={premiumVoiceEnabled()}
      />
    </div>
  );
}
