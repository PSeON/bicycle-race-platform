import { NotFoundError } from "~/notFoundError";

/** Loads one answer of the public API. */
export async function loadFromApi(
  address: string,
  signal: AbortSignal,
): Promise<unknown> {
  const response = await fetch(`/api/public${address}`, { signal });
  if (!response.ok) {
    // Frees the connection, as the content of an error is not used.
    await response.body?.cancel();
  }
  // 422 means that a part of the address has the wrong form, such as "stages/x".
  if (response.status === 404 || response.status === 422) {
    throw new NotFoundError(address);
  }
  if (!response.ok) {
    throw new Error(`The API answered with ${String(response.status)}.`);
  }
  return response.json();
}
