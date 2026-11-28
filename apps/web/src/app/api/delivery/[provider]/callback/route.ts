import { jsonError, route } from "@/lib/api";
import { handleOAuthCallback } from "@/lib/delivery/callback";
import { isDeliveryProvider } from "@/lib/delivery/config";

export const GET = route(async (req: Request, { params }: { params: Promise<{ provider: string }> }) => {
  const { provider } = await params;
  if (!isDeliveryProvider(provider)) return jsonError(404, "Unknown delivery app");
  return handleOAuthCallback(req, provider);
});
