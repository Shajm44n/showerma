"use client";

import {
  addDaysTo,
  dayIn,
  defaultLogDay,
  eatenAtFor,
  allowanceFor,
  formatMoney,
  MealSlot,
  sumNutrients,
  type FoodItem,
  type MealEstimate,
  type SlotAllowance,
  ALL_SLOTS,
  parsePortionCorrection,
  PORTION_PRESETS,
  scaleItems,
} from "@fiteat/core";
import { useEffect, useRef, useState } from "react";
import { AiNotice } from "./AiNotice";
import { CameraIcon, ImageIcon } from "./Icons";
import { QuickAddFood } from "./QuickAddFood";
import { trackClient } from "@/lib/clientTrack";
import { send } from "@/lib/fetcher";
import { CloseIcon, SlotIcon } from "@/components/Icons";

export interface MealDraft {
  title: string;
  slot: MealSlot;
  items: FoodItem[];
  cost: number | null;
  /** Stored photo (from the estimate, or an existing meal). */
  photoPath: string | null;
  /** Local photo shown before saving (blob URL), e.g. picked during the estimate. */
  photoPreview?: string | null;
  /** Photo picked earlier (still on the phone): used for re-estimates and saved with the meal. */
  photoFile?: File | null;
  /** ISO time the meal was eaten (edit mode). */
  eatenAt?: string;
  confidence?: MealEstimate["confidence"];
  notes?: string;
  /** Day the meal belongs to (YYYY-MM-DD, user's time zone), for new logs. Defaults sensibly. */
  day?: string;
}

const blankItem = (): FoodItem => ({ name: "", portion: "1 serving", calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 });

/** "2026-11-28T08:30" in the phone's own time zone, for <input type="datetime-local">. */
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * Review and edit a meal, before logging ("new") or any time after ("edit"): rename, change
 * the meal or time, edit/add/remove items, fix the estimate in plain words, add or change
 * the photo, set the price, or delete it.
 */
