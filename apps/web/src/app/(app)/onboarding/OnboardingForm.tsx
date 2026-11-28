"use client";

import { ActivityLevel, DietType, GoalType, ProfileSchema, type Profile } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/fetcher";

const list = (s: FormDataEntryValue | null) =>
  String(s ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
const num = (s: FormDataEntryValue | null) => (s === null || s === "" ? undefined : Number(s));
const label = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export function OnboardingForm({ initial }: { initial: Profile | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const parsed = ProfileSchema.safeParse({
      name: f.get("name"),
      sex: f.get("sex"),
      age: num(f.get("age")),
      heightCm: num(f.get("heightCm")),
      weightKg: num(f.get("weightKg")),
      activityLevel: f.get("activityLevel"),
      country: f.get("country"),
      region: f.get("region") ?? "",
      cuisines: list(f.get("cuisines")),
      dietType: f.get("dietType"),
      allergies: list(f.get("allergies")),
      dislikes: list(f.get("dislikes")),
      conditions: list(f.get("conditions")),
      dailyBudget: num(f.get("dailyBudget")),
      currency: String(f.get("currency") || "INR").toUpperCase(),
      goal: {
        type: f.get("goalType"),
        targetWeightKg: num(f.get("targetWeightKg")),
        targetDate: f.get("targetDate") || undefined,
      },
    });
    if (!parsed.success) {
      setError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
      return;
    }
    setSaving(true);
    try {
      await send("/api/profile", parsed.data);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  const v = initial;
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-6">
      <section className="card grid gap-4 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">About you</h2>
        <Field name="name" label="Name" defaultValue={v?.name} required />
        <Select name="sex" label="Sex" options={["female", "male"]} defaultValue={v?.sex} />
        <Field name="age" label="Age" type="number" defaultValue={v?.age} required />
        <Field name="heightCm" label="Height (cm)" type="number" step="0.1" defaultValue={v?.heightCm} required />
        <Field name="weightKg" label="Weight (kg)" type="number" step="0.1" defaultValue={v?.weightKg} required />
        <Select name="activityLevel" label="Activity" options={ActivityLevel.options} defaultValue={v?.activityLevel ?? "light"} />
      </section>

      <section className="card grid gap-4 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Food & taste</h2>
        <Field name="country" label="Country" defaultValue={v?.country} placeholder="India" required />
        <Field name="region" label="State / region" defaultValue={v?.region} placeholder="Kerala" />
        <Field name="cuisines" label="Favourite cuisines (comma separated)" defaultValue={v?.cuisines.join(", ")} placeholder="Kerala, South Indian" />
        <Select name="dietType" label="Diet" options={DietType.options} defaultValue={v?.dietType ?? "omnivore"} />
        <Field name="allergies" label="Allergies (comma separated)" defaultValue={v?.allergies.join(", ")} placeholder="peanut" />
        <Field name="dislikes" label="Dislikes (comma separated)" defaultValue={v?.dislikes.join(", ")} placeholder="bitter gourd" />
        <Field name="conditions" label="Health conditions (comma separated)" defaultValue={v?.conditions.join(", ")} placeholder="PCOS, hypertension" />
        <Field name="dailyBudget" label="Daily food budget (optional)" type="number" step="1" defaultValue={v?.dailyBudget} placeholder="400" />
        <Field name="currency" label="Currency" defaultValue={v?.currency ?? "INR"} placeholder="INR" />
      </section>

      <section className="card grid gap-4 sm:grid-cols-3">
        <h2 className="font-semibold sm:col-span-3">Goal</h2>
        <Select name="goalType" label="I want to" options={GoalType.options} defaultValue={v?.goal.type ?? "lose"} />
        <Field name="targetWeightKg" label="Target weight (kg)" type="number" step="0.1" defaultValue={v?.goal.targetWeightKg} />
        <Field name="targetDate" label="By (optional)" type="date" defaultValue={v?.goal.targetDate} />
        <p className="text-xs text-stone-500 sm:col-span-3">
          FitEat caps weight change at a safe pace (up to 1 kg/week loss, 0.5 kg/week gain), even if your date is sooner.
        </p>
      </section>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className="btn" disabled={saving}>
        {saving ? "Saving..." : "Save and continue"}
      </button>
    </form>
  );
}

function Field({ label: text, defaultValue, ...rest }: { name: string; label: string; type?: string; step?: string; defaultValue?: string | number; placeholder?: string; required?: boolean }) {
  return (
    <label className="block">
      <span className="label">{text}</span>
      <input className="input" {...rest} defaultValue={defaultValue ?? ""} />
    </label>
  );
}

function Select(props: { name: string; label: string; options: readonly string[]; defaultValue?: string }) {
  return (
    <label className="block">
      <span className="label">{props.label}</span>
      <select className="input" name={props.name} defaultValue={props.defaultValue}>
        {props.options.map((o) => (
          <option key={o} value={o}>
            {label(o)}
          </option>
        ))}
      </select>
    </label>
  );
}
