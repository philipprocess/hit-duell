/* Das Abspielgerät der Zeit. Jede Grafik ist 520 × 520 und trägt die Jahreszahl. Bewegt sich nur, wenn Musik läuft (.on). */
import { decOf } from './decades.js';

const P = (cx, cy, r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
const wedge = (cx, cy, r, a0, a1) => `M${cx} ${cy}L${P(cx, cy, r, a0)}A${r} ${r} 0 0 1 ${P(cx, cy, r, a1)}Z`;
const TAU = Math.PI * 2;

function Vinyl({ year }) {
  const cx = 214, cy = 262, n = 22;
  const rays = Array.from({ length: n / 2 }, (_, i) => wedge(cx, cy, 114, i * 2 * TAU / n, (i * 2 + 1) * TAU / n)).join('');
  return <>
    <rect x="38" y="66" width="470" height="428" rx="22" fill="var(--deep)" />
    <rect x="14" y="42" width="470" height="428" rx="22" fill="#7A3814" />
    <path d="M14 96H484M14 150H484M14 204H484M14 258H484M14 312H484M14 366H484M14 420H484" stroke="#662C0D" stroke-width="3" opacity=".7" />
    <path d="M14 64a22 22 0 0 1 22-22H462a22 22 0 0 1 22 22v2H14Z" fill="#9C4F20" />
    <circle cx={cx + 7} cy={cy + 9} r="200" fill="#4C1F08" opacity=".55" />
    <circle cx={cx} cy={cy} r="199" fill="#F1DDB9" />
    <circle class="spin" style={{ transformOrigin: `${cx}px ${cy}px` }} cx={cx} cy={cy} r="192" fill="none" stroke="#B08A55" stroke-width="7" stroke-dasharray="5 10.08" />
    <circle cx={cx} cy={cy} r="184" fill="#1D0F0A" />
    <g fill="none" stroke="#3A231A" stroke-width="2">
      {[176, 170, 164, 158, 146, 140, 134, 128].map(r => <circle cx={cx} cy={cy} r={r} />)}
    </g>
    <circle cx={cx} cy={cy} r="152" fill="none" stroke="#120805" stroke-width="6" />
    <path d={wedge(cx, cy, 184, -2.5, -2.02) + wedge(cx, cy, 184, .64, 1.12)} fill="#fff" opacity=".13" />
    <circle cx={cx} cy={cy} r="114" fill="var(--c1)" />
    <path class="spin" style={{ transformOrigin: `${cx}px ${cy}px` }} d={rays} fill="var(--bg)" />
    <circle cx={cx} cy={cy} r="90" fill="var(--paper)" />
    <text x={cx} y={cy - 12} text-anchor="middle" font-family="Year70" font-size="62" fill="var(--c3)">{year}</text>
    <circle cx={cx} cy={cy + 10} r="8" fill="#1D0F0A" />
    <path d={`M${cx - 40} ${cy + 38}h80M${cx - 28} ${cy + 52}h56`} stroke="var(--bg)" stroke-width="5" stroke-linecap="round" />
    <g class="arm" style={{ transformOrigin: '440px 104px' }}>
      <path d="M440 78V318l-22 40" fill="none" stroke="#FFF6E6" stroke-width="11" stroke-linejoin="round" stroke-linecap="round" />
      <rect x="400" y="348" width="26" height="46" rx="5" transform="rotate(28 413 371)" fill="#2B0F06" />
      <rect x="426" y="58" width="28" height="34" rx="6" fill="#D9B67E" />
    </g>
    <circle cx="440" cy="104" r="27" fill="#D9B67E" /><circle cx="440" cy="104" r="12" fill="#7A3814" />
    <circle cx="446" cy="430" r="17" fill="var(--c1)" /><circle cx="400" cy="430" r="11" fill="#F1DDB9" />
  </>;
}

function Tape({ year }) {
  const reel = (cx, cy) => <g class="spin" style={{ transformOrigin: `${cx}px ${cy}px` }}>
    <circle cx={cx} cy={cy} r="25" fill="#F4EEFF" /><circle cx={cx} cy={cy} r="15" fill="#170A45" />
    {Array.from({ length: 6 }, (_, i) => <rect x={cx - 3} y={cy - 18} width="6" height="9" fill="#F4EEFF" transform={`rotate(${i * 60} ${cx} ${cy})`} />)}
  </g>;
  return <>
    <rect x="42" y="124" width="470" height="308" rx="24" fill="var(--deep)" />
    <rect x="18" y="100" width="470" height="308" rx="24" fill="#170A45" />
    <rect x="27" y="109" width="452" height="290" rx="17" fill="none" stroke="#3B2796" stroke-width="3" />
    <path d="M44 138a14 14 0 0 1 14-14H448a14 14 0 0 1 14 14V304a14 14 0 0 1-14 14H58a14 14 0 0 1-14-14Z" fill="var(--paper)" />
    <path d="M44 236H462V262H44Z" fill="var(--c1)" /><path d="M44 262H462V288H44Z" fill="var(--c2)" /><path d="M44 288H462v16a14 14 0 0 1-14 14H58a14 14 0 0 1-14-14Z" fill="var(--c3)" />
    <path d="M118 212H440" stroke="#C7B9F5" stroke-width="3" />
    <rect x="60" y="142" width="42" height="42" rx="6" fill="#170A45" /><text x="81" y="174" text-anchor="middle" font-family="Anybody" font-weight="900" font-size="32" fill="var(--paper)">A</text>
    <text x="276" y="212" text-anchor="middle" font-family="Year80" font-size="92" fill="#2A138F" transform="rotate(-2.5 276 190)">{year}</text>
    <rect x="136" y="236" width="234" height="82" rx="12" fill="#170A45" />
    <clipPath id="tw"><rect x="146" y="244" width="214" height="66" rx="8" /></clipPath>
    <g clip-path="url(#tw)"><rect x="146" y="244" width="214" height="66" fill="#0B0427" /><circle cx="188" cy="277" r="58" fill="#4B2A1C" /><circle cx="318" cy="277" r="40" fill="#4B2A1C" /></g>
    {reel(188, 277)}{reel(318, 277)}
    <path d="M112 408l24-66H370l24 66Z" fill="#2B1773" />
    <circle cx="166" cy="386" r="9" fill="var(--bg)" /><circle cx="340" cy="386" r="9" fill="var(--bg)" /><rect x="206" y="374" width="14" height="14" rx="2" fill="var(--bg)" /><rect x="286" y="374" width="14" height="14" rx="2" fill="var(--bg)" />
    {[[40, 122], [466, 122], [40, 386], [466, 386]].map(([x, y]) => <g><circle cx={x} cy={y} r="8" fill="#4A33B0" /><path d={`M${x - 4} ${y - 4}l8 8`} stroke="#170A45" stroke-width="2.5" /></g>)}
  </>;
}

function Disc({ year }) {
  const cx = 326, cy = 250, R = 184, y = String(year);
  const hues = ['#FFD1F2', '#C8B6FF', '#A9E4FF', '#B8FFD9', '#FFF6A8', '#FFC9B5'];
  const w = [];
  for (let k = 0; k < 2; k++) hues.forEach((h, i) => { const a = k * Math.PI + i * .24 - .7; w.push(<path d={wedge(cx, cy, R - 5, a, a + .25)} fill={h} />); });
  return <>
    <g transform="rotate(-7 200 270)">
      <rect x="36" y="118" width="362" height="362" rx="8" fill="var(--deep)" />
      <rect x="14" y="96" width="362" height="362" rx="8" fill="#23124A" />
      <rect x="50" y="96" width="326" height="362" rx="6" fill="var(--c2)" />
      <circle cx="116" cy="402" r="74" fill="var(--c1)" /><path d="M50 208l98-112H50Z" fill="var(--c3)" />
      <path d="M72 246c26-34 44 34 70 0s44 34 70 0" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M22 110V444M32 110V444" stroke="#3E2680" stroke-width="3" />
    </g>
    <circle cx={cx + 12} cy={cy + 14} r={R} fill="#23124A" opacity=".5" />
    <circle cx={cx} cy={cy} r={R} fill="#fff" /><circle cx={cx} cy={cy} r={R - 5} fill="#DDE5EF" />
    <g class="spin" style={{ transformOrigin: `${cx}px ${cy}px` }}>{w}</g>
    <circle cx={cx} cy={cy} r={R - 5} fill="none" stroke="#fff" stroke-width="3" opacity=".8" />
    <circle cx={cx} cy={cy} r="58" fill="#EEF3F8" stroke="#B7C3D2" stroke-width="3" /><circle cx={cx} cy={cy} r="40" fill="none" stroke="#B7C3D2" stroke-width="3" />
    <circle cx={cx} cy={cy} r="22" fill="var(--c2)" stroke="#B7C3D2" stroke-width="3" />
    <text x={cx - 118} y={cy + 27} text-anchor="middle" class="y90" font-size="78" fill="#23124A">{y.slice(0, 2)}</text>
    <text x={cx + 119} y={cy + 27} text-anchor="middle" class="y90" font-size="78" fill="#23124A">{y.slice(2)}</text>
  </>;
}

/* 5 × 7 Pixelziffern für das Display des MP3-Players */
const PX = { 0: '01110100011000110001100011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100110010001000011111', 3: '11110000010000101110000010000111110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '01110100001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010000101110', '?': '01110100010000100110001000000000100', '–': '00000000000000011111000000000000000' };
export function PixelYear({ year, size = 8, gap = 1, x = 0, y = 0, fill }) {
  const out = []; let col = 0;
  for (const ch of String(year)) { const m = PX[ch] || PX['?']; for (let i = 0; i < 35; i++) if (m[i] === '1') out.push(<rect x={x + (col + i % 5) * size} y={y + Math.floor(i / 5) * size} width={size - gap} height={size - gap} />); col += 6; }
  return <g fill={fill}>{out}</g>;
}
function Stick({ year }) {
  return <>
    <path d="M462 214C540 150 470 40 372 70S250 150 196 96" fill="none" stroke="var(--deep)" stroke-width="10" stroke-linecap="round" transform="translate(12 14)" opacity=".55" />
    <path d="M462 214C540 150 470 40 372 70S250 150 196 96" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" />
    <path d="M330 84C286 104 262 62 292 34" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" />
    <g fill="var(--pop)"><circle cx="186" cy="84" r="25" /><circle cx="296" cy="28" r="25" /></g>
    <g fill="#04203D"><circle cx="180" cy="78" r="12" /><circle cx="291" cy="22" r="12" /></g>
    <g transform="rotate(-9 260 300)">
      <rect x="38" y="212" width="470" height="196" rx="98" fill="var(--deep)" />
      <rect x="16" y="190" width="470" height="196" rx="98" fill="#F6FBFF" />
      <path d="M16 290C16 338 60 386 114 386H388c54 0 98-44 98-96Z" fill="#D3E6F4" />
      <path d="M114 190a98 98 0 0 0 0 196h6V190Z" fill="var(--pop)" /><path d="M36 346a98 98 0 0 0 78 40h6v-40Z" fill="#D9660A" />
      <path d="M62 262v52M78 254v68" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75" />
      <rect x="136" y="210" width="216" height="156" rx="18" fill="#04203D" /><rect x="146" y="220" width="196" height="136" rx="10" fill="#0F4C7E" />
      <PixelYear year={year} size={7.6} gap={1.2} x={157} y={232} fill="#A8F0FF" />
      <g class="lcd" fill="#C9F03C">{Array.from({ length: 12 }, (_, i) => <rect x={157 + i * 14.6} y="298" width="10" height="46" style={{ animationDelay: `${-i * .37 % 1.1}s`, transformOrigin: `0 344px` }} />)}</g>
      <circle cx="418" cy="288" r="54" fill="#fff" stroke="#A9CBE4" stroke-width="3" />
      <circle cx="418" cy="288" r="22" fill="var(--pop)" />
      <g fill="#1C6FB3"><path d="M418 242l9 12h-18Z" /><path d="M418 334l9-12h-18Z" /><path d="M372 288l12-9v18Z" /><path d="M464 288l-12-9v18Z" /></g>
    </g>
  </>;
}

function Speaker({ year }) {
  return <>
    <defs><pattern id="mesh" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="2.4" fill="#5E1440" /><circle cx="10" cy="10" r="2.4" fill="#5E1440" /></pattern></defs>
    <path d="M438 196c66-96 104 34 32 96" fill="none" stroke="var(--deep)" stroke-width="20" stroke-linecap="round" transform="translate(10 16)" />
    <path d="M438 180c66-96 104 34 32 96" fill="none" stroke="var(--c1)" stroke-width="20" stroke-linecap="round" />
    <rect x="30" y="152" width="462" height="260" rx="130" fill="var(--deep)" />
    <rect x="8" y="128" width="462" height="260" rx="130" fill="#3A0520" />
    <rect x="22" y="142" width="434" height="232" rx="116" fill="url(#mesh)" />
    <rect x="176" y="112" width="150" height="30" rx="15" fill="#5E1440" />
    <g stroke="#FFF1EE" stroke-width="5" stroke-linecap="round"><path d="M196 127h14M203 120v14M292 127h14" /></g><path d="M245 119l14 8-14 8Z" fill="#FFF1EE" />
    <g transform="translate(346 258)">
      <circle r="92" fill="#2A0217" /><circle r="92" fill="none" stroke="var(--c1)" stroke-width="8" />
      <circle class="cone c1" r="71" fill="#7A0F3A" /><circle class="cone c2" r="49" fill="#A3204F" /><circle class="cone c3" r="25" fill="var(--c1)" />
    </g>
    <text x="146" y="284" text-anchor="middle" font-family="Year10" font-size="80" letter-spacing="-3" fill="#FFF1EE">{year}</text>
    <g fill="var(--c1)"><circle cx="108" cy="322" r="6.5" /><circle cx="130" cy="322" r="6.5" /><circle cx="152" cy="322" r="6.5" /><circle cx="174" cy="322" r="6.5" fill="#7A0F3A" /></g>
  </>;
}

function Phone({ year }) {
  const y = String(year);
  const h = [26, 44, 70, 38, 84, 58, 96, 48, 74, 104, 62, 88, 40, 66, 30];
  return <>
    <defs><linearGradient id="scr" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#FF8A5C" /><stop offset=".48" stop-color="#FF5AA0" /><stop offset="1" stop-color="#5A3BFF" /></linearGradient></defs>
    <g transform="rotate(5 280 262)">
      <rect x="150" y="30" width="262" height="478" rx="48" fill="var(--deep)" />
      <rect x="128" y="8" width="262" height="478" rx="48" fill="#1B0F3B" />
      <rect x="139" y="19" width="240" height="456" rx="38" fill="url(#scr)" />
      <circle cx="259" cy="44" r="9" fill="#1B0F3B" />
      <text x="259" y="178" text-anchor="middle" font-family="Year20" font-size="112" letter-spacing="-5" fill="#fff">{y.slice(0, 2)}</text>
      <text x="259" y="282" text-anchor="middle" font-family="Year20" font-size="112" letter-spacing="-5" fill="var(--c1)">{y.slice(2)}</text>
      <g class="wave" fill="#fff">{h.map((v, i) => <rect x={162 + i * 13.2} y={366 - v / 2} width="7.5" height={v} rx="3.7" style={{ animationDelay: `${-(i * .29) % 1.2}s`, transformOrigin: `0 366px` }} />)}</g>
      <path d="M162 442H356" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".4" /><path d="M162 442h84" stroke="#fff" stroke-width="6" stroke-linecap="round" /><circle cx="246" cy="442" r="9" fill="#fff" />
    </g>
    <g transform="rotate(-10 84 400)">
      <rect x="22" y="356" width="140" height="92" rx="46" fill="var(--deep)" />
      <rect x="8" y="340" width="140" height="92" rx="46" fill="var(--c3)" /><path d="M8 382a46 42 0 0 1 46-42h48a46 42 0 0 1 46 42Z" fill="#6A47E0" /><circle cx="78" cy="408" r="6" fill="var(--c1)" />
    </g>
    <g transform="translate(66 262) rotate(-24)"><ellipse cx="8" cy="10" rx="33" ry="27" fill="var(--deep)" /><ellipse rx="33" ry="27" fill="var(--c2)" /><circle cx="-13" cy="-9" r="13" fill="#1B0F3B" /></g>
    <g transform="translate(92 178) rotate(30)"><ellipse cx="4" cy="11" rx="33" ry="27" fill="var(--deep)" /><ellipse rx="33" ry="27" fill="var(--c2)" /><circle cx="13" cy="-9" r="13" fill="#1B0F3B" /></g>
  </>;
}

const MAP = { 70: Vinyl, 80: Tape, 90: Disc, '00': Stick, 10: Speaker, 20: Phone };
export function Device({ year, on, cls }) {
  const C = MAP[decOf(+year || 1970).key];
  return <svg class={`dev${on ? ' on' : ''}${cls ? ' ' + cls : ''}`} viewBox="0 0 520 520" role="img" aria-label={`Abspielgerät mit der Jahreszahl ${year}`}><C year={year} /></svg>;
}
