// Lanternfall Duel — every tuning number, suit and colour in one place.
// The table is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const START_LIGHT = 20;      // hit points, called Light
export const HAND_SIZE = 5;
export const BASE_ENERGY = 3;       // energy each clash, +1 for winning the last clash
export const SUIT_BONUS = 3;        // effective-power bonus when your suit beats theirs
export const STAR_BONUS = 2;        // Star's bonus against any non-Star suit
export const MAX_DAMAGE = 5;

/** The four suits. Ember burns Grove, Grove drinks Tide, Tide douses Ember; Star outshines all. */
export const SUITS = [
  { id: 'ember', name: 'Ember', glyph: '▲', colour: '#ff7a45', deep: '#8c2f12', beats: 'grove' },
  { id: 'tide', name: 'Tide', glyph: '●', colour: '#4fc3f7', deep: '#14506e', beats: 'ember' },
  { id: 'grove', name: 'Grove', glyph: '◆', colour: '#7bd88a', deep: '#1e5c2e', beats: 'tide' },
  { id: 'star', name: 'Star', glyph: '★', colour: '#ffd94d', deep: '#7a5a00', beats: null },
];

/** Card kinds: how a card behaves beyond its power. */
export const KINDS = {
  strike: { label: 'Strike', note: 'Win the clash to deal damage (1–5 by margin).' },
  guard: { label: 'Guard', note: 'If you lose, damage is halved (rounded down) and you bank +1 energy.' },
  mend: { label: 'Mend', note: 'Restore 3 Light after the clash, win or lose.' },
  surge: { label: 'Surge', note: 'Draw an extra card after the clash — a wider hand, more reads.' },
};

/** Original card names per suit and kind, so every card reads like a small story. */
export const NAMES = {
  ember: ['Cinder Spark', 'Coal Toss', 'Flame Lash', 'Bonfire Roar', 'Ash Phoenix'],
  tide: ['Pebble Splash', 'Creek Slap', 'Wave Shove', 'Riptide Pull', 'Moon Tide'],
  grove: ['Pine Needle', 'Briar Snag', 'Root Grasp', 'Canopy Fall', 'Old Oak'],
  star: ['Dust Glint', 'Comet Tail', 'North Star', 'Meteor Kiss', 'Dawn Herald'],
};

/** Difficulty: how often the Shade Keeper plays a careless card instead of its best read. */
export const DIFFICULTIES = [
  { id: 'story', label: 'Story', blunder: 0.45, blurb: 'A gentle shade, learning the table.' },
  { id: 'duel', label: 'Duel', blunder: 0.22, blurb: 'A fair fight. The intended game.' },
  { id: 'brave', label: 'Brave', blunder: 0.06, blurb: 'The shade reads you like a lantern.' },
];

export const PALETTE = {
  night: '#0d1026',
  nightDeep: '#070818',
  table: '#3a2417',
  tableEdge: '#241407',
  felt: '#14532d',
  feltDeep: '#0c3520',
  panel: '#171a33',
  panelEdge: '#2c3060',
  text: '#f5efdd',
  muted: '#a7a3c4',
  gold: '#ffd94d',
  hurt: '#ff5d5d',
  heal: '#7bd88a',
  cardFace: '#f7ecd2',
  cardInk: '#2a1c10',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const DISPLAY_FONT = '"Palatino Linotype", "Book Antiqua", Georgia, serif';

/** Where the lifetime duel record is kept between visits (this browser only). */
export const RECORD_KEY = 'lanternfall-duel.record';
