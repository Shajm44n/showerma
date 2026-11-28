import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { currentUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { OAuthError, validateAuthorize } from "@/lib/oauth";

export const dynamic = "force-dynamic";

/** "Allow <assistant> to connect to FitEat?" consent screen. */
export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const qs = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  const userId = await currentUserId();
  if (!userId) redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${qs}`)}`);

  let client;
  try {
    client = (await validateAuthorize(params)).client;
  } catch (err) {
    return (
      <AuthShell title="Can't connect" subtitle={err instanceof OAuthError ? err.message : "Something went wrong."}>
        <p className="text-sm text-stone-600">Go back to your AI assistant and try adding FitEat again.</p>
      </AuthShell>
    );
  }
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
  const name = /claude/i.test(client.name + client.id) ? "Claude" : /openai|chatgpt/i.test(client.name + client.id) ? "ChatGPT" : client.name;

  return (
    <AuthShell title={`Connect ${name} to FitEat?`} subtitle={`Signed in as ${user?.email ?? "you"}`}>
      <div className="space-y-4">
        <div>
          <p className="text-sm font-medium">{name} will be able to:</p>
          <ul className="mt-2 space-y-1.5 text-sm text-stone-700">
            <li>✅ See today&apos;s calories, macros and food budget left</li>
            <li>✅ See your diet, allergies, region, goal and blood-report food guidance</li>
            <li>✅ See your meal plan</li>
            <li>✅ Send food suggestions (e.g. from Zomato) to FitEat</li>
            <li>✅ Log meals you tell it you ate</li>
          </ul>
          <p className="mt-2 text-xs text-stone-500">
            It can&apos;t see your password, change your profile or delete anything. You can disconnect any time on FitEat&apos;s
            Connect AI page.
          </p>
        </div>
        <form method="post" action="/api/oauth/authorize" className="grid grid-cols-2 gap-2">
          {Object.entries(params).map(([k, v]) =>
            typeof v === "string" ? <input key={k} type="hidden" name={k} value={v} /> : null,
          )}
          <button name="decision" value="deny" className="btn-secondary">
            Cancel
          </button>
          <button name="decision" value="allow" className="btn">
            Allow
          </button>
        </form>
      </div>
    </AuthShell>
  );
}
