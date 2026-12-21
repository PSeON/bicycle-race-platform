import { createStore } from "~/store";

/**
 * Each release has its own script files, so a page that stayed open during a release can ask
 * for a file that is gone. Loading the page again gets the new files, but would lose what was
 * typed and not saved yet, so the user decides.
 */
export const reloadQuestion = createStore<PromiseWithResolvers<boolean> | null>(
  null,
);

function askToReload(): Promise<boolean> {
  const question = reloadQuestion.get() ?? Promise.withResolvers<boolean>();
  reloadQuestion.set(question);
  return question.promise;
}

/** Gives the user's answer to the open question. */
export function answerReloadQuestion(shouldReload: boolean): void {
  reloadQuestion.get()?.resolve(shouldReload);
  reloadQuestion.set(null);
}

/**
 * Wraps the loading of a page's code. If it fails, the user is asked whether to reload. Until
 * then, and if they decline, the current page stays as it is.
 */
export function createCodeLoader(
  ask: () => Promise<boolean>,
  reload: () => void,
): <T>(load: () => Promise<T>) => Promise<T> {
  return async (load) => {
    try {
      return await load();
    } catch {
      if (await ask()) {
        reload();
      }
      // Never settles, so the router keeps showing the current page. Following another link
      // starts a new navigation, which tries again.
      return new Promise(() => undefined);
    }
  };
}

export const loadCode = createCodeLoader(askToReload, () => {
  window.location.reload();
});
