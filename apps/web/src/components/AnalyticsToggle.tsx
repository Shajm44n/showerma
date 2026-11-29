"use client";

import { useState } from "react";

export function AnalyticsToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    const res = await fetch("/api/account/analytics", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: !on }) });
    if (res.ok) setOn(!on);
    setBusy(false);
  }
  return (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" className="mt-1 h-5 w-5 accent-brand-600" checked={on} onChange={toggle} disabled={busy} data-testid="analytics-toggle" />
      <span>
        <span className="font-medium text-stone-800">Help improve FitEat</span>
        <span className="block text-stone-500">
          Share which features you use and what you type into them (emails and phone numbers removed) with the FitEat team. Turning
          this off also deletes what was shared.
        </span>
      </span>
    </label>
  );
}
