import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/auth";
import { createCode, OAuthError, validateAuthorize } from "@/lib/oauth";

/** The user's Allow / Deny choice on FitEat's consent screen. */
export async function POST(req: Request) {
  const form = await req.formData();
  const params = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  let validated;
  try {
    validated = await validateAuthorize(params);
  } catch (err) {
    const msg = err instanceof OAuthError ? err.message : "Something went wrong.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  const { params: p } = validated;
  const target = new URL(p.redirect_uri);
  if (params.decision === "allow") {
    target.searchParams.set("code", await createCode(userId, p));
  } else {
    target.searchParams.set("error", "access_denied");
  }
  if (p.state) target.searchParams.set("state", p.state);
  return NextResponse.redirect(target, 303);
}
