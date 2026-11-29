import { InfoIcon } from "@/components/Icons";
/**
 * Shown next to every AI output. AI estimates and suggestions can be wrong; health decisions
 * need a doctor or registered dietitian.
 */
export function AiNotice({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <p className={`text-xs text-stone-500 ${className}`}>
        AI suggestion, may be inaccurate. Check with your doctor or a registered dietitian for verified advice.
      </p>
    );
  }
  return (
    <div role="note" className={`flex gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900 ${className}`}>
      <InfoIcon size={16} className="mt-0.5 shrink-0" />
      <p>
        <b>These are AI suggestions, not medical advice.</b> Estimates of nutrition, prices and availability can be wrong.
        Please consult your doctor or a registered dietitian for verified information, especially if you have a medical
        condition, are pregnant or take medication.
      </p>
    </div>
  );
}
