import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { isConnected } from "@/lib/delivery/client";
import { DeliveryNotConnectedError, InstamartAdapterError, openInstamart } from "@/lib/delivery/instamart";
import { getUserId } from "@/lib/user";

/** Is Instamart connected, and which saved delivery addresses does the user have there? */
export const GET = route(async (req: Request) => {
  const userId = await getUserId();
  if (!(await isConnected(userId, "instamart"))) return NextResponse.json({ connected: false, addresses: [] });
  try {
    const im = await openInstamart(userId, new URL(req.url).origin);
    try {
      return NextResponse.json({ connected: true, addresses: await im.addresses(), needsAddress: im.needsAddress });
    } finally {
      await im.close();
    }
  } catch (err) {
    if (err instanceof DeliveryNotConnectedError) return NextResponse.json({ connected: false, addresses: [], error: err.message });
    if (err instanceof InstamartAdapterError) return NextResponse.json({ connected: true, addresses: [], error: err.message });
    throw err;
  }
});
