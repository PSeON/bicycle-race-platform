import { formatDay, formatMoment } from "~shared/formatting/dates";

/** One value an entry changed: what it was and what it became, as text. */
export type ValueRow = {
  readonly label: string;
  /** Null when there was nothing before, or nothing after. */
  readonly old: string | null;
  readonly new: string | null;
};

/**
 * The values an entry changed, one row for each field. A new or deleted item has values on one
 * side only. Fields that stayed the same are left out.
 */
export function describeValues(
  oldValue: unknown,
  newValue: unknown,
): ValueRow[] {
  if (isEmpty(oldValue) && isEmpty(newValue)) {
    return [];
  }
  const oldFields = isRecord(oldValue) ? oldValue : null;
  const newFields = isRecord(newValue) ? newValue : null;
  if (
    (oldFields === null && !isEmpty(oldValue)) ||
    (newFields === null && !isEmpty(newValue))
  ) {
    return [
      {
        label: "Value",
        old: formatValue(oldValue),
        new: formatValue(newValue),
      },
    ];
  }
  const names = [
    ...new Set([
      ...Object.keys(oldFields ?? {}),
      ...Object.keys(newFields ?? {}),
    ]),
  ];
  return names
    .map((name) => ({
      label: fieldLabel(name),
      old: formatValue(oldFields?.[name]),
      new: formatValue(newFields?.[name]),
    }))
    .filter((row) => row.old !== row.new);
}

/** A field in words: the log stores the names the database uses. */
export function fieldLabel(name: string): string {
  const known = labels[name];
  if (known !== undefined) {
    return known;
  }
  // Keys that are not field names, such as the team names of a start list, stay as they are.
  if (!/^[a-z]+(_[a-z]+)*$/.test(name)) {
    return name;
  }
  const words = name.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A value as text, or null for no value. */
export function formatValue(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      return formatMoment(value);
    }
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatDay(value) : value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return "None";
    }
    const parts = value.map((part) => formatValue(part) ?? "none");
    return parts.join(value.some(isRecord) ? "; " : ", ");
  }
  if (isRecord(value)) {
    return Object.entries(value)
      .map(
        ([name, part]) => `${fieldLabel(name)}: ${formatValue(part) ?? "none"}`,
      )
      .join(", ");
  }
  return JSON.stringify(value);
}

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const labels: Readonly<Record<string, string>> = {
  start_date: "First day",
  end_date: "Last day",
  youth_born_on_or_after: "Youth riders born on or after",
  series_id: "Series",
  is_published: "Published",
  distance_km: "Distance in km",
  start_city: "Start",
  start_country: "Start country",
  finish_city: "Finish",
  finish_country: "Finish country",
  start_time: "Start time",
  finish_points: "Points by place",
  finish_bonuses: "Bonus seconds by place",
  locations: "Sprints and climbs",
  climb_category: "Category",
  points: "Points by place",
  bonuses: "Bonus seconds",
  km: "Km",
  date_of_birth: "Date of birth",
  start_number: "Start number",
};
