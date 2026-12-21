import {
  redirect,
  useRouteLoaderData,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router";
import type { UserOutput } from "~shared/apiTypes";
import { callApi } from "~/adminApi";
import { reportSignedIn } from "~/signIn";

/** The id of the route whose loader finds the signed-in user. */
export const userRoute = "user";

/** The signed-in user, for any page inside the workspace. */
export function useUser(): UserOutput {
  const user = useRouteLoaderData<UserOutput>(userRoute);
  if (user === undefined) {
    throw new Error("Only pages inside the workspace know the user.");
  }
  return user;
}

// The latest check of the session, which the loaders of pages inside the workspace wait for.
let sessionCheck: Promise<boolean> = Promise.resolve(true);

/**
 * Whether someone is signed in, once the workspace's loader knows. The loaders of its pages run
 * at the same time, and must not wait for a sign-in dialog that the sign-in page replaces.
 */
export function isSignedIn(): Promise<boolean> {
  return sessionCheck;
}

let sessionRole: Promise<UserOutput["role"] | null> = Promise.resolve(null);

/** The role of the signed-in user, once the workspace's loader knows, or null if signed out. */
export function signedInRole(): Promise<UserOutput["role"] | null> {
  return sessionRole;
}

/** Finds the signed-in user, or sends the browser to the sign-in page and back afterwards. */
export async function loadUser({
  request,
}: LoaderFunctionArgs): Promise<UserOutput | Response> {
  const answer = callApi<UserOutput>("GET", "/session", {
    signal: request.signal,
    whenSignedOut: "report",
  });
  sessionCheck = answer.then(
    (result) => result.ok,
    () => false,
  );
  sessionRole = answer.then(
    (result) => (result.ok ? result.data.role : null),
    () => null,
  );
  const result = await answer;
  if (result.ok) {
    return result.data;
  }
  const { pathname, search } = new URL(request.url);
  const next = pathname.replace(/^\/admin/, "") + search;
  return redirect(`/sign-in?${new URLSearchParams({ next }).toString()}`);
}

export type SignInAnswer =
  | { readonly status: "failed"; readonly message: string }
  | { readonly status: "signedIn" };

/**
 * Signs in from the sign-in page, which then opens the page in "next", or from the dialog of an
 * expired session, which lets the waiting requests continue.
 */
export async function signIn({
  request,
}: ActionFunctionArgs): Promise<SignInAnswer | Response> {
  const form = await request.formData();
  const result = await callApi<UserOutput>("POST", "/session", {
    body: {
      username: readText(form, "username"),
      password: readText(form, "password"),
    },
    signal: request.signal,
    whenSignedOut: "report",
  });
  if (!result.ok) {
    return { status: "failed", message: result.problem.message };
  }
  const next = form.get("next");
  if (typeof next === "string") {
    return redirect(findSafeNext(next));
  }
  // Someone else signed in on this page. It must not keep showing what the previous user saw.
  if (
    result.data.name !== readText(form, "previousName") ||
    result.data.role !== readText(form, "previousRole")
  ) {
    window.location.reload();
  }
  reportSignedIn();
  return { status: "signedIn" };
}

export async function signOut({
  request,
}: ActionFunctionArgs): Promise<Response> {
  await callApi("DELETE", "/session", {
    signal: request.signal,
    whenSignedOut: "report",
  });
  return redirect("/sign-in");
}

/** Returns an address inside this app. Anything else could send the user to another site. */
export function findSafeNext(next: string): string {
  return next.startsWith("/") && !next.startsWith("//") && !next.includes("\\")
    ? next
    : "/";
}

function readText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}
