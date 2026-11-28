"use client";

import { formatMoney } from "@fiteat/core";
import { useEffect, useState } from "react";
import { send } from "@/lib/fetcher";

interface Candidate {
  id: string;
  name: string;
  pack: string | null;
  price: number;
}
interface Match {
  item: string;
  quantity: string;
  candidates: Candidate[];
  productId: string | null;
  count: number;
  reason: string;
  allergenIds: string[];
}
interface Address {
  id: string;
  label: string;
}

/**
 * Swiggy Instamart: find the week's list with real products and prices, let the user review
 * every line, then fill their Instamart cart. Ordering and payment stay in the Instamart app.
 */
export function InstamartPanel({ connected, currency, weekBudget }: { connected: boolean; currency: string; weekBudget: number | null }) {
  const money = (n: number) => formatMoney(n, currency);
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [addressId, setAddressId] = useState<string>("");
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [busy, setBusy] = useState<"match" | "cart" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [done, setDone] = useState<{ added: number; missing: string[]; total: number; openUrl: string } | null>(null);

  useEffect(() => {
    if (!connected) return;
    fetch("/api/grocery/instamart")
      .then((r) => r.json())
      .then((d: { addresses: Address[]; error?: string }) => {
        setAddresses(d.addresses ?? []);
        if (d.addresses?.[0]) setAddressId(d.addresses[0].id);
        if (d.error) setError(d.error);
      })
      .catch(() => setAddresses([]));
  }, [connected]);

  if (!connected) {
    return (
      <div className="space-y-2 rounded-xl border border-stone-200 p-3" data-testid="instamart-connect">
        <p className="text-sm">
          <b>Fill your Swiggy Instamart cart from this list.</b> FitEat finds each item, you check every product and price, and
          FitEat adds them to your cart. You place the order (cash on delivery) in the Instamart app. FitEat can never order or pay.
        </p>
        <a className="btn w-full" href="/api/delivery/instamart/connect">
          Connect Swiggy Instamart
        </a>
        <p className="text-xs text-stone-500">You log in on Swiggy with your phone number and OTP.</p>
      </div>
    );
  }

  const chosen = (matches ?? []).filter((m) => m.productId);
  const lineFor = (m: Match) => m.candidates.find((c) => c.id === m.productId);
  const total = chosen.reduce((s, m) => s + (lineFor(m)?.price ?? 0) * m.count, 0);
  const update = (i: number, patch: Partial<Match>) => setMatches((ms) => ms!.map((m, n) => (n === i ? { ...m, ...patch } : m)));

  async function match() {
    setBusy("match");
    setError(null);
    setDone(null);
    try {
      const r = await send<{ matches: Match[] }>("/api/grocery/instamart/match", { addressId: addressId || undefined });
      setMatches(r.matches);
      setConfirmed(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function addToCart() {
    setBusy("cart");
    setError(null);
    try {
      const lines = chosen.map((m) => {
        const p = lineFor(m)!;
        return { id: p.id, name: `${p.name}${p.pack ? ` ${p.pack}` : ""}`, quantity: m.count, price: p.price };
      });
      const r = await send<{ added: number; missing: string[]; total: number; openUrl: string }>("/api/grocery/instamart/cart", {
        addressId: addressId || undefined,
        confirmed: true,
        lines,
      });
      setDone(r);
      setMatches(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 p-3" data-testid="instamart-panel">
      <div className="flex flex-wrap items-end gap-2">
        {addresses && addresses.length > 0 && (
          <label className="min-w-0 flex-1">
            <span className="label">Deliver to</span>
            <select className="input" value={addressId} onChange={(e) => setAddressId(e.target.value)} aria-label="Delivery address">
              {addresses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="button" className="btn" onClick={match} disabled={busy !== null}>
          {busy === "match" ? "Searching Instamart…" : matches ? "Search again" : "Find my list on Instamart"}
        </button>
      </div>

      {matches && (
        <>
          <ul className="divide-y divide-stone-100" data-testid="instamart-matches">
            {matches.map((m, i) => {
              const p = lineFor(m);
              const allergen = p && m.allergenIds.includes(p.id);
              return (
                <li key={m.item} className="space-y-1 py-2" data-testid="instamart-match">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">
                      {m.item} <span className="text-sm font-normal text-stone-500">· need {m.quantity}</span>
                    </span>
                    {p && <span className="shrink-0 text-sm font-semibold">{money(p.price * m.count)}</span>}
                  </div>
                  {m.candidates.length ? (
                    <div className="flex items-center gap-2">
                      <select
                        className="input min-w-0 flex-1 text-sm"
                        value={m.productId ?? ""}
                        onChange={(e) => update(i, { productId: e.target.value || null })}
                        aria-label={`Product for ${m.item}`}
                      >
                        <option value="">Skip this item</option>
                        {m.candidates.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {c.pack ? ` · ${c.pack}` : ""} · {money(c.price)}
                            {m.allergenIds.includes(c.id) ? " ⚠️ allergen" : ""}
                          </option>
                        ))}
                      </select>
                      {p && (
                        <div className="flex items-center" aria-label={`Packs of ${m.item}`}>
                          <button type="button" className="btn-secondary !min-h-10 !px-3" onClick={() => update(i, { count: Math.max(1, m.count - 1) })} aria-label="Fewer packs">
                            −
                          </button>
                          <span className="w-7 text-center" data-testid="pack-count">
                            {m.count}
                          </span>
                          <button type="button" className="btn-secondary !min-h-10 !px-3" onClick={() => update(i, { count: Math.min(10, m.count + 1) })} aria-label="More packs">
                            +
                          </button>
                        </div>
                      )}
                    </div>
                  ) : null}
                  <p className={`text-xs ${allergen ? "font-medium text-red-700" : "text-stone-500"}`}>
                    {allergen ? "⚠️ This product may contain something you're allergic to." : m.reason}
                  </p>
                </li>
              );
            })}
          </ul>

          <div className="rounded-xl bg-stone-50 p-3 text-sm" data-testid="instamart-summary">
            <div className="flex justify-between">
              <span>
                {chosen.length} of {matches.length} items
              </span>
              <b>{money(total)}</b>
            </div>
            {weekBudget && total > weekBudget && <p className="mt-1 text-red-700">That&apos;s more than your weekly food budget of {money(weekBudget)}.</p>}
            <p className="mt-1 text-xs text-stone-500">Instamart prices; delivery fee and taxes are shown in the Instamart app.</p>
          </div>

          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            <span>
              I&apos;ve checked these products. Add them to my Instamart cart; I&apos;ll review the cart and place the order (cash on
              delivery) myself in the Instamart app.
            </span>
          </label>
          <button type="button" className="btn w-full" disabled={!confirmed || chosen.length === 0 || busy !== null} onClick={addToCart}>
            {busy === "cart" ? "Adding…" : `Add ${chosen.length} items to my Instamart cart`}
          </button>
        </>
      )}

      {done && (
        <div className="space-y-2 rounded-xl bg-brand-50 p-3 text-sm" data-testid="instamart-done">
          <p>
            ✓ Added <b>{done.added}</b> items ({money(done.total)}) to your Instamart cart.
          </p>
          {done.missing.length > 0 && <p className="text-amber-800">Not added (check in the app): {done.missing.join(", ")}</p>}
          <a className="btn w-full" href={done.openUrl} target="_blank" rel="noopener noreferrer">
            Open Instamart to place your order
          </a>
          <p className="text-xs text-stone-500">FitEat doesn&apos;t place orders. Check the cart and the total in the Instamart app before ordering.</p>
        </div>
      )}

      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
