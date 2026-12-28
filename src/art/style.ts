/** The colours and measures everything is built from. `docs/STYLE.md` says why. */

export const COLORS = {
  /** The party. */
  gold: 0xffd23f,
  orange: 0xff8a3d,
  pink: 0xff5d8f,
  mint: 0x2fd6b3,
  sky: 0x6f9dff,
  cream: 0xfff6e0,
  /** What gates and signs mean. */
  good: 0x12a594,
  bad: 0xd6336c,
  nothing: 0x6b6880,
  weapon: 0xe08a00,
  unknown: 0x6741d9,
  shut: 0x3b3654,
  /** Security. */
  suit: 0x36427a,
  night: 0x1b1730,
  siren: 0xe0344f,
  velvet: 0x7236a8,
  khaki: 0xcfab6d,
  silver: 0xdfe6f2,
  /** Words and panels. */
  ink: 0x2a1a4a,
} as const;

/** What the crew and the guests wear. */
export const CLOTHES = [COLORS.gold, COLORS.pink, COLORS.mint, COLORS.orange, COLORS.sky];
export const SKINS = [0xf6c9a0, 0xd99a6c, 0x8d5a3b, 0xf0b48a, 0xb87a52, 0x6b4430];

/** How dark the feet of a shape are painted, and how light its top. */
export const FEET = 0.62;
export const TOP = 1.08;
