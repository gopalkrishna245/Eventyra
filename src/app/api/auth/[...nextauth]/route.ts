import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { authOptions } from "@/server/auth";
import { appOrigin } from "@/server/identity";

async function handler(request: NextRequest, context: { params: Promise<{ nextauth: string[] }> }) {
  if (request.method === "POST" && request.headers.get("origin") !== appOrigin()) {
    return new Response("Forbidden", { status: 403 });
  }
  return NextAuth(authOptions())(request, { params: await context.params });
}

export { handler as GET, handler as POST };
