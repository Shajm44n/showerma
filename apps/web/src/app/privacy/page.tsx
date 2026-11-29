import Link from "next/link";

export const metadata = { title: "Privacy notice · FitEat" };

/**
 * Plain-language privacy notice (DPDP Act 2023 style). A DRAFT: have a lawyer review it
 * before public launch, and keep CONSENT_VERSION in lib/authSchemas.ts in step with it.
 */
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-10 text-sm leading-relaxed">
      <Link href="/" className="text-xl font-bold text-brand-700">
        FitEat
      </Link>
      <h1 className="text-2xl font-bold">Privacy notice</h1>
      <p className="text-stone-500">Version 2026-11-29</p>
      <h2 className="text-lg font-semibold">What we collect</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Account: your email and a securely hashed password.</li>
        <li>Profile: age, sex, height, weight, activity, region, diet, allergies, conditions, goal and budget.</li>
        <li>Health information you add: meals and meal photos, weight, activity, and blood report values.</li>
        <li>Chats with the FitEat coach, and food suggestions you or your AI assistant save.</li>
        <li>
          Usage: which screens and features you use, and what you type into them (for example a meal description or a
          question), with emails and phone numbers removed. You can turn this off under Profile → Help improve FitEat.
        </li>
      </ul>
      <h2 className="text-lg font-semibold">Why we use it</h2>
      <p>
        To give you food guidance: calorie and nutrient targets, meal plans, meal estimates, reminders, progress and
        coaching; and, unless you turn it off, so a small FitEat team can see how features are used and fix what is
        confusing or wrong. That team sees a random ID, not your name or email. We do not sell your data and do not show advertising based on it.
      </p>
      <h2 className="text-lg font-semibold">Who processes it</h2>
      <p>
        Our hosting and database providers store it. To read photos and reports and write plans, the relevant text or image
        is sent to an AI model provider; we send only what the task needs. If you connect Claude, Swiggy or Zomato, you
        choose what they can access, and you can disconnect at any time. Family members and doctors see your information
        only if you invite or share with them.
      </p>
      <h2 className="text-lg font-semibold">Your choices and rights</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Download all your data from your Profile page (Download my data).</li>
        <li>Correct your profile and entries at any time.</li>
        <li>
          Delete your account and data: Profile → Delete my account, or see{" "}
          <Link href="/delete-account" className="text-brand-700 underline">
            how to delete your account
          </Link>
          .
        </li>
        <li>Withdraw consent by deleting your account; we stop processing and erase your data.</li>
      </ul>
      <h2 className="text-lg font-semibold">Not medical advice</h2>
      <p>
        FitEat gives AI-assisted food suggestions. It does not diagnose or treat any condition. Please consult your doctor or
        a registered dietitian for medical decisions.
      </p>
      <h2 className="text-lg font-semibold">Contact</h2>
      <p>For privacy questions or complaints, write to the grievance contact listed on our Play Store page.</p>
    </main>
  );
}
