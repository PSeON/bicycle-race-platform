import { redirect, type LoaderFunctionArgs, type Params } from "react-router";
import type { ChangesOutput } from "~shared/apiTypes";
import { loadFromApi } from "~/adminApi";
import { isSignedIn } from "~/session";

/** The newest entries of the log of everything, or those before the id in "before". */
export function loadChanges({
  request,
}: LoaderFunctionArgs): Promise<ChangesOutput | Response> {
  return loadLog("/changes", request);
}

/** The log of one race, also through "before". */
export function loadRaceChanges({
  request,
  params,
}: LoaderFunctionArgs): Promise<ChangesOutput | Response> {
  return loadLog(`/races/${readRace(params)}/changes`, request);
}

async function loadLog(
  path: string,
  request: Request,
): Promise<ChangesOutput | Response> {
  if (!(await isSignedIn())) {
    return redirect("/sign-in");
  }
  const before = new URL(request.url).searchParams.get("before");
  const query =
    before === null ? "" : `?${new URLSearchParams({ before }).toString()}`;
  return loadFromApi<ChangesOutput>(path + query, request.signal);
}

function readRace(params: Params): string {
  const race = params.race;
  if (race === undefined) {
    throw new Error("The address has no race.");
  }
  return encodeURIComponent(race);
}
