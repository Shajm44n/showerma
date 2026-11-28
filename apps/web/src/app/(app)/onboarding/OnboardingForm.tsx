"use client";

import { ActivityLevel, DietType, GoalType, ProfileSchema, type Profile } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { send } from "@/lib/fetcher";

const list = (s: FormDataEntryValue | null) =>
  String(s ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
const num = (s: FormDataEntryValue | null) => (s === null || s === "" ? undefined : Number(s));

const ACTIVITY_LABEL: Record<string, string> = {
  sedentary: "Mostly sitting (desk job, little exercise)",
  light: "Light (walks, light exercise 1–3 days/week)",
  moderate: "Moderate (exercise 3–5 days/week)",
  active: "Active (hard exercise 6–7 days/week)",
  very_active: "Very active (physical job or training twice a day)",
};
const DIET_LABEL: Record<string, string> = {
  omnivore: "Eat everything",
  vegetarian: "Vegetarian",
  eggetarian: "Vegetarian + eggs",
  vegan: "Vegan",
  pescatarian: "Vegetarian + fish",
};
const GOAL_LABEL: Record<string, string> = { lose: "Lose weight", maintain: "Stay where I am", gain: "Gain weight" };

const STEPS = ["About you", "Food & budget", "Your goal"] as const;
/** Which step each profile field lives on, to jump to the right step on a validation error. */
const FIELD_STEP: Record<string, number> = {
  name: 0, sex: 0, age: 0, heightCm: 0, weightKg: 0, activityLevel: 0, language: 0,
  country: 1, region: 1, cuisines: 1, dietType: 1, allergies: 1, dislikes: 1, conditions: 1, dailyBudget: 1, currency: 1,
  goal: 2,
};

export function OnboardingForm({ initial }: { initial: Profile | null }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const v = initial;

  /** Validates the required inputs of the visible step with the browser's built-in messages. */
  function stepValid(): boolean {
    const section = formRef.current?.querySelector<HTMLElement>(`[data-step="${step}"]`);
    const inputs = Array.from(section?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select") ?? []);
    return inputs.every((el) => el.reportValidity());
  }

  function next() {
    if (stepValid()) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < STEPS.length - 1) return next();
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
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || undefined,
      language: f.get("language") === "ml" ? "ml" : "en",
      onGlp1: f.get("onGlp1") === "on",
      goal: {
        type: f.get("goalType"),
        targetWeightKg: num(f.get("targetWeightKg")),
        targetDate: f.get("targetDate") || undefined,
      },
    });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const field = String(first?.path[0] ?? "");
      setStep(FIELD_STEP[field] ?? 0);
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

  return (
    <form ref={formRef} onSubmit={onSubmit} className="mt-5 space-y-5" noValidate={false}>
      {/* Progress */}
      <ol className="grid grid-cols-3 gap-2" aria-label="Steps">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => (i < step || initial ? setStep(i) : undefined)}
              className="w-full text-left"
              aria-current={i === step ? "step" : undefined}
            >
              <div className={`h-1.5 rounded-full ${i <= step ? "bg-brand-600" : "bg-stone-200"}`} />
              <div className={`mt-1 text-xs ${i === step ? "font-semibold text-brand-700" : "text-stone-500"}`}>
                {i + 1}. {label}
              </div>
            </button>
          </li>
        ))}
      </ol>

      {/* All steps stay mounted (hidden) so every value is submitted together. */}
      <section data-step="0" className={`card grid gap-4 sm:grid-cols-2 ${step === 0 ? "" : "hidden"}`}>
        <Select name="language" label="App language / ഭാഷ" options={["en", "ml"]} labels={{ en: "English", ml: "മലയാളം (Malayalam)" }} defaultValue={v?.language ?? "en"} />
        <Field name="name" label="Your name" defaultValue={v?.name} required autoComplete="given-name" />
        <Select name="sex" label="Sex (for calorie maths)" options={["female", "male"]} labels={{ female: "Female", male: "Male" }} defaultValue={v?.sex} />
        <Field name="age" label="Age" type="number" inputMode="numeric" min={18} max={100} defaultValue={v?.age} required />
        <Field name="heightCm" label="Height (cm)" type="number" inputMode="decimal" step="0.1" min={100} max={250} defaultValue={v?.heightCm} required />
        <Field name="weightKg" label="Weight (kg)" type="number" inputMode="decimal" step="0.1" min={25} max={400} defaultValue={v?.weightKg} required />
        <Select name="activityLevel" label="How active are you?" options={ActivityLevel.options} labels={ACTIVITY_LABEL} defaultValue={v?.activityLevel ?? "light"} />
      </section>

      <section data-step="1" className={`card grid gap-4 sm:grid-cols-2 ${step === 1 ? "" : "hidden"}`}>
        <Field name="country" label="Country" defaultValue={v?.country ?? "India"} required autoComplete="country-name" />
        <Field name="region" label="State / city" defaultValue={v?.region} placeholder="e.g. Kerala, Kochi" />
        <Select
          name="dietType"
          label="What do you eat?"
          // Faith-based diets are kept out of this first version; an existing choice is still shown.
          options={DietType.options.filter((o) => o in DIET_LABEL || o === v?.dietType)}
          labels={DIET_LABEL}
          defaultValue={v?.dietType ?? "omnivore"}
        />
        <Field name="cuisines" label="Favourite food styles" defaultValue={v?.cuisines.join(", ")} placeholder="e.g. Kerala, South Indian" hint="Separate with commas" />
        <Field name="allergies" label="Allergies" defaultValue={v?.allergies.join(", ")} placeholder="e.g. peanut, shellfish" hint="Separate with commas" />
        <Field name="dislikes" label="Foods you dislike" defaultValue={v?.dislikes.join(", ")} placeholder="e.g. bitter gourd" hint="Separate with commas" />
        <Field name="conditions" label="Health conditions (optional)" defaultValue={v?.conditions.join(", ")} placeholder="e.g. PCOS, thyroid" hint="Separate with commas" />
        <label className="flex items-start gap-3 rounded-xl border border-stone-200 p-3 text-sm sm:col-span-2">
          <input type="checkbox" name="onGlp1" defaultChecked={v?.onGlp1} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
          <span>
            <b>I take a GLP-1 medicine</b> prescribed by my doctor (for example semaglutide, Ozempic, Wegovy, Rybelsus). FitEat
            will raise your protein target and give gentler meal ideas.
          </span>
        </label>
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <Field name="dailyBudget" label="Daily food budget" type="number" inputMode="numeric" step="1" min={1} defaultValue={v?.dailyBudget} placeholder="e.g. 400" hint="Optional: home food + orders" />
          <Field name="currency" label="Currency" defaultValue={v?.currency ?? "INR"} maxLength={3} />
        </div>
      </section>

      <section data-step="2" className={`card grid gap-4 sm:grid-cols-3 ${step === 2 ? "" : "hidden"}`}>
        <Select name="goalType" label="I want to" options={GoalType.options} labels={GOAL_LABEL} defaultValue={v?.goal.type ?? "lose"} />
        <Field name="targetWeightKg" label="Target weight (kg)" type="number" inputMode="decimal" step="0.1" defaultValue={v?.goal.targetWeightKg} />
        <Field name="targetDate" label="By (optional)" type="date" defaultValue={v?.goal.targetDate} />
        <p className="text-sm text-stone-600 sm:col-span-3">
          To keep you safe, FitEat plans at most 1 kg loss or 0.5 kg gain per week, even if your date is sooner. Please talk to
          your doctor before big changes to your diet.
        </p>
      </section>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="flex gap-2">
        {step > 0 && (
          <button type="button" className="btn-secondary" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          // Distinct keys: React must not reuse this DOM node as the submit button, or the
          // same tap that moves to the last step would also submit the form.
          <button key="next" type="button" className="btn flex-1 sm:flex-none" onClick={next}>
            Next
          </button>
        ) : (
          <button key="submit" type="submit" className="btn flex-1 sm:flex-none" disabled={saving}>
            {saving ? "Saving…" : initial ? "Save changes" : "Finish"}
          </button>
        )}
      </div>
    </form>
  );
}

function Field({
  label: text,
  hint,
  defaultValue,
  ...rest
}: {
  name: string;
  label: string;
  hint?: string;
  type?: string;
  step?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  inputMode?: "numeric" | "decimal" | "text";
  autoComplete?: string;
  defaultValue?: string | number;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="label">{text}</span>
      <input className="input" {...rest} defaultValue={defaultValue ?? ""} />
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

function Select(props: { name: string; label: string; options: readonly string[]; labels: Record<string, string>; defaultValue?: string }) {
  return (
    <label className="block">
      <span className="label">{props.label}</span>
      <select className="input" name={props.name} defaultValue={props.defaultValue}>
        {props.options.map((o) => (
          <option key={o} value={o}>
            {props.labels[o] ?? o}
          </option>
        ))}
      </select>
    </label>
  );
}
