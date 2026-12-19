import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface User { sessionVersion: number }
  interface Session { identity?: { id: string; version: number; nonce: string } }
}

declare module "next-auth/jwt" {
  interface JWT { sessionVersion?: number; sessionNonce?: string }
}
