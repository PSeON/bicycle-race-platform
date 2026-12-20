"""Usual points and time bonuses, which organisers can change for every stage.

The points follow the scale of the Tour de France, the bonuses UCI articles 2.6.019 to 2.6.021.
"""

from app.domain.race import ClimbCategory, Seconds, StageType

_TOP_15 = (20, 17, 15, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1)

FINISH_POINTS: dict[StageType, tuple[int, ...]] = {
    StageType.FLAT: (50, 30, 20, 18, 16, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2),
    StageType.HILLY: (30, 25, 22, 19, 17, 15, 13, 11, 9, 7, 6, 5, 4, 3, 2),
    StageType.MOUNTAIN: _TOP_15,
    StageType.INDIVIDUAL_TIME_TRIAL: _TOP_15,
}
SPRINT_POINTS = _TOP_15
CLIMB_POINTS: dict[ClimbCategory, tuple[int, ...]] = {
    ClimbCategory.HORS_CATEGORIE: (20, 15, 12, 10, 8, 6, 4, 2),
    ClimbCategory.FIRST: (10, 8, 6, 4, 2, 1),
    ClimbCategory.SECOND: (5, 3, 2, 1),
    ClimbCategory.THIRD: (2, 1),
    ClimbCategory.FOURTH: (1,),
}

# Time trials never have bonuses.
FINISH_BONUSES: tuple[Seconds, ...] = (10, 6, 4)
SPRINT_BONUSES: tuple[Seconds, ...] = (3, 2, 1)
