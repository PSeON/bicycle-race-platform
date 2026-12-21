import "./StageForm.scss";
import { useState } from "react";
import { useFetcher, useLocation } from "react-router";
import type {
  ClimbCategory,
  RaceOutput,
  ScoringDefaults,
  StageType,
} from "~shared/apiTypes";
import type { ApiResult } from "~/adminApi";
import { Button } from "~/atoms/Button";
import { Field } from "~/atoms/Field";
import { Icon } from "~/atoms/Icon";
import { IconButton } from "~/atoms/IconButton";
import { Select } from "~/atoms/Select";
import { TextField } from "~/atoms/TextField";
import { ConfirmDialog } from "~/components/ConfirmDialog";
import { DataTable } from "~/components/DataTable";
import { DataTableCell } from "~/components/DataTableCell";
import { DataTableRow } from "~/components/DataTableRow";
import { FormGrid } from "~/components/FormGrid";
import { FormSection } from "~/components/FormSection";
import { stageTypeNames } from "~/labels";
import { EditForm } from "~/components/EditForm";
import { useUser } from "~/session";
import {
  draftFromStage,
  formatList,
  newLocation,
  stageToSave,
  type LocationDraft,
  type StageDraft,
} from "~/stageForm";

const stageTypes: readonly StageType[] = [
  "flat",
  "hilly",
  "mountain",
  "individual time trial",
];
const categories: readonly ClimbCategory[] = ["HC", "1", "2", "3", "4"];

const locationColumns = [
  { label: "Kind", width: "startNumber" },
  { label: "Name" },
  { label: "Km", width: "gap" },
  { label: "Category", width: "gap" },
  { label: "Points by place" },
  { label: "Bonus seconds", width: "time" },
  { label: "Remove", width: "action", isHidden: true },
] as const;

type StageFormProps = {
  readonly race: RaceOutput;
  readonly stage: RaceOutput["stages"][number] | null;
  readonly defaults: ScoringDefaults;
};

