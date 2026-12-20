import { createBrowserRouter, type RouteObject } from "react-router";
import { DesignPage } from "~/design/DesignPage";
import { StoppedUpdatesPage } from "~/design/StoppedUpdatesPage";
import {
  createLiveRace,
  createLiveStage,
  loadSample,
} from "~/design/sampleAnswers";
import { LoadingPage } from "~/pages/LoadingPage";
import { RacePage } from "~/pages/races/[race]/index";
import { RacesPage } from "~/pages/index";
import { StagePage } from "~/pages/races/[race]/stages/[stage]/index";
import { createRoutes } from "~/routes";

/** States that the sample data does not reach by itself. */
const states: RouteObject[] = [
  { path: "/states/loading", Component: LoadingPage },
  { path: "/states/no-races", loader: () => [], Component: RacesPage },
  { path: "/states/live-race", loader: createLiveRace, Component: RacePage },
  {
    path: "/states/live-stage",
    loader: createLiveStage,
    Component: StagePage,
  },
  {
    path: "/states/stopped-updates",
    loader: () => loadSample("/races/tour-of-the-three-lakes-2026"),
    Component: StoppedUpdatesPage,
  },
  {
    path: "/states/error",
    Component: LoadingPage,
    loader: () => {
      throw new Error("An example of an unexpected error.");
    },
  },
];

/** Shows the design system at "/design", and the app with sample data below "/design/pages". */
export function createDesignRouter(): ReturnType<typeof createBrowserRouter> {
  const samples = "/design/pages";
  if (window.location.pathname.startsWith(samples)) {
    return createBrowserRouter(createRoutes(loadSample, states), {
      basename: samples,
    });
  }
  return createBrowserRouter([{ path: "/design", Component: DesignPage }]);
}
