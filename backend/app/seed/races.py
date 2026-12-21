"""Adds the invented races through the services, so they follow the same rules as real ones."""

from collections.abc import Sequence
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from random import Random

from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.data.models import Race, Role
from app.domain import scoring_defaults
from app.domain.race import (
    LocationKind,
    Outcome,
    Penalty,
    RaceFormat,
    StageOutcome,
    StageType,
)
from app.domain.setup import LocationDetails, RaceDetails, StageDetails
from app.seed.courses import (
    CLASSIC_DESCRIPTION,
    CLASSIC_NAME,
    CLASSIC_STAGE,
    FINISHED_TOUR_STAGES,
    OTHER_CLASSIC_NAME,
    OTHER_CLASSIC_STAGE,
    TOUR_NAME,
    TOUR_STAGES,
    SeedPoint,
    SeedStage,
)
from app.seed.performance import (
    Strengths,
    disqualify,
    invent_strengths,
    race_to_sprint,
    race_to_summit,
    ride_stage,
)
from app.seed.teams import SEED_TEAMS
from app.services import results
from app.services.accounts import SignedInUser
from app.services.competitors import (
    RiderDetails,
    TeamDetails,
    create_rider,
    create_team,
)
from app.services.progress import finish_race, finish_stage, start_stage
from app.services.race_setup import create_race, publish_race
from app.services.series import SeriesDetails, create_series
from app.services.stage_setup import create_stage
from app.services.start_lists import RiderEntry, TeamRoster, save_start_list
from app.services.users import set_commissaires

_SUNDAY = 6
_YOUTH_AGE = 25
# Makes every installation show the same races.
_RANDOM_SEED = 17


def has_races(session: Session) -> bool:
    return session.scalar(select(exists(select(Race.id)))) is True


def add_seed_races(
    session: Session,
    *,
    today: date,
    organiser: SignedInUser,
    other_organiser: SignedInUser,
    commissaire: SignedInUser,
) -> None:
    """Add a tour in progress, a classic with its next edition, and a draft.

    The other organiser gets an upcoming classic without a commissaire.
    """
    organisers = (organiser, other_organiser)
    if (
        any(user.role is not Role.ORGANISER for user in organisers)
        or commissaire.role is not Role.COMMISSAIRE
    ):
        message = "Seed data needs two organisers and a commissaire"
        raise ValueError(message)
    _SeedRaces(
        session,
        today=today,
        organiser=organiser,
        other_organiser=other_organiser,
        commissaire=commissaire,
    ).add_all()


