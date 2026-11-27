// Gobble Escape — tuning and world constants.
// One place for every number the game balances on, so a tweak never means
// hunting through the simulation or the drawing code.
export const VIEW = { width: 960, height: 540 };

// The turkey runs down one of three dirt paths (lanes). Each lane has its own
// ground line and a scale, so the far lane reads as farther away.
export const LANES = [
  { groundY: 348, scale: 0.8, tint: 0.92 },
  { groundY: 424, scale: 0.95, tint: 1.0 },
  { groundY: 498, scale: 1.1, tint: 1.08 },
];
export const TURKEY_X = 205;
export const TURKEY_W = 62;
export const TURKEY_H = 58;

// The run is 1500 metres from the farmyard to freedom, in three zones.
// The zone sets the palette, the backdrop and which dangers appear.
export const GOAL_METRES = 1500;
export const PX_PER_METRE = 20;
export const ZONES = [
  {
    name: 'THE FARMYARD',
    from: 0,
    to: 500,
    banner: 'THE FARMYARD — run, turkey, run!',
    skyTop: '#ffb35c',
    skyBottom: '#ffe3a3',
    grass: '#7da23c',
    grassDark: '#5d7f2c',
    path: '#c89b62',
    pathDark: '#a87c48',
    accent: '#b8442c',
  },
  {
    name: 'THE CORNFIELD',
    from: 500,
    to: 1000,
    banner: 'THE CORNFIELD — hide in the hay!',
    skyTop: '#f79d4d',
    skyBottom: '#ffd98a',
    grass: '#c99a2e',
    grassDark: '#a37c22',
    path: '#b98a4e',
    pathDark: '#966f3a',
    accent: '#8a5a1d',
  },
  {
    name: 'THE KITCHEN',
    from: 1000,
    to: 1500,
    banner: 'THE KITCHEN — dodge the oven!',
    skyTop: '#7a4a3a',
    skyBottom: '#c98a5a',
    grass: '#8a5a3c',
    grassDark: '#6e452c',
    path: '#a9764f',
    pathDark: '#8a5c3c',
    accent: '#d84a2a',
  },
];

// Movement and physics.
export const PHYSICS = {
  baseSpeed: 300, // world px per second at the start
  speedPerZone: 42, // extra px/s per zone reached
  maxSpeed: 470,
  gravity: 2400, // px/s^2 pulling the turkey back down
  jumpVelocity: -880, // px/s at take-off
  slideSeconds: 0.55,
  laneSwitchSeconds: 0.16,
  dashMultiplier: 1.65,
  dashDrainPerSecond: 62, // dash meter 0..100
  dashRegenPerSecond: 13,
  dashMinToStart: 25,
  stumbleSlowSeconds: 0.9, // puddle: turkey wades, farmer gains
  invulnerableSeconds: 1.5, // after a hit, blinking and safe
};

// The farmer. Gap is 0..100: 100 means he is a distant speck, 0 means his
// hand is on your tail feathers. He closes in when you stumble and falls
// behind when you run clean, grab corn or hide.
export const FARMER = {
  gapStart: 78,
  gapRecoverPerSecond: 3, // clean running slowly opens the gap
  gapCorn: 1.2,
  gapHide: 22, // sliding through a haystack loses him
  gapDashPerSecond: 6,
  gapStumble: 24, // hitting an obstacle
  gapPuddle: 12,
  lungeBelow: 26, // below this he lunges: red vignette, heartbeat
  caughtAt: 0,
};

export const PLAYER = {
  hearts: 3,
  comboWindowSeconds: 4, // pickups inside this window raise the combo
  comboMax: 3,
};

export const SCORING = {
  pointsPerMetre: 1,
  corn: 10,
  feather: 25,
  haystackHide: 15,
  fenceSmash: 5, // dashing through a fence
  pie: 0, // pie heals instead of scoring
  zoneBonus: 150, // reaching a new zone
  escapeBonus: 500,
};

export const SPAWN = {
  firstRowAfterMetres: 12,
  rowGapMinSeconds: 0.85,
  rowGapMaxSeconds: 1.35,
  knifeWarningSeconds: 0.75,
  knifeFallSpeed: 950,
  knifeStuckSeconds: 2.2,
};

export const STEP = 1 / 60; // fixed simulation step, seconds
