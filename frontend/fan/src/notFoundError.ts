/** There is nothing at this address, or it is not public. */
export class NotFoundError extends Error {
  override name = "NotFoundError";
}
