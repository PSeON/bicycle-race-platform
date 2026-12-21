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
import { LoadingPage } from "~/pages/LoadingPage";
import { NotFoundPage } from "~/pages/NotFoundPage";
import { RouteProblem } from "~/pages/RouteProblem";
import { keepWhileSearching } from "~/revalidation";
import { loadUser, signIn, signOut, userRoute } from "~/session";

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
): RouteObject {
  return {
    path: `/${kind.path}`,
    loader,
    shouldRevalidate: keepWhileSearching,
    lazy: layout,
    children: [
      {
        ErrorBoundary: RouteProblem,
        children: [
          { path: "new", lazy: itemPlaceholder },
          { path: `:${kind.param}`, lazy: itemPlaceholder },
        ],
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
              listRoute(races, loadRaces, {
                Component: () =>
                  loadCode(
                    async () =>
                      (await import("~/layouts/races/index")).RacesLayout,
                  ),
              }),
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
