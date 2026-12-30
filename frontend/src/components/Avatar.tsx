// Original portraits of the three opponents and you: Bollenhut, black hat, bridal Schäppel, red waistcoat.
import { NAMES } from '../api';

const face = (hair: string) => (
  <>
    <path d="M10 60c2-14 12-18 20-18s18 4 20 18z" fill="#1d1a1a" />
    <circle cx="30" cy="31" r="13" fill="#f0c4a0" />
    <path d="M17 31c0-18 26-18 26 0-6-9-20-9-26 0z" fill={hair} />
    <circle cx="25" cy="32" r="1.6" fill="#2a1a10" />
    <circle cx="35" cy="32" r="1.6" fill="#2a1a10" />
    <path d="M25 38q5 4 10 0" stroke="#8f3020" strokeWidth="1.6" fill="none" strokeLinecap="round" />
  </>
);

const pompoms = [[20, 17], [30, 13], [40, 17], [25, 10], [35, 10], [30, 19]];

/** Resi, Bärbel and Xaver keep their faces wherever they sit; other people get their initial. */
export default function Avatar({ seat: at, name = NAMES[at] }: { seat: number; name?: string }) {
  const seat = at === 0 ? 0 : NAMES.indexOf(name);
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true">
      {seat < 0 && <text x="30" y="41" textAnchor="middle" fontSize="30" fontWeight="700" fill="#2b180c">
        {name.slice(0, 1).toUpperCase()}
      </text>}
      {seat === 1 && <>
        {face('#7a3b12')}
        <path d="M22 46l8 12 8-12z" fill="#fff" />
        <ellipse cx="30" cy="20" rx="20" ry="5" fill="#e8d9a8" />
        {pompoms.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill="#d8301f" stroke="#8f1812" />)}
      </>}
      {seat === 2 && <>
        {face('#c99a3a')}
        <path d="M20 45q10 8 20 0l-3 9H23z" fill="#fff" />
        <path d="M18 20q12-20 24 0z" fill="#c9a24b" />
        {[[21, 18], [26, 12], [30, 8], [34, 12], [39, 18], [30, 16]].map(([x, y], i) =>
          <circle key={i} cx={x} cy={y} r="3" fill={i % 2 ? '#d8301f' : '#f3e9d2'} />)}
      </>}
      {seat === 3 && <>
        {face('#4a3a30')}
        <path d="M20 39q10 12 20 0 0 10-10 11t-10-11z" fill="#8a7a6a" />
        <path d="M22 46l8 12 8-12-8 4z" fill="#b3241c" />
        <ellipse cx="30" cy="20" rx="21" ry="5" fill="#111" />
        <path d="M19 20q1-17 11-17t11 17z" fill="#1a1a1a" />
      </>}
      {seat === 0 && <>
        {face('#3b2314')}
        <path d="M20 46l10 14 10-14-10 4z" fill="#b3241c" />
      </>}
    </svg>
  );
}
