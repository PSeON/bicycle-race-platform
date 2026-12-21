import type { ShouldRevalidateFunction } from "react-router";

/**
 * Keeps a whole list loaded while only the filter or sort order in the address changes, so
 * typing in the filter does not load tens of thousands of riders again for every letter.
 */
export const keepWhileSearching: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) => {
  const onlySearchChanged =
    currentUrl.pathname === nextUrl.pathname &&
    currentUrl.search !== nextUrl.search;
  return formMethod === undefined && onlySearchChanged
    ? false
    : defaultShouldRevalidate;
};
