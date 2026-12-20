import { expect, it } from "vitest";
import { csv, csvCell, reportRange } from "../../src/lib/reporting";
import { safeReturnPath } from "../../src/lib/return-path";

it("uses inclusive IST dates with UTC end-exclusive boundaries", () => {
  const range = reportRange("2024-01-10", "2024-01-11");
  expect(range.start.toISOString()).toBe("2024-01-09T18:30:00.000Z");
  expect(range.end.toISOString()).toBe("2024-01-11T18:30:00.000Z");
  const fallback = reportRange("2020-01-01", "2025-01-01", new Date("2024-01-11T10:00:00Z"));
  expect(fallback.through).toBe("2024-01-11");
  expect(fallback.from).toBe("2023-12-13");
});

it("neutralizes formulas and quotes comma, quote and newline cells", () => {
  for (const value of ["=SUM(1,2)", "+1", "-1", "@SUM(1)", "  =1", "\t=1"]) {
    expect(csvCell(value).startsWith("\"'")).toBe(true);
  }
  expect(csvCell('Name, "guest"')).toBe('"Name, ""guest"""');
  expect(csv([["Name", "Status"], ["Guest", "Admitted"]])).toBe('"Name","Status"\r\n"Guest","Admitted"\r\n');
});

it("only permits internal application return paths", () => {
  expect(safeReturnPath("/checkout/event?status=held")).toBe("/checkout/event?status=held");
  expect(safeReturnPath("/host")).toBe("/host");
  for (const path of ["//example.org", "https://example.org", "/\\example.org", "/%2f%2fevil.test", "/account/../../login"]) {
    expect(safeReturnPath(path)).toBe("/account");
  }
});
