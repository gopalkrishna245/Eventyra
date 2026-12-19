import { expect, it } from "vitest";
import { databaseUrl } from "../../src/server/config";

it.each([undefined, "", "https://example.org", "postgres://user:secret@remote/db"])(
  "rejects missing or unsafe connections without leaking input", (url) => {
    expect(() => databaseUrl(url)).toThrow(/^Invalid DATABASE_URL\. Check PostgreSQL host, user, database and TLS\.$/);
  },
);

it.each(["postgresql://runtime@localhost/test", "postgres://runtime@remote/db?sslmode=verify-full"])(
  "accepts local or verified TLS connections", (url) => expect(databaseUrl(url)).toBe(url),
);
