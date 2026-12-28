// Stellschrauben der Simonswälder Regeln. Quellen: docs/regeln-simonswald.md
export const SEATS = 4;
export const HAND_SIZE = 11;
export const LEGER_SIZE = 10;
export const WIN_POINTS = 40;
export const TOTAL_POINTS = 79;

/** Steigerleiter, aufsteigend. keep = verdeckt behalten, shown = offen ausgelegt, discard = danach drücken. */
export const LADDER = [
  { id: 'cego', name: 'Cego', factor: 1, keep: 2, shown: 0, discard: 1 },
  { id: 'halbe', name: 'eine Halbe', factor: 2, keep: 1, shown: 1, discard: 1 },
  { id: 'eine', name: 'Eine', factor: 3, keep: 1, shown: 0, discard: 0 },
  { id: 'zweiLeere', name: 'zwei Leere', factor: 4, keep: 0, shown: 2, discard: 1 },
  { id: 'zweiVerschiedene', name: 'zwei verschiedene Leere', factor: 5, keep: 0, shown: 2, discard: 1 },
  { id: 'eineLeere', name: 'eine Leere', factor: 6, keep: 0, shown: 1, discard: 0 },
  { id: 'geiss', name: 'Geiß', factor: 7, keep: 0, shown: 1, discard: 0 },
];
export const contractById = Object.fromEntries(LADDER.map((c) => [c.id, c]));

/** Sonderspiele der ersten Runde, aufsteigend. tricks = genau so viele Stiche muss der Ansager machen. */
export const SPECIALS = [
  { id: 'bettel', name: 'Bettel', value: 30, tricks: 0, open: false },
  { id: 'piccolo', name: 'Piccolo', value: 40, tricks: 1, open: false },
  { id: 'bettelmord', name: 'Bettelmord', value: 60, tricks: 0, open: true },
  { id: 'piccolomord', name: 'Piccolomord', value: 80, tricks: 1, open: true },
];
export const specialById = Object.fromEntries(SPECIALS.map((s) => [s.id, s]));

export const ULTI_BONUS = { 1: 50, 2: 30, 3: 20 };
export const SOLO_FACTOR = { won: 2, lost: 1 };
export const GEGENSOLO_EXTRA = 1;
export const RAEUBER_VALUE = 30;
export const FACH_POINTS = 5;
export const MAX_FACH_WITH_TRICK = 7;
export const BERG_FACH = 8;
