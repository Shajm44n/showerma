import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { currentUserId } from "@/lib/auth";

export const dynamic = "force-dynamic";

const FEATURES = [
  ["Blood-report aware", "Upload your report. FitEat reads markers like HbA1c, cholesterol and vitamin D and adapts your food."],
  ["Regional and local", "Plans use dishes from your region and ingredients you can actually buy."],
  ["Safe goals", "Lose or gain weight at a safe pace, with calorie targets that never go too low."],
  ["Photo meal log", "Snap your meal; FitEat estimates calories and macros and tracks your day."],
  ["A daily companion", "Chat for swaps, encouragement and check-ins from someone who knows your plan."],
];

export default async function Home() {
  const loggedIn = Boolean(await currentUserId());
  return (
    <main className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-4xl font-bold tracking-tight text-brand-700">FitEat</h1>
      <p className="mt-3 text-lg text-stone-700">
        Your personal food companion, built around your body, your blood report and your local food.
      </p>
      <div className="mt-6 flex gap-3">
        {loggedIn ? (
          <Link href="/dashboard" className="btn">
            Go to today
          </Link>
        ) : (
          <>
            <Link href="/signup" className="btn">
              Get started
            </Link>
            <Link href="/login" className="btn-secondary">
              Log in
            </Link>
          </>
        )}
      </div>
      <ul className="mt-12 grid gap-4 sm:grid-cols-2">
        {FEATURES.map(([title, body]) => (
          <li key={title} className="card">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-stone-600">{body}</p>
          </li>
        ))}
      </ul>
      <div className="mt-12">
        <Disclaimer />
      </div>
    </main>
  );
}
