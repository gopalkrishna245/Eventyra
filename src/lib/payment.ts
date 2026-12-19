export const paidTermsVersion = "test-paid-v1";
export const holdMinutes = 10;
export const formatINR = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
export function inventoryFilter(now: Date) {
  return { OR: [{ status: "CONFIRMED" as const }, { status: "HELD" as const, expiresAt: { gt: now } }] };
}
