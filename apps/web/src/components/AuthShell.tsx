import { Disclaimer } from "./Disclaimer";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <div className="text-3xl font-bold text-brand-700">FitEat</div>
        <h1 className="mt-4 text-xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-stone-600">{subtitle}</p>
      </div>
      <div className="card">{children}</div>
      <div className="mt-8">
        <Disclaimer />
      </div>
    </main>
  );
}
