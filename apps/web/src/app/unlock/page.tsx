import { UnlockForm } from "./UnlockForm";

export default async function UnlockPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  return (
    <main className="mx-auto max-w-sm px-4 py-24">
      <h1 className="text-2xl font-bold text-brand-700">FitEat</h1>
      <p className="mt-2 text-sm text-stone-600">This is a private test version. Enter the passcode to continue.</p>
      <UnlockForm next={safeNext} />
    </main>
  );
}
