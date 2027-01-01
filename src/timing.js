/* Balkenrennen der Hitparade: Die Balken laufen gemeinsam los und bleiben einer nach dem anderen stehen */
export const RACE = { lead: 700, seg: [1150, 1000, 1000, 1750], hold: [420, 420, 560] };
export const RACE_MS = RACE.lead + RACE.seg.reduce((a, b) => a + b, 0) + RACE.hold.reduce((a, b) => a + b, 0);
