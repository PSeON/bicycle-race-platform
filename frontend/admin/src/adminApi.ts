import type { ErrorAnswer } from "~shared/apiTypes";
import { waitForSignIn } from "~/signIn";

/** Messages by the path of their value, such as "teams.0.riders.2.startNumber". */
export type FieldErrors = Readonly<Record<string, string>>;

/** Errors a user can cause. The screen shows them and keeps what was typed. */
export type ApiProblem = {
  readonly kind:
    | "invalid"
    | "conflict"
    | "wrongStatus"
    | "notFound"
    | "forbidden"
    | "notSignedIn"
    | "wrongCredentials"
    | "tooManyAttempts";
  readonly message: string;
  readonly fields: FieldErrors;
};

export type ApiResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly problem: ApiProblem };

const problemKinds: Readonly<Record<string, ApiProblem["kind"]>> = {
  invalid_input: "invalid",
  version_conflict: "conflict",
  wrong_status: "wrongStatus",
  not_found: "notFound",
  forbidden: "forbidden",
  not_signed_in: "notSignedIn",
  wrong_credentials: "wrongCredentials",
  too_many_attempts: "tooManyAttempts",
};

/** An answer the app cannot handle, such as a server error. The route's error page shows it. */
export class UnexpectedAnswerError extends Error {}

/** A problem that a loader cannot show in a form, such as a race that does not exist. */
export class ApiProblemError extends Error {
  readonly problem: ApiProblem;

  constructor(problem: ApiProblem) {
    super(problem.message);
    this.problem = problem;
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type CallOptions = {
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  /**
   * By default, a request that meets an expired session waits until the user signs in again
   * and is then sent again. "report" returns the problem instead, for signing in itself.
   */
  readonly whenSignedOut?: "ask" | "report";
};

/** Calls the administration API. Expected errors are returned, unexpected ones thrown. */
export async function callApi<T>(
  method: Method,
  path: string,
  { body, signal, whenSignedOut = "ask" }: CallOptions = {},
): Promise<ApiResult<T>> {
  for (;;) {
    const response = await fetch(`/api/admin${path}`, {
      method,
      ...(signal && { signal }),
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
    if (response.ok) {
      const data: unknown =
        response.status === 204 ? undefined : await response.json();
      // The API types are generated from the code that sends this answer.
      return { ok: true, data: data as T };
    }
    const answer = await readError(response);
    const kind = problemKinds[answer.code];
    if (kind === undefined) {
      throw new UnexpectedAnswerError(answer.message);
    }
    if (kind === "notSignedIn" && whenSignedOut === "ask") {
      await waitForSignIn(signal);
      continue;
    }
    return {
      ok: false,
      problem: {
        kind,
        message: answer.message,
        fields: Object.fromEntries(
          answer.fields.map((field) => [field.path, field.message]),
        ),
      },
    };
  }
}

/** Loads data for a route loader. Problems become errors for the route's error page. */
export async function loadFromApi<T>(
  path: string,
  signal: AbortSignal,
): Promise<T> {
  const result = await callApi<T>("GET", path, { signal });
  if (!result.ok) {
    throw new ApiProblemError(result.problem);
  }
  return result.data;
}

async function readError(response: Response): Promise<ErrorAnswer> {
  const fallback = `The server answered with ${String(response.status)}.`;
  try {
    const answer: unknown = await response.json();
    if (isErrorAnswer(answer)) {
      return answer;
    }
  } catch {
    // Not JSON, for example a page of the gateway. The fallback says what happened.
  }
  return { code: "unexpected", message: fallback, fields: [] };
}

function isErrorAnswer(answer: unknown): answer is ErrorAnswer {
  return (
    typeof answer === "object" &&
    answer !== null &&
    "code" in answer &&
    typeof answer.code === "string" &&
    "message" in answer &&
    typeof answer.message === "string" &&
    "fields" in answer &&
    Array.isArray(answer.fields)
  );
}
