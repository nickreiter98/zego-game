// The table of the Stube. The server decides everything; this only shows views and sends actions.
import { ReactNode, useState } from 'react';
import Forms from './Forms';
import Hand from './Hand';
import OpenCards from './OpenCards';
import Plaque from './Plaque';
import Sheet from './Sheet';
import Table from './Table';
import Wall from './Wall';
import { useExchange } from '../exchange';
import { actionLabel, currentBid } from '../text';
import { useGame } from '../useGame';

const HINTS: Record<string, string> = { bid: 'Deine Ansage:', discard: 'Drücke eine Karte.', play: 'Du bist am Zug.' };

export default function Stube({ nav }: { nav: ReactNode }) {
  const { cards, game, shown, bubbles, activity, error, deals, start, resume, send, nextRound } = useGame();
  const exchange = useExchange(game);
  const [closed, setClosed] = useState('');  // the round whose plaque was put away
  const [sheet, setSheet] = useState(false);
  const [forms, setForms] = useState(false);

  if (!game || !shown) {
    return (
      <div className="loading">
        <p>{error || 'Die Stube wird eingeheizt …'}</p>
        {error && <button className="wood" onClick={resume}>Nochmal versuchen</button>}
        {nav}
      </div>
    );
  }

  const view = game.view;
  const idle = activity === 'idle';
  const result = idle ? view.result : null;
  const round = `${game.id}:${view.round}`;
  const plaque = !!result && closed !== round;
  const modal = plaque || sheet || forms;
  const hint = activity === 'dealing' ? 'Es wird gegeben …' : !idle ? ''
    : error || (view.phase === 'keep' ? exchange.hint : HINTS[view.phase]) || '';

  function confirm() {
    const action = exchange.confirm();
    if (action) send(action);
  }

  return (
    <div className="stube">
      <Wall deals={deals} view={view} tricks={shown.tricks} disabled={!idle} inert={modal}
        onNew={start} onSheet={() => setSheet(true)}
        onForms={() => setForms(true)} nav={nav} />
      <Table cards={cards} shown={shown} bubbles={bubbles} bid={currentBid(view)} inert={modal} over={!!view.result && idle} />

      <footer className={idle && shown.toMove === 0 && !view.result ? 'turn' : ''} inert={modal}>
        <OpenCards cards={cards} shown={shown} />
        <div className="prompt" aria-live="polite">
          <span data-testid="prompt-text" className={idle && error ? 'error' : ''}>{hint}</span>
          {idle && view.phase === 'bid' && view.legal_actions.map((a) => (
            <button key={a.type + (a.ulti ?? '')} className="red" onClick={() => send(a)}>{actionLabel(a, view)}</button>
          ))}
          {idle && view.phase === 'keep' && <>
            {exchange.back && <button className="wood" onClick={exchange.back}>Zurück</button>}
            <button className="red" disabled={!exchange.complete} onClick={confirm}>{exchange.button}</button>
          </>}
          {result && !plaque && (view.game_over
            ? <button className="red" autoFocus onClick={start}>Neues Spiel beginnen</button>
            : <button className="red" autoFocus onClick={nextRound}>Nächste Runde</button>)}
        </div>
        <Hand cards={cards} hand={shown.hand} laid={shown.declarer === 0 ? shown.laid : []} view={view} idle={idle}
          exchange={exchange} onSend={send} />
      </footer>

      {plaque && (
        <Plaque view={view} error={error} onNext={nextRound} onNew={start} onClose={() => setClosed(round)} />
      )}
      {sheet && <Sheet view={view} onClose={() => setSheet(false)} />}
      {forms && <Forms onClose={() => setForms(false)} />}
    </div>
  );
}
