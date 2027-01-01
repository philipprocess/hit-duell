/* Sechs Jahrzehnte, sechs Welten: Farben, Schrift der Jahreszahl und das Abspielgerät der Zeit */
export const DEC = {
  1970: { key: '70', name: 'Siebziger',   line: 'Nadel drauf.',    bg: '#EC6A2C', deep: '#A83A12', ink: '#2B0F06', paper: '#FFEFD6', pink: '#4A1C0C', pop: '#FFC933', popInk: '#2B0F06', c1: '#FFC933', c2: '#FFEFD6', c3: '#8E2B0E' },
  1980: { key: '80', name: 'Achtziger',   line: 'Kassette rein.',  bg: '#4A2BD8', deep: '#2A138F', ink: '#FFFFFF', paper: '#F4EEFF', pink: '#1C0B5E', pop: '#FF62B8', popInk: '#2A0033', c1: '#FF62B8', c2: '#4FE3FF', c3: '#FFE14D' },
  1990: { key: '90', name: 'Neunziger',   line: 'CD einlegen.',    bg: '#007D74', deep: '#004A4C', ink: '#FFFFFF', paper: '#FFF7DC', pink: '#23124A', pop: '#FFDD33', popInk: '#23124A', c1: '#FFDD33', c2: '#B46BFF', c3: '#FF6F61' },
  2000: { key: '00', name: 'Nullerjahre', line: 'MP3 geladen.',    bg: '#63B8F2', deep: '#1C6FB3', ink: '#04203D', paper: '#F3FAFF', pink: '#04203D', pop: '#FF8A1F', popInk: '#2B1000', c1: '#FFFFFF', c2: '#C9F03C', c3: '#0B4C8C' },
  2010: { key: '10', name: 'Zehnerjahre', line: 'Box an.',         bg: '#FF6271', deep: '#B9264A', ink: '#3A0520', paper: '#FFF1EE', pink: '#3A0520', pop: '#4FF0C6', popInk: '#052B24', c1: '#4FF0C6', c2: '#FFD9A0', c3: '#7A0F3A' },
  2020: { key: '20', name: 'Zwanziger',   line: 'Ton an.',         bg: '#B9A3FF', deep: '#7352DB', ink: '#1B0F3B', paper: '#F8F4FF', pink: '#1B0F3B', pop: '#E4FF4F', popInk: '#1B0F3B', c1: '#E4FF4F', c2: '#FF7A5C', c3: '#4B2BB8' }
};
/* Neutrale Welt aus Schellack und rotem Etikett: wenn das Jahr geheim bleiben soll, und golden fürs Finale */
const DARK = { key: 'xx', name: 'Unbekannt', line: 'Ohren auf.', bg: '#241A17', deep: '#0E0908', ink: '#FFF3DC', paper: '#FFF3DC', pink: '#241A17', pop: '#FF5342', popInk: '#1C0503', c1: '#FF5342', c2: '#FFC933', c3: '#35BFB0' };
const GOLD = { ...DARK, key: 'fi', name: 'Finale', line: 'Alles oder nichts.', bg: '#33200B', deep: '#150C02', pink: '#33200B', pop: '#FFC933', popInk: '#2B1703', c1: '#FFC933', c2: '#FF5342', c3: '#FFF3DC' };
export const SECRET = 0, FINAL = 1;
export const DECADES = [1970, 1980, 1990, 2000, 2010, 2020];
export const decOf = y => y === SECRET ? DARK : y === FINAL ? GOLD : DEC[Math.max(1970, Math.min(2020, Math.floor(y / 10) * 10))];