export function MealEditor({
  mode,
  mealId,
  initial,
  slotLabels,
  lang = "en",
  allowances = [],
  currency = "INR",
  onSaved,
  onCancel,
  timeZone = "Asia/Kolkata",
}: {
  mode: "new" | "edit";
  mealId?: string;
  initial: MealDraft;
  slotLabels: Record<MealSlot, string>;
  lang?: "en" | "ml";
  allowances?: SlotAllowance[];
  currency?: string;
  onSaved: (title: string, info?: { photoNotStored?: boolean; deleted?: boolean; day?: string }) => void;
  onCancel: () => void;
  timeZone?: string;
}) {
  const now = new Date();
  const today = dayIn(now, timeZone);
  const yesterday = addDaysTo(today, -1);
  const [d, setD] = useState<MealDraft>(() => ({ ...initial, day: initial.day ?? defaultLogDay(initial.slot, new Date(), timeZone) }));
  // Until the user picks a day, it follows the meal (dinner after midnight → yesterday).
  const [dayTouched, setDayTouched] = useState(Boolean(initial.day));
  const autoYesterday = mode === "new" && !dayTouched && d.day === yesterday;
  const [newPhoto, setNewPhoto] = useState<File | null>(initial.photoFile ?? null);
  const [preview, setPreview] = useState<string | null>(initial.photoPreview ?? (initial.photoPath ? `/api/uploads/${initial.photoPath}` : null));
  const [removePhoto, setRemovePhoto] = useState(false);
  const [correction, setCorrection] = useState("");
  const [busy, setBusy] = useState<null | "save" | "fix" | "delete">(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [origCalories] = useState(() => sumNutrients(initial.items).calories);
  const [splitWith, setSplitWith] = useState(1);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const totals = sumNutrients(d.items);
  const money = (n: number) => formatMoney(n, currency);
  const set = (patch: Partial<MealDraft>) => setD((x) => ({ ...x, ...patch }));
  const setItem = (i: number, patch: Partial<FoodItem>) => set({ items: d.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  const valid = d.title.trim() && d.items.length > 0 && d.items.every((i) => i.name.trim());

  useEffect(() => () => {
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
  }, [preview]);

  function pick(file: File | undefined) {
    if (!file) return;
    setNewPhoto(file);
    setRemovePhoto(false);
    setPreview(URL.createObjectURL(file));
  }

  /** Ask the AI again, with the user's correction and the current list (and the new photo, if any). */
  /** Scale every item by a portion factor, instantly, without AI. A shared meal also splits the cost. */
  function applyPortion(factor: number, shared = false) {
    trackClient("meal.portion", { factor: Math.round(factor * 100) / 100, shared });
    set({ items: scaleItems(d.items, factor), ...(shared && d.cost !== null ? { cost: Math.round(d.cost * factor) } : {}) });
  }

  async function fix(useText: boolean) {
    const factor = useText && !newPhoto ? parsePortionCorrection(correction) : null;
    if (factor !== null) {
      applyPortion(factor, /shar|split|between|പങ്ക/i.test(correction));
      setCorrection("");
      return;
    }
    setBusy("fix");
    setError(null);
    try {
      const form = new FormData();
      if (newPhoto) form.set("photo", newPhoto);
      const current = d.items.map((i) => `${i.portion} ${i.name}`).join(", ");
      form.set("hint", useText && correction.trim() ? `Current log: ${current}. Correction from the user: ${correction.trim()}` : `Current log: ${current}`);
      const res = await send<{ estimate: MealEstimate; photoPath: string | null }>("/api/meals/estimate", form);
      set({ title: res.estimate.title, items: res.estimate.items, confidence: res.estimate.confidence, notes: res.estimate.notes, ...(mode === "new" && res.photoPath ? { photoPath: res.photoPath } : {}) });
      if (mode === "new" && res.photoPath) setNewPhoto(null); // already stored by the estimate
      setCorrection("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setBusy("save");
    setError(null);
    try {
      let id = mealId;
      if (mode === "new") {
        const meal = await send<{ id: string }>("/api/meals", {
          slot: d.slot,
          title: d.title.trim(),
          items: d.items,
          photoPath: removePhoto ? undefined : (d.photoPath ?? undefined),
          cost: d.cost ?? undefined,
          eatenAt: eatenAtFor(d.day ?? today, d.slot, new Date(), timeZone).toISOString(),
        });
        id = meal.id;
      } else {
        const res = await fetch(`/api/meals/${mealId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slot: d.slot,
            title: d.title.trim(),
            items: d.items,
            cost: d.cost,
            ...(d.eatenAt ? { eatenAt: d.eatenAt } : {}),
            ...(removePhoto ? { removePhoto: true } : {}),
          }),
        });
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't save.");
      }
      let photoNotStored = false;
      if (newPhoto && id) {
        const form = new FormData();
        form.set("photo", newPhoto);
        const up = await send<{ stored: boolean }>(`/api/meals/${id}/photo`, form);
        photoNotStored = !up.stored;
      }
      onSaved(d.title.trim(), { photoNotStored, day: d.day });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    const res = await fetch(`/api/meals/${mealId}`, { method: "DELETE" });
    setBusy(null);
    if (res.ok) onSaved(d.title, { deleted: true });
    else setError("Couldn't delete. Try again.");
  }

  const share = allowances.length && (mode === "edit" || d.day === today) ? allowanceFor(allowances, d.slot) : null;
  // Editing: this meal plus any other meals already in the same slot, against the meal's full share.
  const otherInSlot = share && mode === "edit" ? Math.max(0, share.eatenCalories - origCalories) : 0;
  const overShare = share ? (mode === "edit" ? totals.calories + otherInSlot > share.plannedCalories * 1.1 : totals.calories > share.calories * 1.1) : false;

  return (
    <div className="space-y-4" data-testid="meal-editor">
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pick(e.target.files?.[0])} data-testid="editor-camera" />
      <input ref={gallery} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} data-testid="editor-gallery" />

      {/* Photo */}
      {preview && !removePhoto ? (
        <div className="relative overflow-hidden rounded-3xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Your meal" className="max-h-64 w-full object-cover" data-testid="editor-photo" />
          <div className="absolute inset-x-0 bottom-0 flex gap-2 bg-gradient-to-t from-black/60 to-transparent p-3">
            <button type="button" className="chip bg-white/90 px-3 py-1.5 text-sm text-stone-800" onClick={() => camera.current?.click()}>
              Retake
            </button>
            <button type="button" className="chip bg-white/90 px-3 py-1.5 text-sm text-stone-800" onClick={() => gallery.current?.click()}>
              Change
            </button>
            <button type="button" className="chip ml-auto bg-white/90 px-3 py-1.5 text-sm text-red-700" onClick={() => (setRemovePhoto(true), setNewPhoto(null))}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2 rounded-3xl border-2 border-dashed border-stone-300 p-3" data-testid="add-photo">
          <span className="flex-1 self-center text-sm text-stone-600">{lang === "ml" ? "ഫോട്ടോ ചേർക്കൂ (ഐച്ഛികം)" : "Add a photo (optional)"}</span>
          <button type="button" className="btn-secondary !min-h-10 !px-3" onClick={() => camera.current?.click()} aria-label="Take a photo">
            <CameraIcon />
          </button>
          <button type="button" className="btn-secondary !min-h-10 !px-3" onClick={() => gallery.current?.click()} aria-label="Choose a photo">
            <ImageIcon />
          </button>
        </div>
      )}
      {newPhoto && (
        <button type="button" className="text-sm font-medium text-brand-700 underline" onClick={() => fix(false)} disabled={busy !== null}>
          Update the calories from this photo
        </button>
      )}

      {mode === "new" && <AiNotice compact />}

      {/* Meal slot */}
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Meal">
        {ALL_SLOTS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => set({ slot: s, ...(mode === "new" && !dayTouched ? { day: defaultLogDay(s, new Date(), timeZone) } : {}) })}
            aria-pressed={d.slot === s}
            className={`flex min-h-14 flex-col items-center justify-center rounded-2xl text-xs font-medium transition ${
              d.slot === s ? "bg-brand-600 text-white shadow-md" : "bg-stone-100 text-stone-700"
            }`}
          >
            <SlotIcon slot={s} tile={false} size={36} />
            {slotLabels[s]}
          </button>
        ))}
      </div>

      {mode === "new" && (
        <div className="space-y-2" data-testid="log-day">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Day">
            {[
              [today, lang === "ml" ? "ഇന്ന്" : "Today"],
              [yesterday, lang === "ml" ? "ഇന്നലെ" : "Yesterday"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={d.day === value}
                onClick={() => (setDayTouched(true), set({ day: value }))}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${d.day === value ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-700"}`}
              >
                {label}
              </button>
            ))}
            <input
              type="date"
              className="input !min-h-10 !w-auto"
              value={d.day}
              max={today}
              min={addDaysTo(today, -60)}
              onChange={(e) => e.target.value && (setDayTouched(true), set({ day: e.target.value }))}
              aria-label="Date"
            />
          </div>
          {autoYesterday && (
            <p className="rounded-2xl bg-indigo-50 p-3 text-sm text-indigo-900" data-testid="late-night-note">
              It&apos;s past midnight, so this goes on <b>yesterday</b>&apos;s {slotLabels[d.slot].toLowerCase()}. Tap Today if you mean
              today.
            </p>
          )}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
        <label className="block">
          <span className="label">Meal name</span>
          <input className="input" value={d.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} aria-label="Meal name" />
        </label>
        {mode === "edit" && d.eatenAt && (
          <label className="block">
            <span className="label">When</span>
            <input
              className="input"
              type="datetime-local"
              value={toLocalInput(d.eatenAt)}
              onChange={(e) => e.target.value && set({ eatenAt: new Date(e.target.value).toISOString() })}
            />
          </label>
        )}
      </div>
      {d.notes && (
        <p className="text-xs text-stone-500">
          {d.confidence && <>Confidence: {d.confidence}. </>}
          {d.notes}
        </p>
      )}

      {/* Items */}
      <ul className="space-y-2" data-testid="editor-items">
        {d.items.map((it, i) => (
          <li key={i} className="rounded-2xl bg-stone-50 p-3">
            <div className="flex items-center gap-2">
              <input
                className="input !min-h-10 flex-1 font-medium"
                value={it.name}
                onChange={(e) => setItem(i, { name: e.target.value })}
                placeholder="Dish name"
                aria-label={`Item ${i + 1} name`}
              />
              <button type="button" aria-label={`Remove ${it.name || "item"}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-red-600 hover:bg-red-50" onClick={() => set({ items: d.items.filter((_, j) => j !== i) })}>
                <CloseIcon size={18} />
              </button>
            </div>
            <input className="input mt-2 !min-h-10" value={it.portion} onChange={(e) => setItem(i, { portion: e.target.value })} aria-label="Portion" placeholder="Portion, e.g. 2 pieces" />
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  ["calories", "kcal"],
                  ["proteinG", "Protein"],
                  ["carbsG", "Carbs"],
                  ["fatG", "Fat"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="text-[11px] font-medium uppercase tracking-wide text-stone-500">
                  {label}
                  <input
                    className="input mt-0.5 !min-h-10 px-1 text-center"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={Math.round(it[k] * 10) / 10}
                    onChange={(e) => setItem(i, { [k]: Math.max(0, Number(e.target.value) || 0) })}
                    aria-label={`${it.name || "Item"} ${label}`}
                  />
                </label>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary !min-h-10" onClick={() => set({ items: [...d.items, blankItem()] })}>
          + Add an item
        </button>
      </div>
      <div className="space-y-1.5" data-testid="portion-presets">
        <span className="label">Ate a different amount? Scale everything</span>
        <div className="flex flex-wrap gap-2">
          {PORTION_PRESETS.map((p) => (
            <button key={p.label} type="button" className="chip !min-h-9 border border-stone-200 bg-white px-3" onClick={() => applyPortion(p.factor)} disabled={!d.items.length}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <QuickAddFood
        lang={lang}
        labels={{ quickAdd: "Or add a Kerala dish", quickAddHint: "e.g. appam, mathi fry, payasam", servings: "Servings" }}
        onAdd={(item) => set({ items: [...d.items, item] })}
      />

      {/* Fix with words */}
      <div className="rounded-2xl bg-violet-50 p-3">
        <label className="block">
          <span className="label text-violet-900">Something off? Tell the AI</span>
          <div className="flex gap-2">
            <input
              className="input"
              value={correction}
              onChange={(e) => setCorrection(e.target.value)}
              placeholder="e.g. only half; shared with 1; it was 3 puttu"
              maxLength={300}
              data-testid="correction"
            />
            <button type="button" className="btn shrink-0 !bg-none !bg-violet-600" onClick={() => fix(true)} disabled={!correction.trim() || busy !== null}>
              {busy === "fix" ? "…" : "Fix"}
            </button>
          </div>
        </label>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-gradient-to-br from-brand-600 to-teal-500 p-3 text-center text-white" data-testid="editor-total">
        <Stat v={Math.round(totals.calories)} l="kcal" />
        <Stat v={Math.round(totals.proteinG)} l="protein g" />
        <Stat v={Math.round(totals.carbsG)} l="carbs g" />
        <Stat v={Math.round(totals.fatG)} l="fat g" />
      </div>
      {share && (
        <p className={`rounded-2xl p-3 text-sm ${overShare ? "bg-amber-50 text-amber-900" : "bg-brand-50 text-brand-700"}`} data-testid="meal-share">
          {slotLabels[d.slot]} share: up to {mode === "edit" ? share.plannedCalories : share.calories} kcal
          {share.budget !== null ? ` · ${money(mode === "edit" ? (share.plannedBudget ?? 0) : share.budget)}` : ""}.{" "}
          {overShare ? "A bit more than this meal's share, so the next meals get lighter. Totally fine once in a while." : "Nicely within this meal's share."}
        </p>
      )}

      <label className="block">
        <span className="label">What did it cost? (optional)</span>
        <input
          className="input"
          type="number"
          inputMode="decimal"
          min={0}
          value={d.cost ?? ""}
          onChange={(e) => set({ cost: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })}
          placeholder="0"
          aria-label="Cost"
        />
      </label>
      {d.cost !== null && d.cost > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-stone-600" data-testid="split-cost">
          <span>Split the bill between</span>
          <input
            className="input !min-h-9 w-16 text-center"
            type="number"
            min={2}
            max={20}
            value={splitWith > 1 ? splitWith : ""}
            placeholder="2"
            onChange={(e) => setSplitWith(Math.min(20, Math.max(1, Math.round(Number(e.target.value) || 1))))}
            aria-label="People sharing the bill"
          />
          <span>people</span>
          <button
            type="button"
            className="btn-secondary !min-h-9"
            disabled={splitWith < 2}
            onClick={() => {
              set({ cost: Math.round((d.cost ?? 0) / splitWith) });
              trackClient("meal.split_bill", { people: splitWith });
              setSplitWith(1);
            }}
          >
            My share
          </button>
        </div>
      )}

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="flex gap-2">
        <button type="button" className="btn flex-1" onClick={save} disabled={!valid || busy !== null} data-testid="editor-save">
          {busy === "save" ? "…" : mode === "new" ? (lang === "ml" ? "ചേർക്കുക" : "Log meal") : lang === "ml" ? "സേവ് ചെയ്യുക" : "Save changes"}
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy !== null}>
          {lang === "ml" ? "റദ്ദാക്കുക" : "Cancel"}
        </button>
      </div>
      {mode === "edit" &&
        (confirmDelete ? (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-red-50 p-3 text-sm">
            <span>Delete this meal?</span>
            <span className="flex gap-2">
              <button type="button" className="btn !bg-none !bg-red-600 !min-h-10" onClick={remove} disabled={busy !== null}>
                Delete
              </button>
              <button type="button" className="btn-secondary !min-h-10" onClick={() => setConfirmDelete(false)}>
                Keep
              </button>
            </span>
          </div>
        ) : (
          <button type="button" className="w-full text-center text-sm text-red-700 underline" onClick={() => setConfirmDelete(true)}>
            Delete this meal
          </button>
        ))}
    </div>
  );
}

function Stat({ v, l }: { v: number; l: string }) {
  return (
    <div>
      <div className="text-xl font-bold leading-tight">{v}</div>
      <div className="text-[10px] uppercase tracking-wide text-white/80">{l}</div>
    </div>
  );
}
