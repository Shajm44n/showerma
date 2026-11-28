import type { LabMarker, LabMarkerCode, Sex } from "./schemas";

/**
 * Rule-based interpretation of common blood markers into dietary constraints.
 *
 * These are general adult screening thresholds for a nutrition app, NOT a diagnosis.
 * Anything with severity "consult" tells the user to see a doctor. Clinical
 * thresholds should be reviewed by a qualified professional before launch.
 */

export type DietConstraint =
  | "low_gi"
  | "limit_added_sugar"
  | "limit_refined_carbs"
  | "high_fiber"
  | "limit_saturated_fat"
  | "limit_fried_food"
  | "omega3"
  | "vitamin_d_foods"
  | "b12_foods"
  | "iron_rich"
  | "vitamin_c_with_iron"
  | "limit_purines"
  | "limit_alcohol"
  | "moderate_protein"
  | "limit_sodium"
  | "selenium_iodine_balance";

export const CONSTRAINT_GUIDANCE: Record<DietConstraint, string> = {
  low_gi: "Prefer low-glycaemic carbs: millets, whole grains, legumes; pair carbs with protein/fibre.",
  limit_added_sugar: "Avoid sweets, sugary drinks and added sugar.",
  limit_refined_carbs: "Limit white rice, maida/white flour and bakery items; swap for whole grains.",
  high_fiber: "Add fibre: vegetables, dals/beans, oats, whole fruits.",
  limit_saturated_fat: "Limit ghee/butter, red & processed meat, full-fat dairy, coconut-oil-heavy fried dishes.",
  limit_fried_food: "Cut down deep-fried snacks.",
  omega3: "Include omega-3 sources: oily fish, flaxseed, walnuts, chia.",
  vitamin_d_foods: "Include vitamin D sources (oily fish, egg yolk, fortified milk) and safe sun exposure.",
  b12_foods: "Include B12 sources: dairy, eggs, fish, meat, or fortified foods.",
  iron_rich: "Include iron-rich foods: leafy greens, legumes, ragi, dates, meat/fish if eaten.",
  vitamin_c_with_iron: "Pair iron-rich meals with vitamin C (lemon, amla, guava); avoid tea/coffee with meals.",
  limit_purines: "Limit organ meats, red meat, shellfish and sugary drinks; hydrate well.",
  limit_alcohol: "Avoid or limit alcohol.",
  moderate_protein: "Keep protein moderate; do not follow high-protein plans without a doctor's advice.",
  limit_sodium: "Limit salt, pickles, papads and packaged/processed foods.",
  selenium_iodine_balance: "Use iodised salt in normal amounts; include selenium sources (eggs, fish, nuts).",
};

export type FlagStatus = "low" | "normal" | "borderline" | "high";
export type FlagSeverity = "ok" | "watch" | "consult";

export interface LabFlag {
  code: LabMarkerCode;
  name: string;
  value: number;
  unit: string;
  status: FlagStatus;
  severity: FlagSeverity;
  message: string;
  constraints: DietConstraint[];
}

/** Canonical unit per marker after normalisation. */
export const CANONICAL_UNIT: Partial<Record<LabMarkerCode, string>> = {
  hba1c: "%",
  fasting_glucose: "mg/dL",
  total_cholesterol: "mg/dL",
  ldl: "mg/dL",
  hdl: "mg/dL",
  triglycerides: "mg/dL",
  vitamin_d: "ng/mL",
  vitamin_b12: "pg/mL",
  hemoglobin: "g/dL",
  ferritin: "ng/mL",
  tsh: "mIU/L",
  creatinine: "mg/dL",
  uric_acid: "mg/dL",
};

const unitKey = (u: string) => u.toLowerCase().replace(/\s+/g, "").replace("µ", "u").replace("μ", "u");

/**
 * Converts common SI units to the canonical unit. Returns null when the unit is unknown,
 * so callers never interpret a value in the wrong unit.
 */
