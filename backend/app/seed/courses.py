"""The invented races: where they go, and what happens in them."""

from dataclasses import dataclass, field

from app.domain.race import ClimbCategory, Outcome, PenaltyType, StageType


@dataclass(frozen=True, slots=True, kw_only=True)
class SeedPoint:
    """A sprint, or a climb if it has a category. Distances are in tenths of a kilometre."""

    name: str
    tenths: int
    category: ClimbCategory | None = None


@dataclass(frozen=True, slots=True, kw_only=True)
class SeedPenalty:
    start_number: int
    type: PenaltyType
    amount: int
    reason: str


@dataclass(frozen=True, slots=True, kw_only=True)
class SeedStage:
    # Days from the start of the race.
    day: int
    type: StageType
    start: tuple[str, str]
    finish: tuple[str, str]
    tenths: int
    points: tuple[SeedPoint, ...] = ()
    # Riders who leave the race on this stage, by start number.
    departures: dict[int, Outcome] = field(default_factory=dict)
    penalties: tuple[SeedPenalty, ...] = ()
    # A rider disqualified after the results were confirmed.
    later_disqualified: int | None = None


TOUR_NAME = "Tour of the Three Lakes"
# The sixth day is a rest day.
TOUR_STAGES = (
    SeedStage(
        day=0,
        type=StageType.FLAT,
        start=("Konstanz", "GER"),
        finish=("Zürich", "SUI"),
        tenths=1486,
        points=(
            SeedPoint(name="Frauenfeld", tenths=482),
            SeedPoint(name="Iberg", tenths=791, category=ClimbCategory.FOURTH),
            SeedPoint(name="Winterthur", tenths=1124),
        ),
    ),
    SeedStage(
        day=1,
        type=StageType.HILLY,
        start=("Zürich", "SUI"),
        finish=("Luzern", "SUI"),
        tenths=1623,
        points=(
            SeedPoint(name="Albis Pass", tenths=214, category=ClimbCategory.THIRD),
            SeedPoint(name="Zug", tenths=587),
            SeedPoint(name="Raten Pass", tenths=892, category=ClimbCategory.SECOND),
            SeedPoint(name="Michaelskreuz", tenths=1431, category=ClimbCategory.THIRD),
        ),
        departures={86: Outcome.ABANDONED},
        later_disqualified=57,
    ),
    SeedStage(
        day=2,
        type=StageType.INDIVIDUAL_TIME_TRIAL,
        start=("Luzern", "SUI"),
        finish=("Stans", "SUI"),
        tenths=245,
    ),
    SeedStage(
        day=3,
        type=StageType.FLAT,
        start=("Stans", "SUI"),
        finish=("Bern", "SUI"),
        tenths=1718,
        points=(
            SeedPoint(name="Wolhusen", tenths=436),
            SeedPoint(name="Schallenberg", tenths=982, category=ClimbCategory.THIRD),
            SeedPoint(name="Konolfingen", tenths=1395),
        ),
        departures={47: Outcome.DID_NOT_START},
        penalties=(
            SeedPenalty(
                start_number=33,
                type=PenaltyType.POINTS,
                amount=10,
                reason="Irregular sprint",
            ),
            SeedPenalty(
                start_number=45,
                type=PenaltyType.TIME,
                amount=20,
                reason="Sheltering behind a team car",
            ),
        ),
    ),
    SeedStage(
        day=4,
        type=StageType.MOUNTAIN,
        start=("Interlaken", "SUI"),
        finish=("Brig", "SUI"),
        tenths=1324,
        points=(
            SeedPoint(name="Brünig Pass", tenths=318, category=ClimbCategory.SECOND),
            SeedPoint(name="Meiringen", tenths=447),
            SeedPoint(
                name="Grimsel Pass", tenths=783, category=ClimbCategory.HORS_CATEGORIE
            ),
        ),
        departures={
            13: Outcome.OUTSIDE_TIME_LIMIT,
            96: Outcome.ABANDONED,
            113: Outcome.OUTSIDE_TIME_LIMIT,
        },
    ),
    SeedStage(
        day=6,
        type=StageType.HILLY,
        start=("Locarno", "SUI"),
        finish=("Como", "ITA"),
        tenths=1392,
        points=(
            SeedPoint(name="Monte Ceneri", tenths=223, category=ClimbCategory.THIRD),
            SeedPoint(name="Lugano", tenths=468),
            SeedPoint(name="Intelvi Pass", tenths=875, category=ClimbCategory.SECOND),
            SeedPoint(name="Menaggio", tenths=1016),
        ),
    ),
    SeedStage(
        day=7,
        type=StageType.MOUNTAIN,
        start=("Como", "ITA"),
        finish=("Livigno", "ITA"),
        tenths=1782,
        points=(
            SeedPoint(name="Sondrio", tenths=924),
            SeedPoint(name="Teglio", tenths=1087, category=ClimbCategory.SECOND),
            SeedPoint(
                name="Foscagno Pass", tenths=1598, category=ClimbCategory.HORS_CATEGORIE
            ),
            SeedPoint(name="Eira Pass", tenths=1714, category=ClimbCategory.SECOND),
        ),
    ),
    SeedStage(
        day=8,
        type=StageType.FLAT,
        start=("Lecco", "ITA"),
        finish=("Milano", "ITA"),
        tenths=1437,
        points=(
            SeedPoint(name="Colle Brianza", tenths=246, category=ClimbCategory.FOURTH),
            SeedPoint(name="Monza", tenths=1085),
        ),
    ),
)
FINISHED_TOUR_STAGES = 5

OTHER_CLASSIC_NAME = "Forest Hills Classic"
OTHER_CLASSIC_STAGE = SeedStage(
    day=0,
    type=StageType.HILLY,
    start=("Freiburg", "GER"),
    finish=("Colmar", "FRA"),
    tenths=1874,
    points=(
        SeedPoint(name="Breisach", tenths=463),
        SeedPoint(name="Col du Firstplan", tenths=1427, category=ClimbCategory.SECOND),
    ),
)

CLASSIC_NAME = "Harbour Classic"
CLASSIC_DESCRIPTION = (
    "A one-day race along the North Sea coast, held every year on a Sunday."
)
CLASSIC_STAGE = SeedStage(
    day=0,
    type=StageType.HILLY,
    start=("Oostende", "BEL"),
    finish=("Vlissingen", "NED"),
    tenths=2146,
    points=(
        SeedPoint(name="Brugge", tenths=518),
        SeedPoint(name="Kluisberg", tenths=1173, category=ClimbCategory.THIRD),
        SeedPoint(name="Hulst", tenths=1689),
    ),
    departures={24: Outcome.ABANDONED, 71: Outcome.ABANDONED},
)