class _SeedRaces:
    def __init__(
        self,
        session: Session,
        *,
        today: date,
        organiser: SignedInUser,
        other_organiser: SignedInUser,
        commissaire: SignedInUser,
    ) -> None:
        self._session = session
        self._organiser = organiser
        self._other_organiser = other_organiser
        self._commissaire = commissaire
        # Today is the rest day, so the next stage is always still ahead.
        self._tour_start = today - timedelta(days=FINISHED_TOUR_STAGES)
        self._classic_date = find_last_sunday(today - timedelta(days=40))
        self._setup_day = self._classic_date - timedelta(days=60)
        self._rng = Random(_RANDOM_SEED)  # noqa: S311 - not for security
        self._strengths: list[Strengths] = []

    def add_all(self) -> None:
        rosters = self._add_teams()
        self._add_classics(rosters)
        self._add_tour(rosters)
        self._add_draft()
        self._add_race_of_other_organiser(rosters)

    def _add_teams(self) -> list[TeamRoster]:
        """Create all teams. The first rider of team 3 gets number 31."""
        now = _at(self._setup_day, 9)
        rosters: list[TeamRoster] = []
        for team_number, team in enumerate(SEED_TEAMS, start=1):
            created = create_team(
                self._session,
                details=TeamDetails(
                    name=team.name, code=team.code, country=team.country
                ),
                by=self._organiser,
                now=now,
            )
            entries: list[RiderEntry] = []
            for role, rider in enumerate(team.riders):
                start_number = team_number * 10 + role + 1
                details = RiderDetails(
                    name=rider.name,
                    nationality=rider.nationality,
                    date_of_birth=self._invent_date_of_birth(rider.age),
                )
                rider_id = create_rider(
                    self._session, details=details, by=self._organiser, now=now
                ).id
                entries.append(RiderEntry(rider_id=rider_id, start_number=start_number))
                self._strengths.append(
                    invent_strengths(self._rng, start_number=start_number, role=role)
                )
            rosters.append(TeamRoster(team_id=created.id, riders=tuple(entries)))
        return rosters

    def _invent_date_of_birth(self, age: int) -> date:
        """Return a day on which the rider has the given age at the start of the tour."""
        days_since_birthday = self._rng.randint(1, 364)
        return _add_years(self._tour_start, -age) - timedelta(days=days_since_birthday)

    def _add_classics(self, rosters: Sequence[TeamRoster]) -> None:
        series = create_series(
            self._session,
            details=SeriesDetails(name=CLASSIC_NAME, description=CLASSIC_DESCRIPTION),
            by=self._organiser,
            now=_at(self._setup_day, 10),
        )
        last = self._classic_date
        slug = self._add_race(
            CLASSIC_NAME,
            RaceFormat.CLASSIC,
            start=last,
            stages=(CLASSIC_STAGE,),
            rosters=rosters[:10],
            created=self._setup_day,
            series_id=series.id,
        )
        self._race_stage(slug, 1, CLASSIC_STAGE, last, entered=70, is_confirmed=True)
        finish_race(self._session, slug=slug, by=self._organiser, now=_at(last, 18))

        # The teams that have already accepted an invitation.
        self._add_race(
            CLASSIC_NAME,
            RaceFormat.CLASSIC,
            start=find_next_edition(last),
            stages=(CLASSIC_STAGE,),
            rosters=rosters[:6],
            created=last + timedelta(days=14),
            series_id=series.id,
        )

    def _add_tour(self, rosters: Sequence[TeamRoster]) -> None:
        slug = self._add_race(
            TOUR_NAME,
            RaceFormat.STAGE_RACE,
            start=self._tour_start,
            stages=TOUR_STAGES,
            rosters=rosters,
            created=self._tour_start - timedelta(days=45),
        )
        for number in range(1, FINISHED_TOUR_STAGES + 1):
            stage = TOUR_STAGES[number - 1]
            self._race_stage(
                slug,
                number,
                stage,
                self._tour_start + timedelta(days=stage.day),
                entered=len(self._strengths),
                # The last one is left for trying out the confirmation.
                is_confirmed=number < FINISHED_TOUR_STAGES,
            )

    def _add_draft(self) -> None:
        """Add an unfinished plan for next year, which the public cannot see."""
        start = _add_years(self._tour_start, 1)
        now = _at(self._tour_start - timedelta(days=1), 15)
        race = create_race(
            self._session,
            details=RaceDetails(
                name=f"{TOUR_NAME} {start.year}",
                format=RaceFormat.STAGE_RACE,
                start_date=start,
                end_date=start + timedelta(days=TOUR_STAGES[-1].day),
            ),
            by=self._organiser,
            now=now,
        )
        for stage in TOUR_STAGES[:2]:
            create_stage(
                self._session,
                slug=race.slug,
                details=_describe_stage(stage, start),
                by=self._organiser,
                now=now,
            )

    def _add_race_of_other_organiser(self, rosters: Sequence[TeamRoster]) -> None:
        """Only the last teams take part, so the first organiser can still change the others."""
        self._add_race(
            OTHER_CLASSIC_NAME,
            RaceFormat.CLASSIC,
            start=find_last_sunday(self._tour_start + timedelta(days=90)),
            stages=(OTHER_CLASSIC_STAGE,),
            rosters=rosters[-3:],
            created=self._tour_start - timedelta(days=20),
            by=self._other_organiser,
        )

    def _add_race(
        self,
        name: str,
        race_format: RaceFormat,
        *,
        start: date,
        stages: Sequence[SeedStage],
        rosters: Sequence[TeamRoster],
        created: date,
        series_id: int | None = None,
        by: SignedInUser | None = None,
    ) -> str:
        """Create and publish a race, and return its slug."""
        now = _at(created, 11)
        session, by = self._session, by or self._organiser
        is_tour = race_format is RaceFormat.STAGE_RACE
        slug = create_race(
            session,
            details=RaceDetails(
                name=f"{name} {start.year}",
                format=race_format,
                start_date=start,
                end_date=start + timedelta(days=stages[-1].day),
                series_id=series_id,
                youth_born_on_or_after=(
                    date(start.year - _YOUTH_AGE, 1, 1) if is_tour else None
                ),
            ),
            by=by,
            now=now,
        ).slug
        for stage in stages:
            details = _describe_stage(stage, start)
            create_stage(session, slug=slug, details=details, by=by, now=now)
        save_start_list(session, slug=slug, teams=rosters, by=by, now=now)
        if by is self._organiser:
            set_commissaires(
                session, slug=slug, user_ids=[self._commissaire.id], by=by, now=now
            )
        publish_race(session, slug=slug, by=by, now=_at(created, 16))
        return slug

    def _race_stage(
        self,
        slug: str,
        number: int,
        stage: SeedStage,
        day: date,
        *,
        entered: int,
        is_confirmed: bool,
    ) -> None:
        """Play out one stage, with everything recorded at a believable time."""
        session, commissaire = self._session, self._commissaire
        race = start_stage(
            session,
            slug=slug,
            stage_number=number,
            by=self._organiser,
            now=_at(day, 10),
        )
        recorded = results.get_results(
            session, slug=slug, stage_number=number, user=commissaire
        )
        in_race = set(recorded.riders_in_race)
        riders = [
            rider
            for rider in self._strengths[:entered]
            if rider.start_number in in_race
            and stage.departures.get(rider.start_number) is not Outcome.DID_NOT_START
        ]
        version = recorded.version

        locations = [
            location
            for location in race.stages[number - 1].locations
            if location.kind is not LocationKind.FINISH
        ]
        for index, location in enumerate(locations):
            contest = (
                race_to_sprint
                if location.kind is LocationKind.SPRINT
                else race_to_summit
            )
            # Those who leave later in the stage are no danger here.
            contenders = [r for r in riders if r.start_number not in stage.departures]
            version = results.save_passages(
                session,
                slug=slug,
                stage_number=number,
                location_id=location.id,
                version=version,
                start_numbers=contest(self._rng, contenders, len(location.points)),
                by=commissaire,
                now=_at(day, 11 + index, 20),
            ).version

        outcomes = [
            *ride_stage(
                self._rng,
                stage.type,
                tenths=stage.tenths,
                riders=[r for r in riders if r.start_number not in stage.departures],
            ),
            *(
                StageOutcome(start_number=number, outcome=outcome)
                for number, outcome in stage.departures.items()
            ),
        ]
        version = results.save_finish(
            session,
            slug=slug,
            stage_number=number,
            version=version,
            outcomes=outcomes,
            by=commissaire,
            now=_at(day, 15, 40),
        ).version
        if stage.penalties:
            version = results.save_penalties(
                session,
                slug=slug,
                stage_number=number,
                version=version,
                penalties=[
                    Penalty(
                        start_number=penalty.start_number,
                        type=penalty.type,
                        amount=penalty.amount,
                        reason=penalty.reason,
                    )
                    for penalty in stage.penalties
                ],
                by=commissaire,
                now=_at(day, 16, 5),
            ).version
        finish_stage(
            session,
            slug=slug,
            stage_number=number,
            by=self._organiser,
            now=_at(day, 16, 10),
        )
        if not is_confirmed:
            return
        version = results.confirm_results(
            session,
            slug=slug,
            stage_number=number,
            version=version,
            by=commissaire,
            now=_at(day, 16, 30),
        ).version
        if stage.later_disqualified is not None:
            results.save_finish(
                session,
                slug=slug,
                stage_number=number,
                version=version,
                outcomes=disqualify(outcomes, stage.later_disqualified),
                by=commissaire,
                now=_at(day, 19, 15),
            )