export function normalizeMarker(m: LabMarker): { value: number; unit: string } | null {
  const target = CANONICAL_UNIT[m.code];
  if (!target) return null;
  const u = unitKey(m.unit);
  if (u === unitKey(target)) return { value: m.value, unit: target };

  const conv: Record<string, Record<string, number>> = {
    fasting_glucose: { "mmol/l": 18.016 },
    total_cholesterol: { "mmol/l": 38.67 },
    ldl: { "mmol/l": 38.67 },
    hdl: { "mmol/l": 38.67 },
    triglycerides: { "mmol/l": 88.57 },
    vitamin_d: { "nmol/l": 1 / 2.496 },
    vitamin_b12: { "pmol/l": 1 / 0.738, "ng/l": 1 },
    hemoglobin: { "g/l": 0.1 },
    ferritin: { "ug/l": 1 },
    tsh: { "uiu/ml": 1, "miu/ml": 1, "uiu/l": 0.001 },
    creatinine: { "umol/l": 1 / 88.42 },
    uric_acid: { "umol/l": 1 / 59.48 },
  };
  // HbA1c in IFCC mmol/mol -> NGSP %
  if (m.code === "hba1c" && u === "mmol/mol") {
    return { value: Math.round((m.value / 10.929 + 2.15) * 10) / 10, unit: "%" };
  }
  const factor = conv[m.code]?.[u];
  if (factor === undefined) return null;
  return { value: roundLab(m.value * factor), unit: target };
}

/** Converted values: whole numbers from 100 up, otherwise one decimal (e.g. 139 mg/dL, 16.0 ng/mL). */
function roundLab(v: number): number {
  return Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10;
}

type Rule = (v: number, sex: Sex) => Omit<LabFlag, "code" | "name" | "value" | "unit"> | null;

const ok = (message = "Within the usual range."): ReturnType<Rule> => ({
  status: "normal",
  severity: "ok",
  message,
  constraints: [],
});

