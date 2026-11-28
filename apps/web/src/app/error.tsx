"use client";

import { useEffect } from "react";

/** Friendly fallback for unexpected errors (details go to the server log, not the user). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-[80dvh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="text-6xl" aria-hidden>
        🥴
      </div>
      <h1 className="text-2xl font-extrabold">Something went wrong</h1>
      <p className="text-stone-600">Sorry about that. Please try again; if it keeps happening, come back in a few minutes.</p>
      <div className="flex gap-2">
        <button type="button" className="btn" onClick={reset}>
          Try again
        </button>
        <a href="/dashboard" className="btn-secondary">
          Go to Today
        </a>
      </div>
    </main>
  );
}
