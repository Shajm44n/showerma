"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";

export function InviteForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [relation, setRelation] = useState("Family");
  const [joinUrl, setJoinUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          const r = await send<{ joinUrl: string }>("/api/family", { email, relation });
          setJoinUrl(r.joinUrl);
          setEmail("");
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-2 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
        <label>
          <span className="label">Their email</span>
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          <span className="label">They are my</span>
          <select className="input" value={relation} onChange={(e) => setRelation(e.target.value)}>
            {["Family", "Son", "Daughter", "Spouse", "Parent", "Sibling", "Friend"].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <button className="btn" disabled={busy}>
          Invite
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {joinUrl && (
        <div className="rounded-xl bg-brand-50 p-3 text-sm">
          Invite sent. You can also share this link on WhatsApp:
          <div className="mt-1 flex gap-2">
            <input className="input text-xs" readOnly value={joinUrl} onFocus={(e) => e.currentTarget.select()} data-testid="join-url" />
            <a className="btn-secondary shrink-0" href={`https://wa.me/?text=${encodeURIComponent(`Follow my FitEat progress: ${joinUrl}`)}`} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          </div>
        </div>
      )}
    </form>
  );
}

export function RemoveLink({ id, label = "Remove" }: { id: string; label?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-sm text-red-700 underline"
      onClick={async () => {
        await fetch(`/api/family?id=${id}`, { method: "DELETE" });
        router.refresh();
      }}
    >
      {label}
    </button>
  );
}

const QUICK = ["Proud of you! 💪", "Great job logging today 👏", "Keep going, one meal at a time 🌱", "Drink some water 💧"];

export function CheerForm({ toUserId }: { toUserId: string }) {
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function cheer(text: string) {
    setError(null);
    try {
      await send("/api/family/cheer", { toUserId, message: text });
      setSent(true);
      setMessage("");
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <button key={q} type="button" className="chip bg-stone-100 px-3 py-1.5 text-sm" onClick={() => cheer(q)}>
            {q}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (message.trim()) cheer(message.trim());
        }}
      >
        <input className="input" maxLength={200} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write your own cheer" aria-label="Cheer message" />
        <button className="btn shrink-0">Send</button>
      </form>
      {sent && <p className="text-sm text-brand-700">Sent! They&apos;ll see it on their Today screen.</p>}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function AcceptInvite({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="btn w-full"
        onClick={async () => {
          setError(null);
          try {
            await send("/api/family/accept", { token });
            router.replace("/family");
            router.refresh();
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        Accept and follow
      </button>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function DismissCheers() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-sm text-stone-500 underline"
      onClick={async () => {
        await send("/api/family/cheer", {}, "PUT");
        router.refresh();
      }}
    >
      Dismiss
    </button>
  );
}
