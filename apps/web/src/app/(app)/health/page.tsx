import { CONSTRAINT_GUIDANCE } from "@fiteat/core";
import { AiNotice } from "@/components/AiNotice";
import { LabFlags } from "@/components/LabFlags";
import { requireContext } from "@/lib/page";
import { LabUpload } from "./LabUpload";
import { WeightForm } from "./WeightForm";

export default async function HealthPage() {
  const { ctx } = await requireContext();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Health</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="font-semibold">Body</h2>
          <p className="text-sm">
            BMI <b>{ctx.bmi}</b> (<span className="capitalize">{ctx.bmiCategory}</span>) · {ctx.profile.heightCm} cm · {ctx.profile.weightKg} kg
          </p>
          <WeightForm />
        </section>
        <section className="card space-y-3">
          <h2 className="font-semibold">What your blood report means for your food</h2>
          {ctx.labs ? (
            <>
              {ctx.labsTakenOn && <p className="text-xs text-stone-500">Report date: {ctx.labsTakenOn}</p>}
              <LabFlags flags={ctx.labs.flags} showNormal />
              {ctx.labs.constraints.length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {ctx.labs.constraints.map((c) => (
                    <li key={c}>{CONSTRAINT_GUIDANCE[c]}</li>
                  ))}
                </ul>
              )}
              <AiNotice compact />
              {ctx.labs.needsDoctor && (
                <p className="text-sm font-medium text-red-700">Some values need a doctor&apos;s review. Please share this report with your doctor.</p>
              )}
              {ctx.labs.uninterpreted.length > 0 && (
                <p className="text-xs text-stone-500">
                  Not interpreted: {ctx.labs.uninterpreted.map((m) => m.name).join(", ")}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-stone-500">No confirmed report yet.</p>
          )}
        </section>
      </div>
      <section className="card">
        <h2 className="font-semibold">Upload a blood report</h2>
        <p className="mb-3 text-sm text-stone-600">
          A PDF, a photo, or a screenshot. The AI reads the values and you check them before they are used. FitEat gives food
          guidance only; your doctor interprets your results.
        </p>
        <LabUpload />
      </section>
    </div>
  );
}
