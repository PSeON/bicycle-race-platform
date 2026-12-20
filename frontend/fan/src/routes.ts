import { createElement } from "react";
import { generatePath, type RouteObject } from "react-router";
import { NotFoundError } from "~/notFoundError";
import { LoadingPage } from "~/pages/LoadingPage";
import { NotFoundPage } from "~/pages/NotFoundPage";
import { PageLayout } from "~/layouts/index";
import { RouteProblem } from "~/pages/RouteProblem";

/** Loads the data of a page. Its address is the same in the API. */
export type Load = (address: string, signal: AbortSignal) => Promise<unknown>;

export function createRoutes(
  load: Load,
  extraPages: readonly RouteObject[] = [],
): RouteObject[] {
  // The answer of the page on screen, for when loading it again fails.
  let shown: { readonly address: string; readonly answer: unknown } | null =
    null;

  function createLoader(address: string): NonNullable<RouteObject["loader"]> {
    return async ({ params, request }) => {
      const path = generatePath(address, params);
      try {
        const answer = await load(path, request.signal);
        shown = { address: path, answer };
        return answer;
      } catch (error) {
        // Live updates load the page on screen again. If that fails, the page keeps its
        // data and says how old it is (UI-7), instead of being replaced by an error.
        if (shown?.address === path && !(error instanceof NotFoundError)) {
          return shown.answer;
        }
        throw error;
      }
    };
  }

  const race = "/races/:race";
  return [
    {
      element: createElement(PageLayout, { load }),
      HydrateFallback: LoadingPage,
      children: [
        {
          ErrorBoundary: RouteProblem,
          children: [
            {
              path: "/",
              loader: createLoader("/races"),
              lazy: {
                Component: async () =>
                  (await import("~/pages/index")).RacesPage,
              },
            },
            {
              path: race,
              loader: createLoader(race),
              lazy: {
                Component: async () =>
                  (await import("~/pages/races/[race]/index")).RacePage,
              },
            },
            {
              path: `${race}/stages/:stage`,
              loader: createLoader(`${race}/stages/:stage`),
              lazy: {
                Component: async () =>
                  (await import("~/pages/races/[race]/stages/[stage]/index"))
                    .StagePage,
              },
            },
            {
              path: `${race}/stages/:stage/standings/:kind`,
              loader: createLoader(`${race}/stages/:stage/standings/:kind`),
              lazy: {
                Component: async () =>
                  (
                    await import("~/pages/races/[race]/stages/[stage]/standings/[kind]")
                  ).StandingsPage,
              },
            },
            {
              path: `${race}/riders/:rider`,
              loader: createLoader(`${race}/riders/:rider`),
              lazy: {
                Component: async () =>
                  (await import("~/pages/races/[race]/riders/[rider]"))
                    .RiderPage,
              },
            },
            {
              path: `${race}/teams/:team`,
              loader: createLoader(`${race}/teams/:team`),
              lazy: {
                Component: async () =>
                  (await import("~/pages/races/[race]/teams/[team]")).TeamPage,
              },
            },
            ...extraPages,
            { path: "*", Component: NotFoundPage },
          ],
        },
      ],
    },
  ];
}
