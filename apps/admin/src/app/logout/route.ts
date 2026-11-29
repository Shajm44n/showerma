import { logout } from "@/lib/auth";

export async function POST(req: Request) {
  await logout();
  return Response.redirect(new URL("/login", req.url), 303);
}