const RULES: Partial<Record<LabMarkerCode, Rule>> = {
  hba1c: (v) => {
    if (v >= 6.5)
      return { status: "high", severity: "consult", message: "In the diabetes range. Please review with your doctor; the plan uses low-GI, low-sugar meals.", constraints: ["low_gi", "limit_added_sugar", "limit_refined_carbs", "high_fiber"] };
    if (v >= 5.7)
      return { status: "borderline", severity: "watch", message: "In the prediabetes range. Diet and weight loss can help bring this down.", constraints: ["low_gi", "limit_added_sugar", "limit_refined_carbs", "high_fiber"] };
    return ok();
  },
  fasting_glucose: (v) => {
    if (v >= 126)
      return { status: "high", severity: "consult", message: "High fasting glucose. Please review with your doctor.", constraints: ["low_gi", "limit_added_sugar", "limit_refined_carbs", "high_fiber"] };
    if (v >= 100)
      return { status: "borderline", severity: "watch", message: "Slightly raised fasting glucose.", constraints: ["low_gi", "limit_added_sugar", "high_fiber"] };
    if (v < 70)
      return { status: "low", severity: "consult", message: "Low fasting glucose. Please check with your doctor.", constraints: [] };
    return ok();
  },
  total_cholesterol: (v) => {
    if (v >= 240) return { status: "high", severity: "watch", message: "High total cholesterol.", constraints: ["limit_saturated_fat", "limit_fried_food", "high_fiber"] };
    if (v >= 200) return { status: "borderline", severity: "watch", message: "Borderline-high total cholesterol.", constraints: ["limit_saturated_fat", "high_fiber"] };
    return ok();
  },
  ldl: (v) => {
    if (v >= 190) return { status: "high", severity: "consult", message: "Very high LDL. Please review with your doctor.", constraints: ["limit_saturated_fat", "limit_fried_food", "high_fiber", "omega3"] };
    if (v >= 130) return { status: "high", severity: "watch", message: "High LDL (\"bad\") cholesterol.", constraints: ["limit_saturated_fat", "limit_fried_food", "high_fiber", "omega3"] };
    if (v >= 100) return { status: "borderline", severity: "watch", message: "LDL above optimal.", constraints: ["limit_saturated_fat", "high_fiber"] };
    return ok();
  },
  hdl: (v, sex) => {
    const low = sex === "female" ? 50 : 40;
    if (v < low) return { status: "low", severity: "watch", message: "Low HDL (\"good\") cholesterol. Activity and healthy fats help.", constraints: ["omega3", "limit_refined_carbs"] };
    return ok();
  },
  triglycerides: (v) => {
    if (v >= 500) return { status: "high", severity: "consult", message: "Very high triglycerides. Please see your doctor.", constraints: ["limit_added_sugar", "limit_refined_carbs", "limit_alcohol", "omega3"] };
    if (v >= 150) return { status: v >= 200 ? "high" : "borderline", severity: "watch", message: "Raised triglycerides.", constraints: ["limit_added_sugar", "limit_refined_carbs", "limit_alcohol", "omega3"] };
    return ok();
  },
  vitamin_d: (v) => {
    if (v < 20) return { status: "low", severity: "watch", message: "Vitamin D deficient. Ask your doctor about supplementation.", constraints: ["vitamin_d_foods"] };
    if (v < 30) return { status: "borderline", severity: "watch", message: "Vitamin D insufficient.", constraints: ["vitamin_d_foods"] };
    if (v > 100) return { status: "high", severity: "consult", message: "Vitamin D very high. Check supplement doses with your doctor.", constraints: [] };
    return ok();
  },
  vitamin_b12: (v) => {
    if (v < 200) return { status: "low", severity: "watch", message: "Low B12. Ask your doctor whether you need a supplement.", constraints: ["b12_foods"] };
    if (v < 300) return { status: "borderline", severity: "watch", message: "B12 on the low side.", constraints: ["b12_foods"] };
    return ok();
  },
  hemoglobin: (v, sex) => {
    const low = sex === "female" ? 12 : 13;
    if (v < 10) return { status: "low", severity: "consult", message: "Low haemoglobin. Please see your doctor.", constraints: ["iron_rich", "vitamin_c_with_iron"] };
    if (v < low) return { status: "low", severity: "watch", message: "Mildly low haemoglobin.", constraints: ["iron_rich", "vitamin_c_with_iron"] };
    return ok();
  },
  ferritin: (v) => {
    if (v < 30) return { status: "low", severity: "watch", message: "Low iron stores.", constraints: ["iron_rich", "vitamin_c_with_iron"] };
    return ok();
  },
  tsh: (v) => {
    if (v > 4.5 || v < 0.4)
      return { status: v > 4.5 ? "high" : "low", severity: "consult", message: "Thyroid (TSH) outside the usual range. Please review with your doctor.", constraints: ["selenium_iodine_balance"] };
    return ok();
  },
  creatinine: (v, sex) => {
    const high = sex === "female" ? 1.1 : 1.35;
    if (v > high) return { status: "high", severity: "consult", message: "Raised creatinine may affect kidney-related diet advice. Please see your doctor before any high-protein plan.", constraints: ["moderate_protein", "limit_sodium"] };
    return ok();
  },
  uric_acid: (v, sex) => {
    const high = sex === "female" ? 6 : 7;
    if (v > high) return { status: "high", severity: "watch", message: "Raised uric acid.", constraints: ["limit_purines", "limit_alcohol", "limit_added_sugar"] };
    return ok();
  },
};

export function interpretMarker(m: LabMarker, sex: Sex): LabFlag | null {
  const rule = RULES[m.code];
  const norm = normalizeMarker(m);
  if (!rule || !norm) return null;
  const r = rule(norm.value, sex);
  if (!r) return null;
  return { code: m.code, name: m.name, value: norm.value, unit: norm.unit, ...r };
}

export interface LabSummary {
  flags: LabFlag[];
  /** Union of all diet constraints, deduplicated, in stable order. */
  constraints: DietConstraint[];
  needsDoctor: boolean;
  /** Markers we could not interpret (unknown marker or unit). */
  uninterpreted: LabMarker[];
}

export function summarizeLabs(markers: LabMarker[], sex: Sex): LabSummary {
  const flags: LabFlag[] = [];
  const uninterpreted: LabMarker[] = [];
  for (const m of markers) {
    const f = interpretMarker(m, sex);
    if (f) flags.push(f);
    else uninterpreted.push(m);
  }
  const order = Object.keys(CONSTRAINT_GUIDANCE) as DietConstraint[];
  const set = new Set(flags.flatMap((f) => f.constraints));
  return {
    flags,
    constraints: order.filter((c) => set.has(c)),
    needsDoctor: flags.some((f) => f.severity === "consult"),
    uninterpreted,
  };
}
