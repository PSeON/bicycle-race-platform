import { expect, test, vi } from "vitest";
import { createCodeLoader } from "~/newRelease";

test("loads the code of a page", async () => {
  const ask = vi.fn(() => Promise.resolve(true));
  const loadCode = createCodeLoader(ask, vi.fn());

  await expect(loadCode(() => Promise.resolve("page"))).resolves.toBe("page");
  expect(ask).not.toHaveBeenCalled();
});

test("reloads after a release only if the user agrees", async () => {
  const reload = vi.fn();
  const loadCode = createCodeLoader(() => Promise.resolve(true), reload);

  void loadCode(() => Promise.reject(new Error("Missing file")));

  await vi.waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
});

test("keeps the current page when the user declines", async () => {
  const reload = vi.fn();
  const ask = vi.fn(() => Promise.resolve(false));
  const loadCode = createCodeLoader(ask, reload);
  let isSettled = false;

  void loadCode(() => Promise.reject(new Error("Missing file"))).finally(() => {
    isSettled = true;
  });

  await vi.waitFor(() => {
    expect(ask).toHaveBeenCalledOnce();
  });
  await Promise.resolve();
  expect(reload).not.toHaveBeenCalled();
  expect(isSettled).toBe(false);
});
