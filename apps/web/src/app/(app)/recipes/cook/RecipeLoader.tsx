"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { send } from "@/lib/fetcher";

/** Asks the AI for the recipe once, then reloads the page to show it. */
export function RecipeLoader({ request }: { request: Record<string, string | number> }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    send("/api/recipes", request)
      .then(() => router.refresh())
      .catch((err: Error) => setError(err.message));
  }, [request, router]);
  return error ? (
    <p className="card text-sm text-red-700">{error}</p>
  ) : (
    <div className="card animate-pulse space-y-2" role="status">
      <p className="font-medium">Writing a healthy recipe for you…</p>
      <p className="text-sm text-stone-500">This can take up to a minute on free AI models.</p>
    </div>
  );
}
