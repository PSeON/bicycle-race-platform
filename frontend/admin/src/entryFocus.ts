import { useRef } from "react";

/**
 * Remembers the fields of an entry table by a key such as "3.time", so the keyboard can move
 * between them: Enter to the next field, the arrows to the row above or below.
 */
export function useEntryFocus(): {
  readonly register: (
    key: string,
  ) => (element: HTMLElement | null) => () => void;
  readonly focus: (key: string) => void;
} {
  const fields = useRef(new Map<string, HTMLElement>());
  return {
    register: (key) => (element) => {
      if (element !== null) {
        fields.current.set(key, element);
      }
      return () => {
        fields.current.delete(key);
      };
    },
    focus: (key) => {
      const field = fields.current.get(key);
      field?.focus();
      if (field instanceof HTMLInputElement) {
        field.select();
      }
    },
  };
}
