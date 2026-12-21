import { useState } from "react";
import type { ApiProblem } from "~/adminApi";

export type FormValues = Readonly<Record<string, string>>;

export type EditForm<Values extends FormValues> = {
  readonly values: Values;
  readonly hasChanges: boolean;
  readonly change: (name: keyof Values & string, value: string) => void;
  /** The message for a field, from the last check or save, until the field is changed. */
  readonly errorFor: (path: string) => string | undefined;
  /** Shows messages found before saving. True when there are none. */
  readonly check: (messages: Readonly<Record<string, string>>) => boolean;
  readonly discard: () => void;
};

/**
 * The typed values of a form of plain fields, compared with the saved ones. Give the form a
 * `key` of the saved version, so it starts again from the saved values after each save.
 */
export function useEditForm<Values extends FormValues>(
  saved: Values,
  problem: ApiProblem | null,
): EditForm<Values> {
  const [values, setValues] = useState(saved);
  const [shownProblem, setShownProblem] = useState(problem);
  const [edited, setEdited] = useState<ReadonlySet<string>>(new Set());
  const [found, setFound] = useState<Readonly<Record<string, string>>>({});
  if (problem !== shownProblem) {
    setShownProblem(problem);
    setEdited(new Set());
    setFound({});
  }
  return {
    values,
    hasChanges: Object.keys(saved).some((name) => values[name] !== saved[name]),
    change: (name, value) => {
      setValues((current) => ({ ...current, [name]: value }));
      setEdited((current) => new Set(current).add(name));
    },
    errorFor: (path) =>
      edited.has(path) ? undefined : (found[path] ?? problem?.fields[path]),
    check: (messages) => {
      setFound(messages);
      setEdited(new Set());
      return Object.keys(messages).length === 0;
    },
    discard: () => {
      setValues(saved);
    },
  };
}

/** The server's messages that belong to none of the given fields. */
export function otherMessages(
  problem: ApiProblem | null,
  fields: readonly string[],
): string[] {
  if (problem?.kind !== "invalid") {
    return [];
  }
  return Object.entries(problem.fields)
    .filter(
      ([path]) =>
        !fields.some((field) => path === field || path.startsWith(`${field}.`)),
    )
    .map(([, message]) => message);
}

/** Messages for the required fields that are still empty. */
export function findMissing(
  values: FormValues,
  required: Readonly<Record<string, string>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(required).filter(
      ([name]) => (values[name] ?? "").trim() === "",
    ),
  );
}
