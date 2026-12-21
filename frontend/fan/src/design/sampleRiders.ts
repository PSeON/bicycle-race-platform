import type { RiderLink } from '~shared/apiTypes';

// The first digits of a start number are the number of the team.
const teams: Record<number, readonly [name: string, code: string]> = {
  1: ['Alpenglow Cycling', 'ALP'],
  2: ['Andes Unidos', 'AND'],
  3: ['Bluewater Racing', 'BWR'],
  4: ['Cascade Collective', 'CAS'],
  5: ['Cordillera Pro', 'COR'],
  6: ['Équipe Rocheverte', 'RVT'],
  7: ['Kestrel Arden', 'KES'],
  8: ['Nordlys Cycling', 'NOR'],
  9: ['Polderwind', 'PLD'],
  10: ['Redgum Cycling', 'RGM'],
  11: ['Team Falkenstein', 'FAL'],
  12: ['Valmora', 'VAL'],
};

const riders: Record<number, readonly [name: string, nationality: string]> = {
  11: ['Luca Ambühler', 'SUI'],
  12: ['Reto Zgraggli', 'SUI'],
  13: ['Nils Oberwald', 'SUI'],
  15: ['Mattia Fornasetti', 'ITA'],
  21: ['Mateo Quirama', 'COL'],
  22: ['Esteban Luzardo', 'COL'],
  23: ['Julián Barbosa Rey', 'COL'],
  24: ['Andrés Villamar', 'ECU'],
  31: ['Callum Thornbury', 'GBR'],
  32: ['Rhys Pendarow', 'GBR'],
  33: ['Owen Larkfield', 'GBR'],
  34: ['Harris Colquhart', 'GBR'],
  41: ['Wyatt Hollinger', 'USA'],
  42: ['Mason Delacourt', 'CAN'],
  43: ['Tyler Brockway', 'USA'],
  45: ['Cole Vandermark', 'USA'],
  47: ['Aidan Foxworth', 'USA'],
  51: ['Iker Zubialde', 'ESP'],
  52: ['Álvaro Montesol', 'ESP'],
  53: ['Hugo Barrientos Sanz', 'ESP'],
  57: ['Pau Ferrandell', 'ESP'],
  61: ['Théo Marchandel', 'FRA'],
  62: ['Bastien Courvoisin', 'FRA'],
  63: ['Maxime Delorbe', 'FRA'],
  64: ['Quentin Aubremont', 'FRA'],
  65: ['Loïc Kervadec', 'FRA'],
  71: ['Wout Vandersmissel', 'BEL'],
  72: ['Simon Delhougne', 'BEL'],
  73: ['Jens Claeyskens', 'BEL'],
  74: ['Arne Schoonbrood', 'BEL'],
  75: ['Lars Roelandtse', 'BEL'],
  81: ['Sondre Fjellvang', 'NOR'],
  83: ['Emil Sørbakke', 'NOR'],
  85: ['Oskar Hellquist', 'SWE'],
  86: ['Henrik Aasmoen', 'NOR'],
  91: ['Daan Hoekzema', 'NED'],
  92: ['Thijs Waterlander', 'NED'],
  93: ['Ruben Kloosterboer', 'NED'],
  94: ['Sven Drenthema', 'NED'],
  95: ['Joris Veldkampen', 'NED'],
  96: ['Bram Oosterwold', 'NED'],
  97: ['Niek Terpsma', 'NED'],
  101: ['Lachlan Merriwood', 'AUS'],
  102: ['Jarrah Coulthurst', 'AUS'],
  103: ['Angus Pritchley', 'AUS'],
  105: ['Bailey Strathmore', 'AUS'],
  111: ['Moritz Eichelbrunn', 'GER'],
  112: ['Korbinian Laubmeier', 'GER'],
  113: ['Till Hansenbrink', 'GER'],
  114: ['Florian Grabenstein', 'GER'],
  115: ['Jannik Seewald', 'GER'],
  121: ['Davide Santacroce', 'ITA'],
  122: ['Lorenzo Bellandi', 'ITA'],
  123: ['Simone Castelvero', 'ITA'],
  125: ['Nicolò Serravalle', 'ITA'],
};

/** "Théo Marchandel" becomes "theo-marchandel". */
function toSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replaceAll(' ', '-');
}

export function getSampleRider(startNumber: number): RiderLink {
  const rider = riders[startNumber];
  const team = teams[Math.floor(startNumber / 10)];
  if (rider === undefined || team === undefined) {
    throw new Error(`There is no sample rider ${String(startNumber)}.`);
  }
  return {
    slug: toSlug(rider[0]),
    name: rider[0],
    nationality: rider[1],
    startNumber,
    team: { slug: toSlug(team[0]), name: team[0], code: team[1] },
  };
}
