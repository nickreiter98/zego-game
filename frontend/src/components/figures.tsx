// Drawings for Resi's lessons. Card faces come from the server, everything else is drawn here.
import { ReactNode, useEffect, useState } from 'react';
import { Card, germanName, request } from '../api';

let faces: Promise<Card[]> | null = null;

export function useFaces() {
  const [cards, setCards] = useState<Card[]>([]);
  useEffect(() => {
    faces ??= request<Card[]>('/api/cards');
    faces.then(setCards, () => { faces = null; });
  }, []);
  return cards;
}

export function Figure({ caption, children }: { caption?: ReactNode; children: ReactNode }) {
  return (
    <figure>
      {children}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** A row of real cards. `sign` goes between them, e.g. "›" for "beats". */
export function Cards({ names, labels, sign, back = 0, dim = [] }: {
  names: string[]; labels?: string[]; sign?: string; back?: number; dim?: string[];
}) {
  const cards = useFaces();
  return (
    <div className="row">
      {names.map((name, i) => {
        const card = cards.find((c) => c.name === name);
        return (
          <span key={name} className="item">
            {i > 0 && sign && <b className="sign-between">{sign}</b>}
            <span className={dim.includes(name) ? 'mini dim' : 'mini'}>
              {card ? <img src={card.img} alt={germanName(name)} /> : <i className="back" />}
              {labels && <small>{labels[i]}</small>}
            </span>
          </span>
        );
      })}
      {Array.from({ length: back }, (_, i) => <i key={i} className="back" />)}
    </div>
  );
}

/** The table from above: who deals, who starts, and which way it goes. */
export function Seats() {
  const seat = (x: number, y: number, name: string, note?: string) => (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-46" y="-19" width="92" height="38" rx="19" fill="#5c381f" stroke="#c9a24b" strokeWidth="2" />
      <text y={note ? -1 : 5} fill="#fff6e4" fontWeight="700">{name}</text>
      {note && <text y="13" fill="#ffd75e" fontSize="11">{note}</text>}
    </g>
  );
  return (
    <svg viewBox="0 0 360 250" className="diagram" role="img" aria-label="Gespielt wird gegen den Uhrzeigersinn">
      <defs>
        <marker id="tip" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0L10 5L0 10z" fill="#ffd75e" />
        </marker>
      </defs>
      <ellipse cx="180" cy="125" rx="135" ry="88" fill="#1f4d33" stroke="#5c381f" strokeWidth="9" />
      <g fill="none" stroke="#ffd75e" strokeWidth="4" markerEnd="url(#tip)">
        <path d="M232 185Q275 172 287 148" />
        <path d="M287 102Q275 78 232 65" />
        <path d="M128 65Q85 78 73 102" />
        <path d="M73 148Q85 172 128 185" />
      </g>
      <text x="180" y="131" fill="#f3e9d2" fontStyle="italic">gegen die Uhr</text>
      {seat(180, 213, 'Du', 'Vorhand')}
      {seat(312, 125, 'Resi')}
      {seat(180, 37, 'Bärbel')}
      {seat(48, 125, 'Xaver', 'Geber')}
    </svg>
  );
}

/** Numbered steps from top to bottom, for the order of announcements. */
export function Flow({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <ol className="flow">
      {steps.map(({ title, text }) => <li key={title}><b>{title}</b><span>{text}</span></li>)}
    </ol>
  );
}

/** What happens to your eleven cards: what stays, what lies open, what goes away. */
export function Exchange({ keep = 0, open = 0, discard }: { keep?: number; open?: number; discard?: boolean }) {
  const stack = (count: number, label: string, kind: string) => count > 0 && (
    <span className={`stack ${kind}`}><b>{count}</b><small>{label}</small></span>
  );
  return (
    <div className="exchange">
      {stack(11, 'auf der Hand', '')}
      <span className="arrow">→</span>
      {stack(keep, 'verdeckt behalten', 'keep')}
      {stack(open, 'offen legen', 'open')}
      {stack(11 - keep - open, 'weglegen (zählt!)', 'away')}
      <span className="arrow">+</span>
      {stack(10, 'aus dem Leger', 'pick')}
      {discard && <><span className="arrow">−</span>{stack(1, 'drücken', 'away')}</>}
    </div>
  );
}

/** Horizontal bars, e.g. factors or card points. */
export function Bars({ rows, max }: { rows: { label: string; value: number; note?: string }[]; max: number }) {
  return (
    <div className="bars">
      {rows.map(({ label, value, note }) => (
        <div key={label}>
          <span>{label}</span>
          <i style={{ width: `${(value / max) * 100}%` }} />
          <b>{note ?? value}</b>
        </div>
      ))}
    </div>
  );
}

/** A boxed rule of thumb or warning. */
export const Tip = ({ title = 'Resis Faustregel', children }: { title?: string; children: ReactNode }) => (
  <aside className="tip"><b>{title}</b><span>{children}</span></aside>
);
