/** A time as typed in the finish: a full time, a gap from the winner, or the same time as above. */
export type TimeEntry =
  | { readonly kind: "empty" }
  | { readonly kind: "invalid"; readonly message: string }
  | { readonly kind: "time"; readonly time: ClockTime }
  | { readonly kind: "gap"; readonly seconds: number }
  /** "=", or "=4:12:45" for a rider with their own recorded time but the group's awarded time. */
  | { readonly kind: "same"; readonly time: ClockTime | null };

export type ClockTime = {
  readonly seconds: number;
  readonly hundredths: number | null;
};

const clock = /^(\d{1,3})(?::(\d{1,2}))?(?::(\d{1,2}))?(?:[.,](\d{1,2}))?$/;

/**
 * Reads "4:12:08", "12:08" or "48" as hours, minutes and seconds from the end. Time trials also
 * take hundredths: "28:14.36".
 */
export function parseClock(
  text: string,
  allowHundredths: boolean,
): ClockTime | string {
  const match = clock.exec(text.trim());
  if (match === null) {
    return "Type a time such as 4:12:08.";
  }
  const [, first = "", second, third, fraction] = match;
  const parts = [first, second, third].filter((part) => part !== undefined);
  const numbers = parts.map(Number);
  if (numbers.slice(1).some((part) => part >= 60)) {
    return "Minutes and seconds go up to 59.";
  }
  const seconds = numbers.reduce((total, part) => total * 60 + part, 0);
  if (fraction === undefined) {
    return { seconds, hundredths: null };
  }
  if (!allowHundredths) {
    return "Hundredths are only for individual time trials.";
  }
  return { seconds, hundredths: Number(fraction.padEnd(2, "0")) };
}

export function parseTimeEntry(
  text: string,
  allowHundredths: boolean,
): TimeEntry {
  const trimmed = text.trim();
  if (trimmed === "") {
    return { kind: "empty" };
  }
  if (trimmed.startsWith("=")) {
    const rest = trimmed.slice(1).trim();
    if (rest === "") {
      return { kind: "same", time: null };
    }
    const time = parseClock(rest, allowHundredths);
    return typeof time === "string"
      ? { kind: "invalid", message: time }
      : { kind: "same", time };
  }
  if (trimmed.startsWith("+")) {
    const gap = parseClock(trimmed.slice(1), false);
    return typeof gap === "string"
      ? { kind: "invalid", message: "Type a gap such as +33 or +1:05." }
      : { kind: "gap", seconds: gap.seconds };
  }
  const time = parseClock(trimmed, allowHundredths);
  return typeof time === "string"
    ? { kind: "invalid", message: time }
    : { kind: "time", time };
}

/** Seconds for a time penalty, typed as "20" or "1:00". */
export function parseDuration(text: string): number | null {
  const time = parseClock(text, false);
  return typeof time === "string" ? null : time.seconds;
}
