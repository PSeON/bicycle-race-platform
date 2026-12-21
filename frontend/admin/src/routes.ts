import { redirect, type LoaderFunction, type RouteObject } from "react-router";
import { loadChanges, loadRaceChanges } from "~/changeRoutes";
import { deleteItems } from "~/deletion";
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
import {
  changeRace,
  changeStage,
  createRace,
  createStage,
  loadCompetitors,
  loadScoringDefaults,
  loadSeriesChoices,
  riderActions,
  seriesActions,
  teamActions,
} from "~/setupRoutes";
import { loadUser, signIn, signOut, userRoute } from "~/session";

/** One race, with its tabs. Results are typed in by stage and section. */
const raceRoute: RouteObject = {
  id: raceRouteId,
  path: ":race",
  loader: loadRace,
  action: changeRace,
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
          loader: loadSeriesChoices,
          lazy: {
            Component: () =>
              loadCode(
                async () =>
                  (await import("~/pages/races/[race]/index")).RaceDetailsPage,
              ),
          },
        },
        {
          path: "stages",
          children: [
            {
              index: true,
              lazy: {
                Component: () =>
                  loadCode(
                    async () =>
                      (await import("~/pages/races/[race]/stages/index"))
                        .StagesPage,
                  ),
              },
            },
            {
              path: "new",
              loader: loadScoringDefaults,
              action: createStage,
              lazy: {
                Component: () =>
                  loadCode(
                    async () =>
                      (await import("~/pages/races/[race]/stages/[stage]"))
                        .StagePage,
                  ),
              },
            },
            {
              path: ":stage",
              loader: loadScoringDefaults,
              action: changeStage,
              lazy: {
                Component: () =>
                  loadCode(
                    async () =>
                      (await import("~/pages/races/[race]/stages/[stage]"))
                        .StagePage,
                  ),
              },
            },
          ],
        },
        {
          path: "start-list",
          loader: loadCompetitors,
          lazy: {
            Component: () =>
              loadCode(
                async () =>
                  (await import("~/pages/races/[race]/start-list"))
                    .StartListPage,
              ),
          },
        },
        {
          path: "changes",
          loader: loadRaceChanges,
          lazy: {
            Component: () =>
              loadCode(
                async () =>
                  (await import("~/pages/races/[race]/changes"))
                    .RaceChangesPage,
              ),
          },
        },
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

/** The list of one type, with the pages of its items inside. */
function listRoute(
  kind: EntityKind,
  loader: LoaderFunction,
  layout: NonNullable<RouteObject["lazy"]>,
  newRoute: RouteObject,
  itemRoute: RouteObject,
): RouteObject {
  return {
    id: kind.path,
    path: `/${kind.path}`,
    loader,
    action: deleteItems(kind),
    shouldRevalidate: keepWhileSearching,
    lazy: layout,
    children: [
      {
        ErrorBoundary: RouteProblem,
        children: [newRoute, itemRoute],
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
                {
                  path: "new",
                  loader: loadSeriesChoices,
                  action: createRace,
                  lazy: {
                    Component: () =>
                      loadCode(
                        async () =>
                          (await import("~/pages/races/new")).NewRacePage,
                      ),
                  },
                },
                raceRoute,
              ),
              listRoute(
                series,
                loadSeries,
                {
                  Component: () =>
                    loadCode(
                      async () =>
                        (await import("~/layouts/series/index")).SeriesLayout,
                    ),
                },
                {
                  path: "new",
                  action: seriesActions.create,
                  lazy: {
                    Component: () =>
                      loadCode(
                        async () =>
                          (await import("~/pages/series/[series]")).SeriesPage,
                      ),
                  },
                },
                {
                  path: `:${series.param}`,
                  action: seriesActions.change,
                  lazy: {
                    Component: () =>
                      loadCode(
                        async () =>
                          (await import("~/pages/series/[series]")).SeriesPage,
                      ),
                  },
                },
              ),
              listRoute(
                teams,
                loadTeams,
                {
                  Component: () =>
                    loadCode(
                      async () =>
                        (await import("~/layouts/teams/index")).TeamsLayout,
                    ),
                },
                {
                  path: "new",
                  action: teamActions.create,
                  lazy: {
                    Component: () =>
                      loadCode(
                        async () =>
                          (await import("~/pages/teams/[team]")).TeamPage,
                      ),
                  },
                },
                {
                  path: `:${teams.param}`,
                  action: teamActions.change,
                  lazy: {
                    Component: () =>
                      loadCode(
                        async () =>
                          (await import("~/pages/teams/[team]")).TeamPage,
                      ),
                  },
                },
              ),
              listRoute(
                riders,
                loadRiders,
                {
                  Component: () =>
                    loadCode(
                      async () =>
                        (await import("~/layouts/riders/index")).RidersLayout,
                    ),
                },
                {
                  path: "new",
                  action: riderActions.create,
                  lazy: {
                    Component: () =>
                      loadCode(
                        async () =>
                          (await import("~/pages/riders/[rider]")).RiderPage,
                      ),
                  },
                },
                {
                  path: `:${riders.param}`,
                  action: riderActions.change,
                  lazy: {
                    Component: () =>
                      loadCode(
                        async () =>
                          (await import("~/pages/riders/[rider]")).RiderPage,
                      ),
                  },
                },
              ),
              {
                path: "/changes",
                loader: loadChanges,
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