/** The day, route and scoring of a stage, with its sprints and climbs. */
export function StageForm({ race, stage, defaults }: StageFormProps) {
  const user = useUser();
  const { search } = useLocation();
  const fetcher = useFetcher<ApiResult<RaceOutput>>();
  const remover = useFetcher<ApiResult<RaceOutput>>();
  const saved = draftFromStage(stage, defaults, race.startDate);
  const [draft, setDraft] = useState(saved);
  const [nextKey, setNextKey] = useState(saved.locations.length);
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());
  const [isRemoving, setIsRemoving] = useState(false);
  const [handled, setHandled] = useState(fetcher.data);
  const isSaving = fetcher.state !== "idle";
  if (!isSaving && fetcher.data !== handled) {
    setHandled(fetcher.data);
    if (fetcher.data?.ok === false) {
      setErrors(new Map(Object.entries(fetcher.data.problem.fields)));
    }
  }
  const problem =
    !isSaving && fetcher.data?.ok === false ? fetcher.data.problem : null;
  const hasChanges = JSON.stringify(draft) !== JSON.stringify(saved);
  const isNew = stage === null;

  function forget(path: string) {
    if (errors.has(path)) {
      const next = new Map(errors);
      next.delete(path);
      setErrors(next);
    }
  }

  function change<Name extends keyof StageDraft>(
    name: Name,
    value: StageDraft[Name],
  ) {
    forget(name);
    setDraft((current) => {
      const next = { ...current, [name]: value };
      // A new type brings its usual points, unless they were changed by hand.
      if (name === "type" && typeof value === "string") {
        const before = formatList(defaults.finishPoints[current.type] ?? []);
        if (current.finishPoints === before) {
          next.finishPoints = formatList(defaults.finishPoints[value] ?? []);
        }
      }
      return next;
    });
  }

  function changeLocation(
    key: number,
    index: number,
    change: Partial<LocationDraft>,
  ) {
    for (const field of Object.keys(change)) {
      forget(`locations.${String(index)}.${field}`);
    }
    setDraft((current) => ({
      ...current,
      locations: current.locations.map((location) => {
        if (location.key !== key) {
          return location;
        }
        const next = { ...location, ...change };
        const usual = (one: LocationDraft) =>
          one.kind === "climb"
            ? formatList(defaults.climbPoints[one.climbCategory] ?? [])
            : formatList(defaults.sprintPoints);
        // The usual points follow the kind and category, unless they were changed by hand.
        if (location.points === usual(location)) {
          if (next.kind === "climb" && next.climbCategory === "") {
            next.climbCategory = "3";
          }
          next.points = usual(next);
          if (next.kind !== location.kind) {
            next.bonuses =
              next.kind === "climb" ? "" : formatList(defaults.sprintBonuses);
          }
        }
        if (next.kind === "sprint") {
          next.climbCategory = "";
        }
        return next;
      }),
    }));
  }

  function save() {
    const result = stageToSave(draft);
    if ("problems" in result) {
      setErrors(result.problems);
      return;
    }
    setErrors(new Map());
    void fetcher.submit(
      isNew ? result.body : { intent: "save", body: result.body },
      {
        method: isNew ? "POST" : "PUT",
        encType: "application/json",
      },
    );
  }

  const text = (
    name: Exclude<keyof StageDraft, "locations" | "type">,
    label: string,
    extra: {
      type?: string;
      hint?: string;
      isCode?: boolean;
      look?: "number";
    } = {},
  ) => (
    <Field label={label} hint={extra.hint} error={errors.get(name)}>
      {(control) => (
        <TextField
          {...control}
          type={extra.type ?? "text"}
          look={extra.look ?? "text"}
          autoComplete="off"
          maxLength={extra.isCode === true ? 3 : undefined}
          value={draft[name]}
          onChange={(event) => {
            const { value } = event.target;
            change(name, extra.isCode === true ? value.toUpperCase() : value);
          }}
        />
      )}
    </Field>
  );
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const title = isNew ? "New stage" : `Stage ${String(stage.number)}`;
  const shownErrors = [...errors.entries()];
  const unplaced = shownErrors
    .filter(
      ([path]) => path === "locations" || !/^(\w+)(\.\d+\.\w+)?$/.test(path),
    )
    .map(([, message]) => message);

  return (
    <EditForm
      problem={
        problem ??
        (errors.size > 0 && !isSaving
          ? { kind: "invalid", message: "", fields: {} }
          : null)
      }
      otherMessages={unplaced}
      hasChanges={hasChanges}
      isSaving={isSaving || remover.state !== "idle"}
      isNew={isNew}
      readOnlyReason={
        user.role === "organiser" ? null : "Only organisers change stages."
      }
      onSave={save}
      onDiscard={() => {
        setDraft(saved);
        setErrors(new Map());
      }}
    >
      <div className="StageForm-top">
        <h2 className="StageForm-title">{title}</h2>
        <Button isSmall look="quiet" to={`..${search}`} relative="path">
          All stages
        </Button>
        <span className="StageForm-spacer" />
        {!isNew &&
          user.role === "organiser" &&
          race.progress === "upcoming" && (
            <Button
              isSmall
              look="danger"
              onClick={() => {
                setIsRemoving(true);
              }}
            >
              Remove stage…
            </Button>
          )}
      </div>
      <FormSection
        title="Day and route"
        description={`Stages are numbered by their start time, which is in your time zone (${zone}).`}
      >
        <FormGrid>
          {text("date", "Day", { type: "date" })}
          {text("startTime", "Start time", {
            type: "time",
            hint: "For a time trial, when the first rider starts.",
          })}
          <Field label="Type" error={errors.get("type")}>
            {(control) => (
              <Select
                id={control.id}
                aria-describedby={control["aria-describedby"]}
                value={draft.type}
                onChange={(event) => {
                  const type = stageTypes.find(
                    (one) => one === event.target.value,
                  );
                  if (type !== undefined) {
                    change("type", type);
                  }
                }}
              >
                {stageTypes.map((type) => (
                  <option key={type} value={type}>
                    {stageTypeNames[type]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {text("distanceKm", "Distance in km", { look: "number" })}
          {text("startCity", "Start")}
          {text("startCountry", "Start country", {
            isCode: true,
            hint: "Three letters, such as SUI.",
          })}
          {text("finishCity", "Finish")}
          {text("finishCountry", "Finish country", {
            isCode: true,
            hint: "Three letters, such as ITA.",
          })}
        </FormGrid>
      </FormSection>
      <FormSection
        title="Finish"
        description="Points for the points classification, and bonus seconds for the general one, from the first place down."
      >
        <FormGrid>
          {text("finishPoints", "Points by place", {
            hint: "Such as 50, 30, 20.",
          })}
          {text("finishBonuses", "Bonus seconds by place", {
            hint: "Such as 10, 6, 4. Time trials have none.",
          })}
        </FormGrid>
      </FormSection>
      <FormSection
        title="Sprints and climbs"
        description="In the order of the route. Points and bonuses start from the usual ones."
        isFlush
      >
        {draft.locations.length > 0 && (
          <DataTable columns={locationColumns}>
            {draft.locations.map((location, index) => {
              const place = `locations.${String(index)}`;
              const error = (field: string) => errors.get(`${place}.${field}`);
              const rowProblem = [
                "kind",
                "name",
                "km",
                "climbCategory",
                "points",
                "bonuses",
              ]
                .map(error)
                .find((message) => message !== undefined);
              const label = (what: string) =>
                `${what}, row ${String(index + 1)}`;
              const field = (
                name: "name" | "km" | "points" | "bonuses",
                what: string,
              ) => (
                <TextField
                  look={name === "km" ? "number" : "text"}
                  autoComplete="off"
                  value={location[name]}
                  isInvalid={error(name) !== undefined}
                  aria-label={label(what)}
                  onChange={(event) => {
                    changeLocation(location.key, index, {
                      [name]: event.target.value,
                    });
                  }}
                />
              );
              return (
                <DataTableRow
                  key={location.key}
                  state={rowProblem === undefined ? "normal" : "invalid"}
                >
                  <DataTableCell>
                    <Select
                      value={location.kind}
                      aria-label={label("Kind")}
                      onChange={(event) => {
                        changeLocation(location.key, index, {
                          kind:
                            event.target.value === "climb" ? "climb" : "sprint",
                        });
                      }}
                    >
                      <option value="sprint">Sprint</option>
                      <option value="climb">Climb</option>
                    </Select>
                  </DataTableCell>
                  <DataTableCell>
                    {field("name", "Name")}
                    {rowProblem !== undefined && (
                      <span className="StageForm-problem">{rowProblem}</span>
                    )}
                  </DataTableCell>
                  <DataTableCell>{field("km", "Km")}</DataTableCell>
                  <DataTableCell>
                    {location.kind === "climb" ? (
                      <Select
                        value={location.climbCategory}
                        aria-label={label("Category")}
                        onChange={(event) => {
                          const category = categories.find(
                            (one) => one === event.target.value,
                          );
                          changeLocation(location.key, index, {
                            climbCategory: category ?? "",
                          });
                        }}
                      >
                        <option value="">–</option>
                        {categories.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <span className="StageForm-none">–</span>
                    )}
                  </DataTableCell>
                  <DataTableCell>
                    {field("points", "Points by place")}
                  </DataTableCell>
                  <DataTableCell>
                    {field("bonuses", "Bonus seconds")}
                  </DataTableCell>
                  <DataTableCell>
                    <IconButton
                      icon="trash"
                      label={label("Remove")}
                      onClick={() => {
                        setDraft((current) => ({
                          ...current,
                          locations: current.locations.filter(
                            (one) => one.key !== location.key,
                          ),
                        }));
                      }}
                    />
                  </DataTableCell>
                </DataTableRow>
              );
            })}
          </DataTable>
        )}
        <div className="StageForm-add">
          {(["sprint", "climb"] as const).map((kind) => (
            <Button
              key={kind}
              isSmall
              onClick={() => {
                setDraft((current) => ({
                  ...current,
                  locations: [
                    ...current.locations,
                    newLocation(kind, nextKey, defaults),
                  ],
                }));
                setNextKey(nextKey + 1);
              }}
            >
              <Icon name="plus" />
              {kind === "sprint" ? "Add sprint" : "Add climb"}
            </Button>
          ))}
        </div>
      </FormSection>
      <ConfirmDialog
        isOpen={isRemoving}
        title={`Remove ${title.toLowerCase()}?`}
        confirmLabel="Remove stage"
        isDanger
        isBusy={remover.state !== "idle"}
        problem={remover.data?.ok === false ? remover.data.problem : null}
        onConfirm={() => {
          void remover.submit(
            { intent: "delete" },
            { method: "PUT", encType: "application/json" },
          );
        }}
        onCancel={() => {
          setIsRemoving(false);
        }}
      >
        <p>
          The stage and its sprints and climbs are removed. Later stages move up
          a number.
        </p>
      </ConfirmDialog>
    </EditForm>
  );
}
