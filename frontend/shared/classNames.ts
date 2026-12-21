type ClassName = string | false | null | undefined;

/** Joins class names and skips empty values, for modifiers that depend on a condition. */
export function classNames(...names: ClassName[]): string {
  return names.filter(Boolean).join(' ');
}
