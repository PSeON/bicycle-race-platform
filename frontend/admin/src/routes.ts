import type { RouteObject } from "react-router";
import { LoadingPage } from "~/pages/LoadingPage";
import { NotFoundPage } from "~/pages/NotFoundPage";
import { RouteProblem } from "~/pages/RouteProblem";
import { loadCode } from "~/newRelease";
import { loadUser, signIn, signOut, userRoute } from "~/session";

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
              {
                path: "/",
                lazy: {
                  Component: () =>
                    loadCode(
                      async () => (await import("~/pages/index")).HomePage,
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
