import { DoctorReport } from "@/components/DoctorReport";
import { db } from "@/lib/db";
import { doctorReport } from "@/lib/report";
import { hashToken } from "@/lib/tokens";

export const metadata = { title: "FitEat summary", robots: { index: false, follow: false } };

/** Public, read-only doctor summary behind an unguessable, expiring link. */
export default async function SharedReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = await db.doctorShare.findUnique({ where: { tokenHash: hashToken(token) } });
  const data = share && share.expiresAt > new Date() ? await doctorReport(share.userId) : null;
  return (
    <main className="mx-auto max-w-3xl p-4">
      {data ? (
        <>
          <p className="mb-3 text-xs text-stone-500 print:hidden">Shared by the patient through FitEat. Link expires {share!.expiresAt.toISOString().slice(0, 10)}.</p>
          <DoctorReport data={data} />
        </>
      ) : (
        <p className="rounded-2xl bg-white p-5">This link has expired or was turned off. Ask the patient for a new one.</p>
      )}
    </main>
  );
}
