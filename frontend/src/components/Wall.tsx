// The back wall of the Stube: sign and cuckoo clock, window, slate.
import { ReactNode, useState } from 'react';
import { View } from '../api';
import { isMuted, setMuted } from '../fx/sound';
import { useNames } from '../names';
import { signed } from '../text';
import Clock from './Clock';
import Landscape from './Landscape';

type Props = {
  deals: number; view: View; tricks: number[]; disabled: boolean; inert: boolean;
  onNew: () => void; onSheet: () => void; onForms: () => void;
  nav: ReactNode;
  middle?: ReactNode; side?: ReactNode;  // an exercise puts Resi and the chapters on the wall
  newLabel?: string;  // instead of "Neues Spiel"
};

export default function Wall({ deals, view, tricks, disabled, inert, onNew, onSheet, onForms, nav, middle, side,
  newLabel }: Props) {
  const [muted, setState] = useState(isMuted);
  const names = useNames();
  return (
    <header className="wall" inert={inert}>
      <div className="clock-side">
        <div className="sign"><h1>Cego</h1><p>Schwarzwälder Stube</p>{nav}</div>
        {/* the key restarts the cuckoo on every new deal */}
        <Clock key={deals} />
      </div>
      {middle ?? <div className="window">
        <Landscape />
        <i className="curtain left" /><i className="curtain right" />
      </div>}
      <div className="slate-side">
        {side ?? <div className="slate">
          <h2>Runde {view.round}/{view.rounds ?? 12}</h2>
          <dl>
            {names.map((name, seat) => (
              <div key={name}>
                <dt>{name}{view.dealer === seat && <abbr title="Geber"> ◆</abbr>}</dt>
                <dd data-testid={`tally-${name}`} aria-label={`${tricks[seat]} Stiche`}>{'|'.repeat(tricks[seat]) || '–'}</dd>
                <dd className="total" data-testid={`total-${name}`}>{signed(view.totals[seat])}</dd>
              </div>
            ))}
          </dl>
          <p>◆ Geber</p>
        </div>}
        <div className="buttons">
          {!side && <button className="wood" onClick={onSheet}>Tafel</button>}
          {!side && <button className="wood" onClick={onForms}>Spielformen</button>}
          <button className="wood" onClick={onNew} disabled={disabled}>{newLabel ?? (side ? 'Von vorn' : 'Neues Spiel')}</button>
          <button className="wood" onClick={() => { setMuted(!muted); setState(!muted); }}>
            {muted ? 'Ton aus' : 'Ton an'}
          </button>
        </div>
      </div>
    </header>
  );
}
