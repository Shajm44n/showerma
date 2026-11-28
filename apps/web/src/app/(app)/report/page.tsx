import { redirect } from "next/navigation";
import { DoctorReport } from "@/components/DoctorReport";
import { db } from "@/lib/db";
import { requireUserId } from "@/lib/page";
import { doctorReport } from "@/lib/report";
import { ReportActions } from "./ReportActions";

export const metadata = { title: "Doctor summary · FitEat" };

export default async function ReportPage() {
  const userId = await requireUserId();
  const [data, active] = await Promise.all([doctorReport(userId), db.doctorShare.count({ where: { userId, expiresAt: { gt: new Date() } } })]);
  if (!data) redirect("/onboarding");
  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold">Share with my doctor</h1>
        <p className="text-sm text-stone-600">A one-page summary of your last 7 days, weight and blood results. Print it or send a private link.</p>
      </div>
      <ReportActions activeLinks={active} />
      <DoctorReport data={data} />
    </div>
  );
}
