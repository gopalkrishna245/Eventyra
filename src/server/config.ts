import { z } from "zod";

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ }).refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  if (url.searchParams.getAll("sslmode").length > 1) return false;
  if (url.searchParams.has("ssl") || url.searchParams.has("rejectUnauthorized")) return false;
  return Boolean(url.hostname && url.username && url.pathname.length > 1) &&
    (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      url.searchParams.get("sslmode") === "verify-full");
});

export function databaseUrl(input: unknown) {
  const result = postgresUrl.safeParse(input);
  if (!result.success) throw new Error("Invalid DATABASE_URL. Check PostgreSQL host, user, database and TLS.");
  return result.data;
}
