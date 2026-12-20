import "./DesignPage.scss";
import { JerseyIcon } from "~/atoms/JerseyIcon";
import { MovementLabel } from "~/atoms/MovementLabel";
import { Notice } from "~/atoms/Notice";
import { PageTitle } from "~/atoms/PageTitle";
import { ProgressLabel } from "~/atoms/ProgressLabel";
import { ResultStatusLabel } from "~/atoms/ResultStatusLabel";
import { StageTypeIcon } from "~/atoms/StageTypeIcon";
import { StartNumber } from "~/atoms/StartNumber";
import { Panel } from "~/components/Panel";
import { SectionColumns } from "~/components/SectionColumns";
import { ColorSwatch } from "~/design/ColorSwatch";
import { classificationNames, stageTypeNames } from "~/labels";
import { PageBand } from "~/sections/PageBand";

const samples = "/design/pages";
const tour = `${samples}/races/tour-of-the-three-lakes-2026`;

const pages = [
  ["Races", samples],
  ["Race in progress", tour],
  ["Finished classic", `${samples}/races/harbour-classic-2026`],
  ["Upcoming classic", `${samples}/races/harbour-classic-2027`],
  ["Stage, provisional", `${tour}/stages/5`],
  ["Stage, corrected", `${tour}/stages/2`],
  ["Stage with penalties", `${tour}/stages/4`],
  ["Individual time trial", `${tour}/stages/3`],
  ["Upcoming stage", `${tour}/stages/6`],
  ["General classification", `${tour}/stages/5/standings/general`],
  ["Points classification", `${tour}/stages/5/standings/points`],
  ["Rider", `${tour}/riders/daan-hoekzema`],
  ["Rider with a penalty", `${tour}/riders/owen-larkfield`],
  ["Rider who abandoned", `${tour}/riders/bram-oosterwold`],
  ["Team", `${tour}/teams/polderwind`],
] as const;

const states = [
  ["Race during a stage", `${samples}/states/live-race`],
  ["Stage in progress", `${samples}/states/live-stage`],
  ["Loading", `${samples}/states/loading`],
  ["No races", `${samples}/states/no-races`],
  ["Updates stopped", `${samples}/states/stopped-updates`],
  ["Error", `${samples}/states/error`],
  ["Not found", `${samples}/states/missing`],
] as const;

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
    title: "Accent, what you can act on or have chosen",
    names: ["accent", "accent-strong", "accent-surface", "accent-fill"],
  },
  {
    title: "Road, the band at the top",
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
      "gained",
      "lost",
    ],
  },
  { title: "Jerseys", names: ["general", "points", "mountains", "youth"] },
] as const;

const kinds = ["general", "points", "mountains", "youth"] as const;
const stageTypes = [
  "flat",
  "hilly",
  "mountain",
  "individual time trial",
] as const;

/** The design system, with links to every page and state. Only in development. */
export function DesignPage() {
  return (
    <main className="DesignPage">
      <PageTitle>Design</PageTitle>
      <PageBand title="Design of the fan app">
        <p>
          Race information first, with the look of the race itself: the road,
          pinned start numbers and the leaders’ jerseys.
        </p>
      </PageBand>
      <SectionColumns isSplit>
        <Panel title="Sample pages">
          <ul className="DesignPage-links">
            {pages.map(([name, address]) => (
              <li key={name}>
                <a className="DesignPage-link" href={address}>
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Sample states">
          <ul className="DesignPage-links">
            {states.map(([name, address]) => (
              <li key={name}>
                <a className="DesignPage-link" href={address}>
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </Panel>
      </SectionColumns>
      <SectionColumns>
        <Panel title="Colours">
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
        </Panel>
      </SectionColumns>
      <SectionColumns isSplit>
        <Panel title="Text">
          <p className="DesignPage-titleSample">Page title</p>
          <h2>Panel title</h2>
          <h3>Title inside a panel</h3>
          <p>
            Body text with <a href="#text">a link</a>, in the font of the
            reader’s device.
          </p>
          <p className="DesignPage-small">
            Small text for teams, dates and distances
          </p>
        </Panel>
        <Panel title="Race and stage progress">
          <div className="DesignPage-row">
            <ProgressLabel progress="upcoming" />
            <ProgressLabel progress="in progress" />
            <ProgressLabel progress="finished" />
            <ProgressLabel progress="cancelled" />
          </div>
          <h3>Result status</h3>
          <div className="DesignPage-row">
            <ResultStatusLabel status="provisional" />
            <ResultStatusLabel status="official" />
            <ResultStatusLabel status="official, corrected" />
          </div>
          <h3>Movement since the previous stage</h3>
          <div className="DesignPage-row">
            <MovementLabel places={5} />
            <MovementLabel places={-3} />
            <MovementLabel places={0} />
            <MovementLabel places={null} />
          </div>
        </Panel>
        <Panel title="Jerseys">
          <ul className="DesignPage-row">
            {kinds.map((kind) => (
              <li key={kind} className="DesignPage-icon">
                <JerseyIcon kind={kind} />
                {classificationNames[kind]}
              </li>
            ))}
          </ul>
          <h3>Stage types</h3>
          <ul className="DesignPage-row">
            {stageTypes.map((type) => (
              <li key={type} className="DesignPage-icon">
                <StageTypeIcon type={type} />
                {stageTypeNames[type]}
              </li>
            ))}
          </ul>
          <h3>Start numbers</h3>
          <div className="DesignPage-row">
            <StartNumber number={61} />
            <StartNumber number={124} />
            <StartNumber number={61} isLarge />
          </div>
        </Panel>
        <Panel title="Notices">
          <Notice title="This stage has not started">
            <p>Results appear here after the finish.</p>
          </Notice>
          <Notice title="This could not be saved" isError>
            <p>Start number 47 is used twice.</p>
          </Notice>
        </Panel>
      </SectionColumns>
    </main>
  );
}
