// The oval table: the three opponents, the Leger, the contract and the trick.
import { useState } from 'react';
import { Card } from '../api';
import { useNames } from '../names';
import type { Shown } from '../shown';
import { contractLine } from '../text';
import Avatar from './Avatar';

type Props = {
  cards: Record<number, Card>; shown: Shown; bubbles: Record<number, string>; bid: string;
  over: boolean; inert: boolean;
  away?: boolean[];  // a bot is filling in
};

export default function Table({ cards, shown, bubbles, bid, over, inert, away }: Props) {
  const names = useNames();
  const { declarer, contract, sizes, table, legerSize, toMove, lastTrick } = shown;
  const [looking, setLooking] = useState(false);
  return (
    <main className="table" inert={inert}>
      <div className="felt">
        <p className="contract">{contract ? contractLine(contract, names) : bid}</p>
      </div>

      {[1, 2, 3].map((seat) => (
        <div key={seat} role="group" aria-label={names[seat]} className={`seat seat-${seat} ${toMove === seat && !over ? 'turn' : ''}`}>
          <div className="portrait" data-spot={`seat-${seat}`}>
            <Avatar seat={seat} name={names[seat]} />
            {declarer === seat && contract?.id !== 'raeuber' && <span className="badge">spielt</span>}
          </div>
          <b>{names[seat]}</b>
          {away?.[seat] && <small className="away">Bot spielt</small>}
          <div className="backs" role="img" aria-label={`${sizes[seat]} Karten`}>
            {Array.from({ length: sizes[seat] }, (_, i) => <i key={i} className="back" />)}
          </div>
          {bubbles[seat] && <output className="bubble">{bubbles[seat]}</output>}
        </div>
      ))}

      <div className="leger" data-spot="leger">
        {legerSize > 0 && <>
          <span><i className="back" /><i className="back" /><i className="back" /></span>
          <small>Leger · {legerSize}</small>
        </>}
      </div>

      {[0, 1, 2, 3].map((seat) => <div key={seat} className={`slot slot-${seat}`} data-spot={`trick-${seat}`} />)}
      {table.map(({ seat, card }) => (
        <img key={card} className={`played slot-${seat}`} src={cards[card].img} alt={`${names[seat]}: ${cards[card].name}`} />
      ))}
      {bubbles[0] && <output className="bubble mine">{bubbles[0]}</output>}

      {lastTrick && (
        <div className="last">
          <button className="wood" aria-expanded={looking} onClick={() => setLooking(!looking)}>Letzter Stich</button>
          {looking && (
            <ul aria-label="Letzter Stich">
              {lastTrick.map(({ seat, card }) => (
                <li key={card}><img src={cards[card].img} alt={cards[card].name} /><small>{names[seat]}</small></li>
              ))}
            </ul>
          )}
        </div>
      )}
    </main>
  );
}
