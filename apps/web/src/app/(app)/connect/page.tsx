import { headers } from "next/headers";
import { AiNotice } from "@/components/AiNotice";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/page";
import { ConnectorKeys } from "./ConnectorKeys";

export default async function ConnectPage() {
  const { userId } = await requireContext();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const mcpUrl = `${proto}://${host}/api/mcp`;
  const keys = await db.connectorKey.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Connect your AI assistant</h1>
        <p className="mt-1 text-sm text-stone-600">
          Add FitEat to your own Claude account. Claude can then read your calories, budget, diet and blood-report food
          limits from FitEat, search Zomato (or Swiggy) for you, and send its best picks and meals back into FitEat.
        </p>
      </div>

      <section className="card space-y-3">
        <h2 className="font-semibold">1. Create a connector key</h2>
        <ConnectorKeys
          mcpUrl={mcpUrl}
          keys={keys.map((k) => ({
            id: k.id,
            label: k.label,
            hint: k.hint,
            createdAt: k.createdAt.toISOString(),
            lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
          }))}
        />
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">2. Add FitEat to Claude (free plan works)</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>
            Open <b>claude.ai</b> (or the Claude app) → <b>Settings → Connectors → Add custom connector</b>.
          </li>
          <li>
            Name: <b>FitEat</b>. URL: <code className="break-all rounded bg-stone-100 px-1">{mcpUrl}</code>
          </li>
          <li>
            Authentication: <b>No sign in</b>. Under <b>Request headers</b> add <code className="rounded bg-stone-100 px-1">Authorization</code> with
            the value <code className="rounded bg-stone-100 px-1">Bearer &lt;your key&gt;</code>.
          </li>
          <li>Save, then turn on FitEat in a chat (the tools menu).</li>
        </ol>
        <p className="text-xs text-stone-500">
          Claude&apos;s free plan allows one custom connector. Steps follow{" "}
          <a className="underline" href="https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp" target="_blank" rel="noreferrer">
            Claude&apos;s help page
          </a>
          ; menu names may change.
        </p>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">3. Add Zomato and/or Swiggy to Claude</h2>
        <p className="text-sm text-stone-600">
          Both have official MCP servers that already allow Claude to sign in (
          <a className="underline" href="https://github.com/Zomato/mcp-server-manifest" target="_blank" rel="noreferrer">Zomato</a>,{" "}
          <a className="underline" href="https://github.com/Swiggy/swiggy-mcp-server-manifest" target="_blank" rel="noreferrer">Swiggy</a>
          ). On Claude&apos;s free plan your one custom connector is FitEat, so add them in <b>Claude Desktop</b> (Settings →
          Developer → Edit Config). This needs Node.js installed on that computer:
        </p>
        <pre className="overflow-x-auto rounded-xl bg-stone-900 p-3 text-xs text-stone-100">{`{
  "mcpServers": {
    "zomato-mcp": {
      "command": "npx",
      "args": ["mcp-remote", "https://mcp-server.zomato.com/mcp"]
    },
    "swiggy-food": {
      "command": "npx",
      "args": ["mcp-remote", "https://mcp.swiggy.com/food"]
    }
  }
}`}</pre>
        <p className="text-xs text-stone-500">
          On a paid Claude plan you can add them as custom connectors instead (works on phone too): Zomato{" "}
          <code>https://mcp-server.zomato.com/mcp</code>, Swiggy <code>https://mcp.swiggy.com/food</code>. You sign in with your
          phone number and OTP; FitEat never sees those logins.
        </p>
      </section>

      <section className="card space-y-2">
        <h2 className="font-semibold">4. Ask Claude</h2>
        <p className="rounded-xl bg-stone-50 p-3 text-sm italic">
          “Using FitEat, check what I have left today, find me a healthy dinner on Zomato (or Swiggy) within my budget, and
          send the best 3 to FitEat.”
        </p>
        <p className="text-sm text-stone-600">
          The picks appear under <b>Order → From your AI assistant</b>, checked against your budget, calories and allergies.
          Tell Claude when you&apos;ve eaten something and it can log it in FitEat.
        </p>
      </section>

      <AiNotice />
      <p className="text-xs text-stone-500">
        ChatGPT: custom connectors need a paid plan with developer mode; the same URL and key work there. FitEat never sees
        your Claude, ChatGPT or Zomato login. Zomato orders are placed only by you, in Zomato or by explicitly asking Claude.
      </p>
    </div>
  );
}
