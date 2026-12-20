function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Formats seconds as a race time: "4:29:59", or "29:13" under an hour. */
export function formatTime(
  seconds: number,
  hundredths?: number | null,
): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest =
    pad(seconds % 60) + (hundredths == null ? "" : `.${pad(hundredths)}`);
  return hours > 0
    ? `${String(hours)}:${pad(minutes)}:${rest}`
    : `${String(minutes)}:${rest}`;
}

/** Formats the time behind the leader. Riders in the leader's group have "+0:00". */
export function formatGap(seconds: number): string {
  return `+${formatTime(seconds)}`;
}
