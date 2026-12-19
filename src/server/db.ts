import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { databaseUrl } from "./config";

const cache = globalThis as typeof globalThis & { eventoraDb?: PrismaClient };

export function database() {
  return cache.eventoraDb ??= new PrismaClient({
    adapter: new PrismaPg({
      connectionString: databaseUrl(process.env.DATABASE_URL),
      max: 3,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
    }),
  });
}
