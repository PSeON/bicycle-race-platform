import "./DesignPage.scss";
import { useState } from "react";
import { Button } from "~/atoms/Button";
import { Checkbox } from "~/atoms/Checkbox";
import { Count } from "~/atoms/Count";
import { Field } from "~/atoms/Field";
import { Icon, type IconName } from "~/atoms/Icon";
import { IconButton } from "~/atoms/IconButton";
import { Kbd } from "~/atoms/Kbd";
import { Notice } from "~/atoms/Notice";
import { ProgressLabel } from "~/atoms/ProgressLabel";
import { PublicationLabel } from "~/atoms/PublicationLabel";
import { ResultStatusLabel } from "~/atoms/ResultStatusLabel";
import { Skeleton } from "~/atoms/Skeleton";
import { StartNumber } from "~/atoms/StartNumber";
import { TextField } from "~/atoms/TextField";
import { AppBar } from "~/components/AppBar";
import { Dialog } from "~/components/Dialog";
import { ColorSwatch } from "~/design/ColorSwatch";
import { DesignGroup } from "~/design/DesignGroup";

const colors = [
  {
    title: "Pages",
    names: [
      "page",
      "surface",
      "raised",
      "line",
      "outline",
      "muted",
      "text",
      "link",
      "focus",
    ],
  },
  {
    title: "Accent, what you can act on, have opened or have chosen",
    names: [
      "accent",
      "accent-strong",
      "accent-surface",
      "accent-fill",
      "on-accent",
    ],
  },
  {
    title: "Road, the app bar",
    names: ["road", "road-raised", "road-muted", "road-text", "road-focus"],
  },
  {
    title: "States",
    names: [
      "live",
      "live-surface",
      "provisional",
      "provisional-surface",
      "official",
      "official-surface",
      "corrected",
      "corrected-surface",
      "error",
      "error-surface",
      "danger",
      "danger-strong",
    ],
  },
] as const;

const icons: IconName[] = [
  "flag",
  "series",
  "team",
  "rider",
  "log",
  "plus",
  "search",
  "chevronRight",
  "chevronDown",
  "trash",
  "external",
  "sort",
  "close",
  "check",
  "panel",
  "warning",
  "info",
  "signOut",
  "play",
  "eye",
];

/** The design system of the administration app. Only in development. */
export function DesignPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  return (
    <div className="DesignPage">
      <title>Design · Administration</title>
      <AppBar user={{ name: "Olivia Marsh", role: "organiser" }} />
      <main className="DesignPage-content">
        <h1>Design of the administration app</h1>
        <p>
          A close relative of the fan app, denser and made for the keyboard.{" "}
          <a href="/admin/sign-in">Sign-in page</a>
        </p>

        <DesignGroup title="Colours">
          {colors.map(({ title, names }) => (
            <section key={title} className="DesignPage-group">
              <h3>{title}</h3>
              <ul className="DesignPage-colors">
                {names.map((name) => (
                  <ColorSwatch key={name} name={name} />
                ))}
              </ul>
            </section>
          ))}
        </DesignGroup>

        <DesignGroup title="Text">
          <p className="DesignPage-title">Form title, 24/32</p>
          <h3>Section title, 16/24</h3>
          <p>
            Body text, 14/20, with <a href="#text">a link</a>.
          </p>
          <p className="DesignPage-small">Small text and labels, 12/16</p>
        </DesignGroup>

        <DesignGroup title="Buttons">
          <div className="DesignPage-row">
            <Button look="primary" shortcut="Ctrl+S">
              Save
            </Button>
            <Button>Cancel</Button>
            <Button look="danger">
              <Icon name="trash" />
              Delete 3 items
            </Button>
            <Button look="quiet">
              <Icon name="plus" />
              Add a stage
            </Button>
            <Button disabled>Publish</Button>
            <Button isSmall>Small</Button>
          </div>
          <div className="DesignPage-row">
            <IconButton icon="sort" label="Sort" />
            <IconButton icon="panel" label="Show the list" isActive />
            <IconButton icon="close" label="Close" />
          </div>
        </DesignGroup>

        <DesignGroup title="Fields">
          <div className="DesignPage-fields">
            <Field label="Race name">
              {(control) => (
                <TextField
                  {...control}
                  defaultValue="Tour of the Three Lakes 2026"
                />
              )}
            </Field>
            <Field
              label="Description"
              isOptional
              hint="Shown on the page of the series."
            >
              {(control) => (
                <TextField {...control} placeholder="One or two sentences" />
              )}
            </Field>
            <Field label="Distance" error="The distance must be above zero.">
              {(control) => (
                <TextField {...control} look="number" defaultValue="-4" />
              )}
            </Field>
            <Field
              label="Time"
              hint="h:mm:ss, = for the same time, +33 for a gap"
            >
              {(control) => (
                <TextField {...control} look="entry" defaultValue="4:12:37" />
              )}
            </Field>
          </div>
          <div className="DesignPage-row">
            <Checkbox aria-label="Empty" />
            <Checkbox aria-label="Ticked" defaultChecked />
            <Checkbox aria-label="Some ticked" isMixed />
          </div>
        </DesignGroup>

        <DesignGroup title="Labels and numbers">
          <div className="DesignPage-row">
            <ProgressLabel progress="upcoming" />
            <ProgressLabel progress="in progress" />
            <ProgressLabel progress="finished" />
            <ProgressLabel progress="cancelled" />
          </div>
          <div className="DesignPage-row">
            <ResultStatusLabel status="provisional" />
            <ResultStatusLabel status="official" />
            <ResultStatusLabel status="official, corrected" />
            <PublicationLabel state="draft" />
            <PublicationLabel state="removed" />
          </div>
          <div className="DesignPage-row">
            <StartNumber number={7} />
            <StartNumber number={121} />
            <StartNumber number={45} isRemoved />
            <Kbd>Enter</Kbd>
            <Kbd>Ctrl+S</Kbd>
            <Count value={1206} />
          </div>
          <div className="DesignPage-skeleton">
            <Skeleton />
            <Skeleton />
          </div>
        </DesignGroup>

        <DesignGroup title="Icons">
          <ul className="DesignPage-row">
            {icons.map((name) => (
              <li key={name} className="DesignPage-icon">
                <Icon name={name} />
                {name}
              </li>
            ))}
          </ul>
        </DesignGroup>

        <DesignGroup title="Notices">
          <Notice>
            Results can be recorded once the stage is in progress.
          </Notice>
          <Notice
            kind="warning"
            title="The organiser has not finished this stage yet."
          >
            You can save results now, and confirm them once it is finished.
          </Notice>
          <Notice kind="error" title="The finish was not saved.">
            3 riders have no outcome.
          </Notice>
          <Notice kind="success">Stage 5 results are official.</Notice>
        </DesignGroup>

        <DesignGroup title="Dialog">
          <div className="DesignPage-row">
            <Button
              onClick={() => {
                setIsDialogOpen(true);
              }}
            >
              Open a dialog
            </Button>
          </div>
          <Dialog
            isOpen={isDialogOpen}
            title="Confirm the results of stage 5?"
            onCancel={() => {
              setIsDialogOpen(false);
            }}
            actions={
              <>
                <Button
                  onClick={() => {
                    setIsDialogOpen(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  look="primary"
                  onClick={() => {
                    setIsDialogOpen(false);
                  }}
                >
                  Confirm
                </Button>
              </>
            }
          >
            <p>
              They become official for fans. Later changes are shown as
              corrections.
            </p>
          </Dialog>
        </DesignGroup>
      </main>
    </div>
  );
}
