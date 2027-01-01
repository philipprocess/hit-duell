/* Balkenrennen der Hitparade: Die Balken laufen gemeinsam los und bleiben einer nach dem anderen stehen */
export const RACE = { lead: 900, seg: [1450, 1300, 1300, 2300], hold: [600, 600, 800] };
export const RACE_MS = RACE.lead + RACE.seg.reduce((a, b) => a + b, 0) + RACE.hold.reduce((a, b) => a + b, 0);
