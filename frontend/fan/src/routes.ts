import { generatePath, type RouteObject } from "react-router";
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
  function createLoader(address: string): NonNullable<RouteObject["loader"]> {
    return ({ params, request }) =>
      load(generatePath(address, params), request.signal);
  }

  const race = "/races/:race";
  return [
    {
      Component: PageLayout,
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
