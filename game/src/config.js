// Lantern Hollow tuning: palette, depths, and the lantern economy in one place.

export const PALETTE = {
  night: '#0b0e1a',
  panel: '#141a2e',
  panelEdge: '#2b3557',
  floor: '#1d2440',
  floorSeen: '#27315a',
  floorTrail: '#33407a',
  wall: '#4a587f',
  wallTop: '#7183b3',
  wallShadow: '#232c4c',
  moss: '#3f7d5c',
  ember: '#ffb454',
  emberHot: '#ffd98a',
  exit: '#4fe3c1',
  exitDeep: '#173f3a',
  key: '#ffd166',
  gate: '#8a5a2b',
  shard: '#7ee0ff',
  oil: '#ff9f43',
  ink: '#eef1ff',
  dim: '#9aa7cf',
  danger: '#ff6b6b',
};

// Five depths: the maze grows, braids more loops, and from depth 2 a brass
// key hides in a dead end while a gate bars the way out.
export const DEPTHS = [
  { name: 'The Shallow Dark', cols: 17, rows: 11, braid: 0.10, shards: 5, flasks: 2, gate: false, parSeconds: 75 },
  { name: 'Moss and Mortar', cols: 21, rows: 13, braid: 0.12, shards: 7, flasks: 3, gate: true, parSeconds: 110 },
  { name: 'The Drowned Stair', cols: 25, rows: 15, braid: 0.14, shards: 9, flasks: 3, gate: true, parSeconds: 150 },
  { name: 'Ember Vaults', cols: 29, rows: 17, braid: 0.16, shards: 11, flasks: 4, gate: true, parSeconds: 195 },
  { name: 'The Hollow Heart', cols: 33, rows: 19, braid: 0.18, shards: 13, flasks: 5, gate: true, parSeconds: 250 },
];

export const OIL = {
  max: 100,
  start: 82,
  drainPerSecond: 0.38,
  drainPerStep: 0.08,
  flask: 34,
  lowWarning: 26,
};

export const SCORE = {
  shard: 100,
  flask: 25,
  key: 150,
  depthClear: 500,
  oilBonusPerPoint: 4,
  parBonusPerSecond: 6,
};

export const STEP_SECONDS = 0.16; // one cell of walking, gliding not teleporting
export const LIGHT_RADIUS_CELLS = 4.6;
