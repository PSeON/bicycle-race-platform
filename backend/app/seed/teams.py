"""Invented teams and riders (PRV-4).

Every team lists its riders in the same order of roles: leader, climber, sprinter, time
trialist, attacker and two helpers.
"""

from dataclasses import dataclass
from typing import NamedTuple


class SeedRider(NamedTuple):
    name: str
    nationality: str
    # At the time of the tour.
    age: int


@dataclass(frozen=True, slots=True, kw_only=True)
class SeedTeam:
    name: str
    code: str
    country: str
    riders: tuple[SeedRider, ...]


SEED_TEAMS = (
    SeedTeam(
        name="Alpenglow Cycling",
        code="ALP",
        country="SUI",
        riders=(
            SeedRider("Luca Ambühler", "SUI", 28),
            SeedRider("Reto Zgraggli", "SUI", 24),
            SeedRider("Nils Oberwald", "SUI", 26),
            SeedRider("Fabio Tschannel", "SUI", 31),
            SeedRider("Mattia Fornasetti", "ITA", 25),
            SeedRider("Jonas Haberlin", "SUI", 22),
            SeedRider("Emil Wyssbrod", "SUI", 33),
        ),
    ),
    SeedTeam(
        name="Andes Unidos",
        code="AND",
        country="COL",
        riders=(
            SeedRider("Mateo Quirama", "COL", 27),
            SeedRider("Esteban Luzardo", "COL", 22),
            SeedRider("Julián Barbosa Rey", "COL", 25),
            SeedRider("Andrés Villamar", "ECU", 30),
            SeedRider("Camilo Ocaranza", "COL", 24),
            SeedRider("Sergio Tabares Gil", "COL", 29),
            SeedRider("Nicolás Pedraza Mora", "COL", 21),
        ),
    ),
    SeedTeam(
        name="Bluewater Racing",
        code="BWR",
        country="GBR",
        riders=(
            SeedRider("Callum Thornbury", "GBR", 29),
            SeedRider("Rhys Pendarow", "GBR", 23),
            SeedRider("Owen Larkfield", "GBR", 27),
            SeedRider("Harris Colquhart", "GBR", 30),
            SeedRider("Declan Moyrath", "IRL", 26),
            SeedRider("Jude Ashcombe", "GBR", 21),
            SeedRider("Toby Wexmoor", "GBR", 32),
        ),
    ),
    SeedTeam(
        name="Cascade Collective",
        code="CAS",
        country="USA",
        riders=(
            SeedRider("Wyatt Hollinger", "USA", 26),
            SeedRider("Mason Delacourt", "CAN", 28),
            SeedRider("Tyler Brockway", "USA", 24),
            SeedRider("Ethan Norquist", "USA", 29),
            SeedRider("Cole Vandermark", "USA", 23),
            SeedRider("Liam Trembley", "CAN", 25),
            SeedRider("Aidan Foxworth", "USA", 34),
        ),
    ),
    SeedTeam(
        name="Cordillera Pro",
        code="COR",
        country="ESP",
        riders=(
            SeedRider("Iker Zubialde", "ESP", 30),
            SeedRider("Álvaro Montesol", "ESP", 26),
            SeedRider("Hugo Barrientos Sanz", "ESP", 23),
            SeedRider("Unai Goikolarra", "ESP", 27),
            SeedRider("Tiago Vilarinho", "POR", 25),
            SeedRider("Marcos Peñalba", "ESP", 31),
            SeedRider("Pau Ferrandell", "ESP", 22),
        ),
    ),
    SeedTeam(
        name="Équipe Rocheverte",
        code="RVT",
        country="FRA",
        riders=(
            SeedRider("Théo Marchandel", "FRA", 24),
            SeedRider("Bastien Courvoisin", "FRA", 29),
            SeedRider("Maxime Delorbe", "FRA", 28),
            SeedRider("Quentin Aubremont", "FRA", 26),
            SeedRider("Loïc Kervadec", "FRA", 31),
            SeedRider("Antoine Vaugrenard", "FRA", 23),
            SeedRider("Jules Pontarlin", "FRA", 20),
        ),
    ),
    SeedTeam(
        name="Kestrel Arden",
        code="KES",
        country="BEL",
        riders=(
            SeedRider("Wout Vandersmissel", "BEL", 27),
            SeedRider("Simon Delhougne", "BEL", 25),
            SeedRider("Jens Claeyskens", "BEL", 29),
            SeedRider("Arne Schoonbrood", "BEL", 28),
            SeedRider("Lars Roelandtse", "BEL", 24),
            SeedRider("Pieter Goossenaerts", "BEL", 32),
            SeedRider("Milan Verhoestrate", "BEL", 21),
        ),
    ),
    SeedTeam(
        name="Nordlys Cycling",
        code="NOR",
        country="NOR",
        riders=(
            SeedRider("Sondre Fjellvang", "NOR", 25),
            SeedRider("Magnus Tveitdal", "NOR", 30),
            SeedRider("Emil Sørbakke", "NOR", 23),
            SeedRider("Kasper Lindegren", "DEN", 28),
            SeedRider("Oskar Hellquist", "SWE", 26),
            SeedRider("Henrik Aasmoen", "NOR", 31),
            SeedRider("Mikkel Damborg", "DEN", 22),
        ),
    ),
    SeedTeam(
        name="Polderwind",
        code="PLD",
        country="NED",
        riders=(
            SeedRider("Daan Hoekzema", "NED", 26),
            SeedRider("Thijs Waterlander", "NED", 24),
            SeedRider("Ruben Kloosterboer", "NED", 30),
            SeedRider("Sven Drenthema", "NED", 27),
            SeedRider("Joris Veldkampen", "NED", 29),
            SeedRider("Bram Oosterwold", "NED", 22),
            SeedRider("Niek Terpsma", "NED", 33),
        ),
    ),
    SeedTeam(
        name="Redgum Cycling",
        code="RGM",
        country="AUS",
        riders=(
            SeedRider("Lachlan Merriwood", "AUS", 28),
            SeedRider("Jarrah Coulthurst", "AUS", 23),
            SeedRider("Angus Pritchley", "AUS", 25),
            SeedRider("Finn Waikare", "NZL", 29),
            SeedRider("Bailey Strathmore", "AUS", 27),
            SeedRider("Cooper Dunvale", "AUS", 21),
            SeedRider("Hamish Orrell", "NZL", 31),
        ),
    ),
    SeedTeam(
        name="Team Falkenstein",
        code="FAL",
        country="GER",
        riders=(
            SeedRider("Moritz Eichelbrunn", "GER", 27),
            SeedRider("Korbinian Laubmeier", "GER", 25),
            SeedRider("Till Hansenbrink", "GER", 28),
            SeedRider("Florian Grabenstein", "GER", 30),
            SeedRider("Jannik Seewald", "GER", 22),
            SeedRider("Stefan Rohrmoser", "AUT", 32),
            SeedRider("Felix Brandlechner", "AUT", 24),
        ),
    ),
    SeedTeam(
        name="Valmora",
        code="VAL",
        country="ITA",
        riders=(
            SeedRider("Davide Santacroce", "ITA", 23),
            SeedRider("Lorenzo Bellandi", "ITA", 28),
            SeedRider("Simone Castelvero", "ITA", 26),
            SeedRider("Pietro Malagoli", "ITA", 31),
            SeedRider("Nicolò Serravalle", "ITA", 25),
            SeedRider("Tommaso Grandelli", "ITA", 29),
            SeedRider("Jakub Wilczarek", "POL", 24),
        ),
    ),
)
