import type {
  ClimbCategory,
  LocationInput,
  ScoringDefaults,
  StageInput,
  StageOutput,
  StageType,
} from "~shared/apiTypes";

export type LocationDraft = {
  /** A key for the row while it is edited. */
  readonly key: number;
  /** The saved sprint or climb, so its recorded results stay with it. */
  readonly id: number | null;
  readonly kind: "sprint" | "climb";
  readonly name: string;
  readonly km: string;
  readonly climbCategory: ClimbCategory | "";
  readonly points: string;
  readonly bonuses: string;
};

export type StageDraft = {
  readonly date: string;
  /** In the organiser's own time zone, as "10:00". */
  readonly startTime: string;
  readonly startCity: string;
  readonly startCountry: string;
  readonly finishCity: string;
  readonly finishCountry: string;
  readonly distanceKm: string;
  readonly type: StageType;
  readonly finishPoints: string;
  readonly finishBonuses: string;
  readonly locations: readonly LocationDraft[];
};

/** Numbers as people write them in a list: "25, 20, 16". */
export function formatList(numbers: readonly number[]): string {
  return numbers.join(", ");
}

/** A list of whole numbers, or a message. Spaces, commas and semicolons separate them. */
export function parseList(text: string): number[] | string {
  const parts = text.split(/[\s,;]+/).filter((part) => part !== "");
  if (parts.some((part) => !/^\d{1,3}$/.test(part))) {
    return "Type whole numbers separated by commas, such as 25, 20, 16.";
  }
  return parts.map(Number);
}

/** "10:00" in the time zone of the browser, for a moment such as "2027-12-15T09:00:00Z". */
export function toLocalTime(moment: string): string {
  const date = new Date(moment);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The moment of a day and a time in the time zone of the browser. */
export function toMoment(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{1,2}:\d{2}$/.test(time)) {
    return null;
  }
  const [hours = "", minutes = ""] = time.split(":");
  const moment = new Date(`${date}T${hours.padStart(2, "0")}:${minutes}:00`);
  return Number.isNaN(moment.getTime()) ? null : moment.toISOString();
}

export function draftFromStage(
  stage: StageOutput | null,
  defaults: ScoringDefaults,
  firstDay: string,
): StageDraft {
  if (stage === null) {
    return {
      date: firstDay,
      startTime: "12:00",
      startCity: "",
      startCountry: "",
      finishCity: "",
      finishCountry: "",
      distanceKm: "",
      type: "flat",
      finishPoints: formatList(defaults.finishPoints.flat ?? []),
      finishBonuses: formatList(defaults.finishBonuses),
      locations: [],
    };
  }
  return {
    date: stage.date,
    startTime: toLocalTime(stage.startTime),
    startCity: stage.startCity,
    startCountry: stage.startCountry,
    finishCity: stage.finishCity,
    finishCountry: stage.finishCountry,
    distanceKm: String(stage.distanceKm),
    type: stage.type,
    finishPoints: formatList(stage.finishPoints),
    finishBonuses: formatList(stage.finishBonuses),
    locations: stage.locations.map((location, key) => ({
      key,
      id: location.id,
      kind: location.kind === "climb" ? "climb" : "sprint",
      name: location.name,
      km: String(location.km),
      climbCategory: location.climbCategory ?? "",
      points: formatList(location.points),
      bonuses: formatList(location.bonuses),
    })),
  };
}

/** A new sprint or climb with the usual points. */
export function newLocation(
  kind: "sprint" | "climb",
  key: number,
  defaults: ScoringDefaults,
): LocationDraft {
  return {
    key,
    id: null,
    kind,
    name: "",
    km: "",
    climbCategory: kind === "climb" ? "3" : "",
    points: formatList(
      kind === "climb"
        ? (defaults.climbPoints["3"] ?? [])
        : defaults.sprintPoints,
    ),
    bonuses: kind === "climb" ? "" : formatList(defaults.sprintBonuses),
  };
}

/** What to send, or messages by the path of their field. */
export function stageToSave(
  draft: StageDraft,
):
  | { readonly body: StageInput }
  | { readonly problems: ReadonlyMap<string, string> } {
  const problems = new Map<string, string>();
  const list = (path: string, text: string): number[] => {
    const parsed = parseList(text);
    if (typeof parsed === "string") {
      problems.set(path, parsed);
      return [];
    }
    return parsed;
  };
  const required = (path: string, text: string, message: string): string => {
    if (text.trim() === "") {
      problems.set(path, message);
    }
    return text.trim();
  };
  const country = (path: string, text: string): string => {
    const code = text.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
      problems.set(path, "Type the three-letter code, such as FRA.");
    }
    return code;
  };
  const distance = (path: string, text: string): string => {
    const value = text.trim().replace(",", ".");
    if (!/^\d{1,4}(\.\d)?$/.test(value)) {
      problems.set(path, "Type the distance in kilometres, such as 148.6.");
    }
    return value;
  };

  const startTime = toMoment(draft.date, draft.startTime);
  if (startTime === null) {
    problems.set(
      "startTime",
      "Type the time as hours and minutes, such as 10:30.",
    );
  }
  const locations = draft.locations.map((location, index): LocationInput => {
    const place = `locations.${String(index)}`;
    if (location.kind === "climb" && location.climbCategory === "") {
      problems.set(`${place}.climbCategory`, "Choose a category.");
    }
    return {
      ...(location.id !== null && { id: location.id }),
      kind: location.kind,
      name: required(`${place}.name`, location.name, "Name the place."),
      km: distance(`${place}.km`, location.km),
      climbCategory:
        location.kind === "climb" && location.climbCategory !== ""
          ? location.climbCategory
          : null,
      points: list(`${place}.points`, location.points),
      bonuses: list(`${place}.bonuses`, location.bonuses),
    };
  });
  const body: StageInput = {
    date: draft.date,
    startTime: startTime ?? "",
    startCity: required(
      "startCity",
      draft.startCity,
      "Name the town of the start.",
    ),
    startCountry: country("startCountry", draft.startCountry),
    finishCity: required(
      "finishCity",
      draft.finishCity,
      "Name the town of the finish.",
    ),
    finishCountry: country("finishCountry", draft.finishCountry),
    distanceKm: distance("distanceKm", draft.distanceKm),
    type: draft.type,
    finishPoints: list("finishPoints", draft.finishPoints),
    finishBonuses: list("finishBonuses", draft.finishBonuses),
    locations,
  };
  if (draft.date === "") {
    problems.set("date", "Choose the day of the stage.");
  }
  return problems.size > 0 ? { problems } : { body };
}
