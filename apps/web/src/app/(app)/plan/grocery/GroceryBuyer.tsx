"use client";

import {
  formatMoney,
  itemPrice,
  itemsForShop,
  listTotal,
  pantryKey,
  SHOP_KINDS,
  shopMessage,
  storeQuery,
  STORES,
  whatsappLink,
  type GroceryItem,
  type GrocerySection,
  type ShopKind,
} from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AskClaude } from "@/components/AskClaude";
import { send } from "@/lib/fetcher";
import { InstamartPanel } from "./InstamartPanel";
import { CloseIcon } from "@/components/Icons";

const SECTIONS: Record<GrocerySection, string> = {
  vegetables: "Vegetables",
  fruits: "Fruits",
  grains: "Rice, flour & grains",
  pulses: "Pulses",
  fish_meat_eggs: "Fish, meat & eggs",
  dairy: "Dairy",
  spices_oil: "Spices & oil",
  other: "Other",
};

interface ShopRow {
  id: string;
  name: string;
  phone: string;
  kind: string;
}

export function GroceryBuyer({
  items,
  pantry: initialPantry,
  shops,
  currency,
  customer,
  lang: initialLang,
  weekBudget,
  claudePrompt,
  instamartConnected,
  instamartEnabled = false,
}: {
  items: GroceryItem[];
  pantry: string[];
  shops: ShopRow[];
  currency: string;
  customer: string;
  lang: "en" | "ml";
  weekBudget: number | null;
  claudePrompt: string;
  instamartConnected: boolean;
  instamartEnabled?: boolean;
}) {
  const [pantry, setPantry] = useState(new Set(initialPantry));
  const [lang, setLang] = useState(initialLang);
  const money = (n: number) => formatMoney(n, currency);
  const buy = items.filter((i) => !pantry.has(pantryKey(i.name)));
  const total = listTotal(buy);

  async function toggle(name: string) {
    const key = pantryKey(name);
    const have = !pantry.has(key);
    setPantry((p) => {
      const next = new Set(p);
      if (have) next.add(key);
      else next.delete(key);
      return next;
    });
    await send("/api/pantry", { name, have }).catch(() => {});
  }

  return (
    <div className="space-y-5">
      <div className="card flex flex-wrap items-baseline justify-between gap-2" data-testid="grocery-total">
        <span>
          To buy: <b>{buy.length}</b> items · <b className="text-lg">{money(total)}</b>
        </span>
        {weekBudget && (
          <span className={`text-sm ${total > weekBudget ? "font-medium text-red-700" : "text-stone-600"}`}>
            Weekly food budget {money(weekBudget)}
          </span>
        )}
      </div>
      <p className="text-sm text-stone-600">Tick what you already have at home; it is left off your shopping list.</p>

      {(Object.keys(SECTIONS) as GrocerySection[]).map((sec) => {
        const rows = items.filter((i) => i.section === sec);
        if (!rows.length) return null;
        return (
          <section key={sec} className="card space-y-2" data-testid="grocery-section">
            <h2 className="font-semibold">{SECTIONS[sec]}</h2>
            <ul className="divide-y divide-stone-100">
              {rows.map((i) => {
                const have = pantry.has(pantryKey(i.name));
                const price = itemPrice(i);
                return (
                  <li key={i.name} className={`py-2 ${have ? "opacity-50" : ""}`} data-testid="grocery-item" data-have={have}>
                    <div className="flex items-start gap-3">
                      <label className="flex min-w-0 flex-1 items-start gap-3">
                        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-brand-600" checked={have} onChange={() => toggle(i.name)} aria-label={`I already have ${i.name}`} />
                        <span className="min-w-0">
                          <span className={`font-medium ${have ? "line-through" : ""}`}>{i.name}</span> <span className="text-stone-600">· {i.quantity}</span>
                          {have && <span className="ml-1 text-xs text-brand-700">Already have</span>}
                          {i.found ? (
                            <span className="block text-xs text-brand-700" data-testid="found-price">
                              {i.found.source}: {i.found.product}
                            </span>
                          ) : (
                            i.whereToBuy && <span className="block text-xs text-stone-500">{i.whereToBuy}</span>
                          )}
                        </span>
                      </label>
                      {price !== null && <span className="shrink-0 text-sm text-stone-600">{i.found ? "" : "~"}{money(price)}</span>}
                    </div>
                    {!have && (
                      <details className="ml-8 mt-1 text-xs">
                        <summary className="cursor-pointer text-brand-700">Find online</summary>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {Object.entries(STORES).map(([id, s]) => (
                            <a key={id} className="chip bg-stone-100 px-2 py-1" href={s.search(storeQuery(i.name))} target="_blank" rel="noopener noreferrer">
                              {s.name}
                            </a>
                          ))}
                        </div>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <section className="card space-y-3" id="buy">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Buy from your shop</h2>
          <div className="flex overflow-hidden rounded-xl border border-stone-300 text-sm" role="group" aria-label="Message language">
            {(["en", "ml"] as const).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} className={`min-h-10 px-3 ${lang === l ? "bg-brand-600 text-white" : "bg-white"}`}>
                {l === "ml" ? "മലയാളം" : "English"}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-stone-600">Send the list on WhatsApp to the shops you already use. Each shop gets only what it sells.</p>
        <ul className="space-y-2">
          {shops.map((s) => {
            const kind = (s.kind in SHOP_KINDS ? s.kind : "supermarket") as ShopKind;
            const forShop = itemsForShop(buy, kind);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 p-3" data-testid="shop">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{s.name}</span>
                  <span className="block text-xs text-stone-500">
                    {SHOP_KINDS[kind].label} · {forShop.length} items
                  </span>
                </span>
                <a
                  className={`btn ${forShop.length ? "" : "pointer-events-none opacity-50"}`}
                  href={whatsappLink(s.phone, shopMessage(forShop, { lang, customer, shopName: s.name }))}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="shop-whatsapp"
                >
                  WhatsApp list
                </a>
                <RemoveShop id={s.id} />
              </li>
            );
          })}
        </ul>
        <a
          className="btn-secondary w-full"
          href={whatsappLink(null, shopMessage(buy, { lang, customer }))}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="share-whole-list"
        >
          Share the whole list on WhatsApp
        </a>
        <AddShop count={shops.length} />
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-semibold">Quick delivery apps</h2>
        {instamartEnabled && <InstamartPanel connected={instamartConnected} currency={currency} weekBudget={weekBudget} />}
        <p className="text-sm text-stone-600">
          {instamartEnabled ? "Or let" : "Let"} your own Claude find each item on Instamart and send the prices back here, or tap{" "}
          <b>Find online</b> on any item to search Instamart, Blinkit, Zepto or BigBasket.
        </p>
        <AskClaude prompt={claudePrompt} label="Price my list on Instamart with Claude" />
        <p className="text-xs text-stone-500">
          Quick delivery isn&apos;t available everywhere in Kerala yet; your local shop is often cheaper for vegetables and fish.
        </p>
      </section>
    </div>
  );
}

function AddShop({ count }: { count: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(count === 0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [kind, setKind] = useState<ShopKind>("kirana");
  const [error, setError] = useState<string | null>(null);
  if (!open)
    return (
      <button type="button" className="text-sm text-brand-700 underline" onClick={() => setOpen(true)}>
        + Add a shop
      </button>
    );
  return (
    <form
      className="grid gap-2 rounded-xl bg-stone-50 p-3 sm:grid-cols-[1fr_10rem_10rem_auto] sm:items-end"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          await send("/api/shops", { name, phone, kind });
          setName("");
          setPhone("");
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
        }
      }}
    >
      <label>
        <span className="label">Shop name</span>
        <input className="input" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ravi Stores" />
      </label>
      <label>
        <span className="label">WhatsApp number</span>
        <input className="input" required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98470 12345" />
      </label>
      <label>
        <span className="label">Sells</span>
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as ShopKind)}>
          {Object.entries(SHOP_KINDS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <button className="btn">Save shop</button>
      {error && <p className="text-sm text-red-700 sm:col-span-4">{error}</p>}
    </form>
  );
}

function RemoveShop({ id }: { id: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Remove shop"
      className="-m-1 p-2 text-red-600"
      onClick={async () => {
        await fetch(`/api/shops?id=${id}`, { method: "DELETE" });
        router.refresh();
      }}
    ><CloseIcon size={18} /></button>
  );
}
