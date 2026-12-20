const storageKey = "reloadedForMissingFile";

/** Long enough for the page to load again, short enough not to block the next release. */
const reloadPause = 10_000;

/**
 * Each release has its own script files, so a page that stayed open during a release can ask
 * for a file that is gone. Vite reports this, and loading the page again gets the new files.
 * It reloads at most once, so a file missing for another reason shows the error page instead
 * of reloading forever.
 */
export function reloadWhenFilesAreMissing(): void {
  window.addEventListener("vite:preloadError", (event) => {
    const now = Date.now();
    const reloadedAt = Number(sessionStorage.getItem(storageKey));
    if (now - reloadedAt < reloadPause) {
      return;
    }
    sessionStorage.setItem(storageKey, String(now));
    event.preventDefault();
    window.location.reload();
  });
}
