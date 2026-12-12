// The five depths of the hollow, shallowest first.
// Oil is measured in seconds of lantern light; braiding knocks extra
// walls down so a depth has loops to escape through, not one true path.

export const VIEW = { width: 960, height: 640 };
export const HUD_HEIGHT = 64;

export const DEPTHS = [
  {
    name: 'The Root Cellar',
    cols: 15,
    rows: 11,
    oil: 95,
    braid: 0.10,
    flasks: 2,
    moths: 0,
    stone: '#8296a0',
    stoneDark: '#4a5c66',
    floor: '#2e3d47',
    glow: '#ffb85c',
    hint: 'Find the brass key. The gate drinks lamplight.',
  },
  {
    name: 'Moth Gallery',
    cols: 19,
    rows: 13,
    oil: 110,
    braid: 0.14,
    flasks: 3,
    moths: 2,
    stone: '#8a9a7d',
    stoneDark: '#55634c',
    floor: '#323d2c',
    glow: '#ffc46b',
    hint: 'Moths sip your oil. Walk around their wings.',
  },
  {
    name: 'The Drowned Stair',
    cols: 23,
    rows: 15,
    oil: 125,
    braid: 0.17,
    flasks: 3,
    moths: 3,
    stone: '#7490b3',
    stoneDark: '#43597a',
    floor: '#24344a',
    glow: '#ffd27a',
    hint: 'Water eats the light faster down here.',
  },
  {
    name: 'Ember Vaults',
    cols: 27,
    rows: 17,
    oil: 140,
    braid: 0.20,
    flasks: 4,
    moths: 4,
    stone: '#a87a63',
    stoneDark: '#6e4a3a',
    floor: '#3d2a22',
    glow: '#ffab4a',
    hint: 'Every flask is a detour worth pricing.',
  },
  {
    name: 'Heart of the Hollow',
    cols: 31,
    rows: 19,
    oil: 160,
    braid: 0.23,
    flasks: 5,
    moths: 5,
    stone: '#957fb3',
    stoneDark: '#5f4a7a',
    floor: '#332747',
    glow: '#ffe08a',
    hint: 'One last key. One last gate. Then morning.',
  },
];

export const OIL_PER_FLASK = 26;
export const MOTH_SIP = 7;
export const STEP_SECONDS = 0.16;

export const PALETTE = {
  ink: '#0b0f14',
  parchment: '#f3e5c3',
  parchmentDim: '#c9b48a',
  brass: '#d9a441',
  brassBright: '#ffd27a',
  danger: '#ff7a5c',
  moss: '#8fce6e',
};
