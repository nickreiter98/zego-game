// The back wall of the Stube: sign and cuckoo clock, window, slate.
import { useState } from 'react';
import { NAMES } from '../api';
import { isMuted, setMuted } from '../fx/sound';
import type { Score } from '../useGame';
import Clock from './Clock';
import Landscape from './Landscape';

type Props = {
  round: number; tricks: number[]; record: Score; disabled: boolean; inert: boolean; onNew: () => void;
};

export default function Wall({ round, tricks, record, disabled, inert, onNew }: Props) {
  const [muted, setState] = useState(isMuted);
  return (
    <header className="wall" inert={inert}>
      <div className="clock-side">
        <div className="sign"><h1>Cego</h1><p>Schwarzwälder Stube</p></div>
        {/* the key restarts the cuckoo on every new deal */}
        <Clock key={round} />
      </div>
      <div className="window">
        <Landscape />
        <i className="curtain left" /><i className="curtain right" />
      </div>
      <div className="slate-side">
        <div className="slate">
          <h2>Schiefertafel</h2>
          <dl>
            {NAMES.map((name, seat) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd data-testid={`tally-${name}`} aria-label={`${tricks[seat]} Stiche`}>{'|'.repeat(tricks[seat]) || '–'}</dd>
              </div>
            ))}
          </dl>
          <p>Du: {record.won} gewonnen · {record.lost} verloren</p>
        </div>
        <div className="buttons">
          <button className="wood" onClick={onNew} disabled={disabled}>Neues Spiel</button>
          <button className="wood" onClick={() => { setMuted(!muted); setState(!muted); }}>
            {muted ? 'Ton aus' : 'Ton an'}
          </button>
        </div>
      </div>
    </header>
  );
}
