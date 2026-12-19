import { currentIdentity, currentUser } from "@/server/auth";
import { sessionCsrf } from "@/server/payment-http";

export async function GET() {
  const identity = await currentIdentity();
  const user = await currentUser();
  if (!identity || !user?.verifiedAt) return new Response(null, { status: 401 });
  return Response.json({ token: sessionCsrf(identity) }, { headers: { "Cache-Control": "private, no-store" } });
}
