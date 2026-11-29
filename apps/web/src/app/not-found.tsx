import Link from "next/link";
import { IconTile, UtensilsIcon } from "@/components/Icons";

export const metadata = { title: "Not found · FitEat" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[80dvh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <IconTile tone="bg-stone-100 text-stone-500" size={72} round><UtensilsIcon size={34} /></IconTile>
      <h1 className="text-2xl font-extrabold">This plate is empty</h1>
      <p className="text-stone-600">We couldn&apos;t find that page. It may have moved, or the link was mistyped.</p>
      <Link href="/dashboard" className="btn">
        Back to Today
      </Link>
    </main>
  );
}
