import { AiNotice } from "@/components/AiNotice";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/page";
import { Chat } from "./Chat";

export default async function CompanionPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { userId, ctx } = await requireContext();
  const { q } = await searchParams;
  const messages = await db.chatMessage.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, take: 100 });
  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-2xl font-bold">Your food coach</h1>
        <p className="text-sm text-stone-600">
          Ask what to eat next, where to get it and what it costs, or for a swap. It knows your plan, goal, budget and blood report.
        </p>
      </div>
      <AiNotice compact />
      <Chat
        name={ctx.profile.name}
        initial={messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))}
        prefill={q}
      />
    </div>
  );
}
