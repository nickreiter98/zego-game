// Die Schwarzwälder Stube. The server decides everything; this only shows views and sends actions.
import { useEffect, useState } from 'react';
import { NAMES } from './api';
import Hand from './components/Hand';
import Plaque from './components/Plaque';
import Table from './components/Table';
import Wall from './components/Wall';
import { useGame } from './useGame';

const LABELS: Record<string, string> = { fort: 'Fort', solo: 'Solo' };
const HINTS: Record<string, string> = {
  bid: 'Deine Ansage:', keep: 'Wähle 2 Karten, die du behältst.', discard: 'Drücke eine Karte.', play: 'Du bist am Zug.',
};

export default function App() {
  const { cards, game, shown, bubbles, activity, error, round, record, start, send } = useGame();
  const [picked, setPicked] = useState<number[]>([]);
  const [closed, setClosed] = useState('');  // id of the game whose plaque was put away
  useEffect(() => setPicked([]), [game?.id, game?.version]);

  if (!game || !shown) {
    return (
      <div className="loading">
        <p>{error || 'Die Stube wird eingeheizt …'}</p>
        {error && <button className="wood" onClick={start}>Nochmal versuchen</button>}
      </div>
    );
  }

  const view = game.view;
  const idle = activity === 'idle';
  const result = idle ? view.result : null;
  const plaque = !!result && closed !== game.id;
  const hint = activity === 'dealing' ? 'Es wird gegeben …' : !idle ? '' : error || HINTS[view.phase] || '';

  return (
    <div className="stube">
      <Wall round={round} tricks={shown.tricks} record={record} disabled={!idle} inert={plaque} onNew={start} />
      <Table cards={cards} shown={shown} bubbles={bubbles} inert={plaque} over={!!view.result && idle} />

      <footer className={idle && shown.toMove === 0 && !view.result ? 'turn' : ''} inert={plaque}>
        <div className="prompt" aria-live="polite">
          <span data-testid="prompt-text" className={idle && error ? 'error' : ''}>{hint}</span>
          {idle && view.phase === 'bid' && view.legal_actions.map((a) => (
            <button key={a.type} className="red" onClick={() => send(a)}>{LABELS[a.type] ?? a.type}</button>
          ))}
          {idle && view.phase === 'keep' && (
            <button className="red" disabled={picked.length !== 2} onClick={() => send({ type: 'behalten', cards: picked })}>
              Behalten
            </button>
          )}
          {result && !plaque && <button className="red" autoFocus onClick={start}>Neue Runde</button>}
        </div>
        <Hand cards={cards} hand={shown.hand} view={view} idle={idle} picked={picked} onPick={setPicked} onSend={send} />
      </footer>

      {plaque && (
        <Plaque
          won={(view.declarer === 0) === result.won}
          line={`${view.declarer === 0 ? 'Du hast' : `${NAMES[view.declarer!]} hat`} ${result.points} von 79 Punkten.`}
          error={error} onNew={start} onClose={() => setClosed(game.id)}
        />
      )}
    </div>
  );
}
