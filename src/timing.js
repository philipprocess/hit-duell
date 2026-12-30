/* Zeiten der Auflösung auf dem Fernseher: Die Balken laufen gemeinsam los und bleiben einer nach dem anderen stehen */
export const RACE = { lead: 1300, seg: [1700, 1500, 1500, 2300], hold: [750, 750, 850], tail: 3600 };
export const RACE_MS = RACE.lead + RACE.seg.reduce((a, b) => a + b, 0) + RACE.hold.reduce((a, b) => a + b, 0) + 1200;
export const RACE_ALL = RACE_MS - 1200 + RACE.tail;
export const INTRO_MS = 3600;