def find_last_sunday(day: date) -> date:
    """Return the same day if it is a Sunday, or else the one before it."""
    return day - timedelta(days=(day.weekday() - _SUNDAY) % 7)


def find_next_edition(last: date) -> date:
    """Return the Sunday closest to the same date next year, but never in another year."""
    same_day = _add_years(last, 1)
    days = (same_day + timedelta(days=shift) for shift in sorted(range(-6, 7), key=abs))
    return next(
        day for day in days if day.weekday() == _SUNDAY and day.year == same_day.year
    )


def _add_years(day: date, years: int) -> date:
    """Return the same date in another year, or 28 February if it does not exist there."""
    try:
        return day.replace(year=day.year + years)
    except ValueError:
        return day.replace(year=day.year + years, day=28)


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute), tzinfo=UTC)


def _describe_stage(stage: SeedStage, race_start: date) -> StageDetails:
    day = race_start + timedelta(days=stage.day)
    is_time_trial = stage.type is StageType.INDIVIDUAL_TIME_TRIAL
    return StageDetails(
        date=day,
        start_time=_at(day, 10),
        start_city=stage.start[0],
        start_country=stage.start[1],
        finish_city=stage.finish[0],
        finish_country=stage.finish[1],
        distance_km=Decimal(stage.tenths) / 10,
        type=stage.type,
        finish_points=scoring_defaults.FINISH_POINTS[stage.type],
        finish_bonuses=() if is_time_trial else scoring_defaults.FINISH_BONUSES,
        locations=tuple(_describe_point(point) for point in stage.points),
    )


def _describe_point(point: SeedPoint) -> LocationDetails:
    km = Decimal(point.tenths) / 10
    if point.category is None:
        return LocationDetails(
            kind=LocationKind.SPRINT,
            name=point.name,
            km=km,
            points=scoring_defaults.SPRINT_POINTS,
            bonuses=scoring_defaults.SPRINT_BONUSES,
        )
    return LocationDetails(
        kind=LocationKind.CLIMB,
        name=point.name,
        km=km,
        climb_category=point.category,
        points=scoring_defaults.CLIMB_POINTS[point.category],
    )
