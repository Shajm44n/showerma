"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";

export function GroupForms() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function go(body: object) {
    setError(null);
    try {
      await send("/api/groups", body);
      setName("");
      setCode("");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <form className="card space-y-2" onSubmit={(e) => (e.preventDefault(), go({ action: "create", name }))}>
        <h2 className="font-semibold">Start a group</h2>
        <p className="text-sm text-stone-600">Office, family, friends or residents&apos; association: up to 50 people.</p>
        <div className="flex gap-2">
          <input className="input" required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kakkanad office" aria-label="Group name" />
          <button className="btn shrink-0">Create</button>
        </div>
      </form>
      <form className="card space-y-2" onSubmit={(e) => (e.preventDefault(), go({ action: "join", code }))}>
        <h2 className="font-semibold">Join with a code</h2>
        <p className="text-sm text-stone-600">Ask the group creator for the 6-letter code.</p>
        <div className="flex gap-2">
          <input className="input uppercase" required minLength={6} maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABC123" aria-label="Group code" />
          <button className="btn shrink-0">Join</button>
        </div>
      </form>
      {error && <p className="text-sm text-red-700 md:col-span-2">{error}</p>}
    </div>
  );
}

export function LeaveGroup({ id, owner }: { id: string; owner: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-sm text-red-700 underline"
      onClick={async () => {
        if (owner && !confirm("Delete this group for everyone?")) return;
        await fetch(`/api/groups?id=${id}`, { method: "DELETE" });
        router.refresh();
      }}
    >
      {owner ? "Delete group" : "Leave"}
    </button>
  );
}
