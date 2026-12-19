export const termsVersion = "free-v1";
export const attendeeLimit = 6;

export function admissionOpen(now: Date, start: Date, end: Date) {
  return now >= new Date(start.getTime() - 60 * 60_000) && now < end;
}

export function canCancel(now: Date, start: Date, hasCheckIn: boolean) {
  return now < start && !hasCheckIn;
}
