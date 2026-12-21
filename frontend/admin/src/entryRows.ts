/** Rows typed one after another, with one empty row at the end that is always ready. */
export type Rows<Row extends { readonly id: number }> = {
  readonly rows: readonly Row[];
  readonly nextId: number;
};

/** Keeps exactly one empty row at the end. Empty rows in the middle stay until removed. */
export function keepOneEmptyRow<Row extends { readonly id: number }>(
  state: Rows<Row>,
  isEmpty: (row: Row) => boolean,
  makeEmpty: (id: number) => Row,
): Rows<Row> {
  const rows = [...state.rows];
  const isEmptyAt = (index: number) => {
    const row = rows.at(index);
    return row !== undefined && isEmpty(row);
  };
  while (isEmptyAt(-1) && isEmptyAt(-2)) {
    rows.pop();
  }
  const last = rows.at(-1);
  if (last !== undefined && isEmpty(last)) {
    return { rows, nextId: state.nextId };
  }
  return { rows: [...rows, makeEmpty(state.nextId)], nextId: state.nextId + 1 };
}

export function updateRow<Row extends { readonly id: number }>(
  rows: readonly Row[],
  id: number,
  change: NoInfer<Partial<Row>>,
): Row[] {
  return rows.map((row) => (row.id === id ? { ...row, ...change } : row));
}

/** Moves a row one place up or down. The empty row at the end stays the last one. */
export function moveRow<Row extends { readonly id: number }>(
  rows: readonly Row[],
  id: number,
  step: -1 | 1,
): Row[] {
  const index = rows.findIndex((row) => row.id === id);
  const target = index + step;
  if (
    index < 0 ||
    target < 0 ||
    target >= rows.length - 1 ||
    index === rows.length - 1
  ) {
    return [...rows];
  }
  const moved = [...rows];
  const [row] = moved.splice(index, 1);
  if (row !== undefined) {
    moved.splice(target, 0, row);
  }
  return moved;
}

export function removeRow<Row extends { readonly id: number }>(
  rows: readonly Row[],
  id: number,
): Row[] {
  return rows.filter((row) => row.id !== id);
}

/** The id that a field error such as "outcomes.3.startNumber" belongs to, and its field. */
export function readErrorPath(
  path: string,
  listName: string,
): { readonly index: number; readonly field: string } | null {
  const match = new RegExp(`^${listName}\\.(\\d+)(?:\\.(\\w+))?$`).exec(path);
  if (match === null) {
    return null;
  }
  return { index: Number(match[1]), field: match[2] ?? "" };
}
