// The oval table: the three opponents, the Leger, the contract and the trick.
import { useState } from 'react';
import { Card, NAMES } from '../api';
import type { Shown } from '../shown';
import { contractLine } from '../text';
import Avatar from './Avatar';

type Props = {
  cards: Record<number, Card>; shown: Shown; bubbles: Record<number, string>; bid: string;
  over: boolean; inert: boolean;
};

export default function Table({ cards, shown, bubbles, bid, over, inert }: Props) {
  const { declarer, contract, sizes, table, legerSize, toMove, lastTrick } = shown;
  const [looking, setLooking] = useState(false);
  return (
    <main className="table" inert={inert}>
      <div className="felt">
        <p className="contract">{contract ? contractLine(contract) : bid}</p>
      </div>

      {[1, 2, 3].map((seat) => (
        <div key={seat} role="group" aria-label={NAMES[seat]} className={`seat seat-${seat} ${toMove === seat && !over ? 'turn' : ''}`}>
          <div className="portrait" data-spot={`seat-${seat}`}>
            <Avatar seat={seat} />
            {declarer === seat && contract?.id !== 'raeuber' && <span className="badge">spielt</span>}
          </div>
          <b>{NAMES[seat]}</b>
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
        <img key={card} className={`played slot-${seat}`} src={cards[card].img} alt={`${NAMES[seat]}: ${cards[card].name}`} />
      ))}
      {bubbles[0] && <output className="bubble mine">{bubbles[0]}</output>}

      {lastTrick && (
        <div className="last">
          <button className="wood" aria-expanded={looking} onClick={() => setLooking(!looking)}>Letzter Stich</button>
          {looking && (
            <ul aria-label="Letzter Stich">
              {lastTrick.map(({ seat, card }) => (
                <li key={card}><img src={cards[card].img} alt={cards[card].name} /><small>{NAMES[seat]}</small></li>
              ))}
            </ul>
          )}
        </div>
      )}
    </main>
  );
}
