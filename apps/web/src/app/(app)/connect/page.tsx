import { headers } from "next/headers";
import { AiNotice } from "@/components/AiNotice";
import { AskClaude } from "@/components/AskClaude";
import { deliveryPrompt } from "@/lib/claudePrompt";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/page";
import { ConnectorKeys } from "./ConnectorKeys";
import { CopyField } from "./CopyField";
import { CheckIcon, PlugIcon } from "@/components/Icons";

export default async function ConnectPage() {
  const { userId, ctx } = await requireContext();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const mcpUrl = `${proto}://${host}/api/mcp`;
  const keys = await db.connectorKey.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  const signedIn = keys.filter((k) => k.clientId);
  const lastUsed = keys.map((k) => k.lastUsedAt).filter((d): d is Date => Boolean(d)).sort((a, b) => b.getTime() - a.getTime())[0];
  const connected = signedIn.length > 0 || Boolean(lastUsed);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Order with Claude + Zomato</h1>
        <p className="mt-1 text-sm text-stone-600">
          Claude can search Zomato (or Swiggy) for meals that fit your calories, budget and diet, and send the best picks back to
          FitEat. Set it up once. It works on Claude&apos;s free plan.
        </p>
      </div>

      <section className={`card flex items-center gap-3 ${connected ? "border-brand-500" : ""}`}>
        <span className="text-2xl" aria-hidden>
          {connected ? <CheckIcon size={22} className="text-brand-600" /> : <PlugIcon size={22} className="text-stone-500" />}
        </span>
        <div>
          <div className="font-semibold">{connected ? "Claude is connected to FitEat" : "Claude isn't connected yet"}</div>
          <div className="text-sm text-stone-600">
            {lastUsed ? `Last used ${lastUsed.toLocaleString()}` : connected ? "Ready to use" : "Follow the 3 steps below."}
          </div>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">1. Add FitEat to Claude</h2>
        <CopyField label="FitEat link for Claude" value={mcpUrl} />
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            In Claude (app or <a className="underline" href="https://claude.ai" target="_blank" rel="noreferrer">claude.ai</a>) open{" "}
            <b>Customize → Connectors</b>, tap <b>Add</b> → <b>Custom</b> → <b>Web</b>.
          </li>
          <li>
            Name it <b>FitEat</b>, paste the link, tap <b>Continue</b>, and keep the sign-in option Claude suggests.
          </li>
          <li>
            Tap <b>Connect</b>. FitEat opens: log in and tap <b>Allow</b>. Done.
          </li>
        </ol>
        <p className="text-xs text-stone-500">
          If Claude asks how it should identify itself, keep the recommended option; &ldquo;Register automatically&rdquo; also works.
          Menu names follow{" "}
          <a className="underline" href="https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp" target="_blank" rel="noreferrer">
            Claude&apos;s help page
          </a>
          .
        </p>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">2. Add Zomato to Claude</h2>
        <p className="text-sm text-stone-600">Zomato is an official connector in Claude&apos;s directory: tap Connect and sign in with your phone number.</p>
        <a className="btn w-full sm:w-auto" href="https://claude.com/marketplace/connectors/zomato" target="_blank" rel="noreferrer">
          Open Zomato connector
        </a>
        <details className="text-sm text-stone-600">
          <summary className="cursor-pointer font-medium text-stone-800">Prefer Swiggy?</summary>
          <p className="mt-2">
            Swiggy is added as a custom connector with <code className="rounded bg-stone-100 px-1">https://mcp.swiggy.com/food</code>{" "}
            (same steps as FitEat). Claude&apos;s free plan allows only one custom connector, which FitEat uses, so Swiggy needs a paid
            Claude plan.
          </p>
        </details>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">3. Ask Claude</h2>
        <p className="text-sm text-stone-600">
          This writes the request for you, with your calories, budget and diet. The picks appear in FitEat under{" "}
          <b>Order food → From Claude</b>.
        </p>
        <AskClaude prompt={deliveryPrompt(ctx, slotNow())} label="Ask Claude for a meal on Zomato" />
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Connected assistants</h2>
        <ConnectorKeys
          mcpUrl={mcpUrl}
          keys={keys.map((k) => ({
            id: k.id,
            label: k.label,
            hint: k.hint,
            signedIn: Boolean(k.clientId),
            createdAt: k.createdAt.toISOString(),
            lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
          }))}
        />
      </section>

      <AiNotice />
      <p className="text-xs text-stone-500">
        FitEat never sees your Claude or Zomato login, and Claude only orders if you ask it to. ChatGPT: custom connectors need a
        paid plan; the same FitEat link works there.
      </p>
    </div>
  );
}

function slotNow() {
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 19 ? "snack" : "dinner";
}
