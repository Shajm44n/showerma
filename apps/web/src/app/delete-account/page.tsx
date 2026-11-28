import Link from "next/link";
import { currentUserId } from "@/lib/auth";
import { DeleteAccount } from "@/components/DeleteAccount";

export const dynamic = "force-dynamic";
export const metadata = { title: "Delete your FitEat account" };

/** Public page required by Google Play: how to delete a FitEat account and its data. */
export default async function DeleteAccountPage() {
  const loggedIn = Boolean(await currentUserId());
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-10 text-sm">
      <Link href="/" className="text-xl font-bold text-brand-700">
        FitEat
      </Link>
      <h1 className="text-2xl font-bold">Delete your FitEat account</h1>
      <p>
        Deleting your account permanently removes your profile, meals and photos, weight and activity logs, blood reports,
        meal plans, coach chats, family and group links, connected assistants and delivery logins. This can&apos;t be undone.
      </p>
      <p>You can download a copy of your data first from your Profile page.</p>
      {loggedIn ? (
        <DeleteAccount />
      ) : (
        <p>
          <Link href="/login?next=%2Fdelete-account" className="btn">
            Log in to delete your account
          </Link>
        </p>
      )}
      <p className="text-stone-500">In the app: Profile (person icon) → Delete my account.</p>
    </main>
  );
}
