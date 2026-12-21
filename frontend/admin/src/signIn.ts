import { createStore } from "~/store";

/**
 * Requests that met an expired session wait here until the user signs in again in a dialog.
 * They are then sent again, so nothing typed into the page is lost.
 */
let waiting: PromiseWithResolvers<undefined> | null = null;

/** Whether the sign-in dialog is needed. */
export const signInNeeded = createStore(false);

/** Waits until the user has signed in again, or until the request is cancelled. */
export function waitForSignIn(signal?: AbortSignal): Promise<void> {
  waiting ??= Promise.withResolvers<undefined>();
  signInNeeded.set(true);
  if (signal === undefined) {
    return waiting.promise;
  }
  const { promise } = waiting;
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    signal.addEventListener(
      "abort",
      () => {
        reject(signal.reason as Error);
      },
      { once: true },
    );
    promise.then(() => {
      resolve();
    }, reject);
  });
}

/** Lets the waiting requests continue. */
export function reportSignedIn(): void {
  const done = waiting;
  waiting = null;
  signInNeeded.set(false);
  done?.resolve(undefined);
}
