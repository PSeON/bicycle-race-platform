import { redirect, type LoaderFunction, type RouteObject } from "react-router";
import {
  loadRaces,
  loadRiders,
  loadSeries,
  loadTeams,
  races,
  riders,
  series,
  teams,
  type EntityKind,
} from "~/entityKinds";
import { loadCode } from "~/newRelease";
import {
  confirmResults,
  loadRace,
  loadStageResults,
  raceRoute as raceRouteId,
  savePassages,
  saveFinish,
  savePenalties,
  saveWithdrawals,
  stageResultsRoute,
} from "~/resultRoutes";
import { LoadingPage } from "~/pages/LoadingPage";
import { NotFoundPage } from "~/pages/NotFoundPage";
import { RouteProblem } from "~/pages/RouteProblem";
import { keepWhileSearching } from "~/revalidation";
import { loadUser, signIn, signOut, userRoute } from "~/session";

const tabPlaceholder = {
  Component: () =>
    loadCode(
      async () =>
        (await import("~/pages/RaceTabPlaceholderPage")).RaceTabPlaceholderPage,
    ),
};

/** One race, with its tabs. Results are typed in by stage and section. */
const raceRoute: RouteObject = {
  id: raceRouteId,
  path: ":race",
  loader: loadRace,
  lazy: {
    Component: () =>
      loadCode(
        async () => (await import("~/layouts/races/[race]/index")).RaceLayout,
      ),
  },
  children: [
    {
      ErrorBoundary: RouteProblem,
      children: [
        {
          index: true,
          lazy: {
            Component: () =>
              loadCode(
                async () =>
                  (await import("~/pages/races/[race]/index")).RaceDetailsPage,
              ),
          },
        },
        { path: "stages", lazy: tabPlaceholder },
        { path: "start-list", lazy: tabPlaceholder },
        { path: "changes", lazy: tabPlaceholder },
        {
          path: "results",
          children: [
            {
              index: true,
              lazy: {
                Component: () =>
                  loadCode(
                    async () =>
                      (await import("~/pages/races/[race]/results/index"))
                        .ResultsStartPage,
                  ),
              },
            },
            {
              id: stageResultsRoute,
              path: ":stage",
              loader: loadStageResults,
              action: confirmResults,
              lazy: {
                Component: () =>
                  loadCode(
                    async () =>
                      (
                        await import("~/layouts/races/[race]/results/[stage]/index")
                      ).StageResultsLayout,
                  ),
              },
              children: [
                {
                  ErrorBoundary: RouteProblem,
                  children: [
                    {
                      index: true,
                      action: saveFinish,
                      lazy: {
                        Component: () =>
                          loadCode(
                            async () =>
                              (
                                await import("~/pages/races/[race]/results/[stage]/index")
                              ).FinishPage,
                          ),
                      },
                    },
                    {
                      path: "locations/:location",
                      action: savePassages,
                      lazy: {
                        Component: () =>
                          loadCode(
                            async () =>
                              (
                                await import("~/pages/races/[race]/results/[stage]/locations/[location]")
                              ).LocationPage,
                          ),
                      },
                    },
                    {
                      path: "withdrawals",
                      action: saveWithdrawals,
                      lazy: {
                        Component: () =>
                          loadCode(
                            async () =>
                              (
                                await import("~/pages/races/[race]/results/[stage]/withdrawals")
                              ).WithdrawalsPage,
                          ),
                      },
                    },
                    {
                      path: "penalties",
                      action: savePenalties,
                      lazy: {
                        Component: () =>
                          loadCode(
                            async () =>
                              (
                                await import("~/pages/races/[race]/results/[stage]/penalties")
                              ).PenaltiesPage,
                          ),
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

const itemPlaceholder = {
  Component: () =>
    loadCode(
      async () =>
        (await import("~/pages/ItemPlaceholderPage")).ItemPlaceholderPage,
    ),
};

/** The list of one type, with the pages of its items inside. */
function listRoute(
  kind: EntityKind,
  loader: LoaderFunction,
  layout: NonNullable<RouteObject["lazy"]>,
  itemRoute: RouteObject = { path: `:${kind.param}`, lazy: itemPlaceholder },
): RouteObject {
  return {
    path: `/${kind.path}`,
    loader,
    shouldRevalidate: keepWhileSearching,
    lazy: layout,
    children: [
      {
        ErrorBoundary: RouteProblem,
        children: [{ path: "new", lazy: itemPlaceholder }, itemRoute],
      },
    ],
  };
}

export const routes: RouteObject[] = [
  {
    HydrateFallback: LoadingPage,
    ErrorBoundary: RouteProblem,
    children: [
      {
        lazy: {
          Component: () =>
            loadCode(
              async () => (await import("~/layouts/sign-in")).SignInLayout,
            ),
        },
        children: [
          {
            path: "/sign-in",
            action: signIn,
            lazy: {
              Component: () =>
                loadCode(
                  async () => (await import("~/pages/sign-in")).SignInPage,
                ),
            },
          },
        ],
      },
      { path: "/sign-out", action: signOut },
      {
        id: userRoute,
        loader: loadUser,
        shouldRevalidate: keepWhileSearching,
        lazy: {
          Component: () =>
            loadCode(
              async () => (await import("~/layouts/index")).WorkspaceLayout,
            ),
        },
        children: [
          {
            ErrorBoundary: RouteProblem,
            children: [
              { path: "/", loader: () => redirect("/races") },
              listRoute(
                races,
                loadRaces,
                {
                  Component: () =>
                    loadCode(
                      async () =>
                        (await import("~/layouts/races/index")).RacesLayout,
                    ),
                },
                raceRoute,
              ),
              listRoute(series, loadSeries, {
                Component: () =>
                  loadCode(
                    async () =>
                      (await import("~/layouts/series/index")).SeriesLayout,
                  ),
              }),
              listRoute(teams, loadTeams, {
                Component: () =>
                  loadCode(
                    async () =>
                      (await import("~/layouts/teams/index")).TeamsLayout,
                  ),
              }),
              listRoute(riders, loadRiders, {
                Component: () =>
                  loadCode(
                    async () =>
                      (await import("~/layouts/riders/index")).RidersLayout,
                  ),
              }),
              {
                path: "/changes",
                lazy: {
                  Component: () =>
                    loadCode(
                      async () => (await import("~/pages/changes")).ChangesPage,
                    ),
                },
              },
              { path: "*", Component: NotFoundPage },
            ],
          },
        ],
      },
    ],
  },
];
