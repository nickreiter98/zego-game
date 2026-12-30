// The table of the Stube, for play, for exercises and for a game with others. The server decides everything; this only shows views and sends actions.
import { ReactNode, useState } from 'react';
import Forms from './Forms';
import Hand from './Hand';
import OpenCards from './OpenCards';
import Plaque from './Plaque';
import Resi from './Resi';
import Sheet from './Sheet';
import Table from './Table';
import Wall from './Wall';
import { call } from '../account/api';
import { NAMES } from '../api';
import { useExchange } from '../exchange';
import { Names } from '../names';
import { actionLabel, currentBid } from '../text';
import { exerciseSource, FREE, PLAY, tableSource, useGame } from '../useGame';

const HINTS: Record<string, string> = { bid: 'Deine Ansage:', discard: 'Drücke eine Karte.', play: 'Du bist am Zug.' };

type Props = {
  nav: ReactNode;
  /** An exercise of the training instead of the game. Give each its own `key`. */
  exercise?: { name: string; contents: ReactNode; onNext: () => void; next?: string };
  /** The free round of the training: a normal game with Resi's hint. `back` leads to the chapter. */
  free?: { back: string };
  /** A game with others, at this table. */
  shared?: { code: string; onLobby: () => void };
};

export default function Stube({ nav, exercise, free, shared }: Props) {
  const { cards, game, shown, bubbles, activity, error, offline, deals, start, resume, send, nextRound, ask, tip } =
    useGame(shared ? tableSource(shared.code) : exercise ? exerciseSource(exercise.name) : free ? FREE : PLAY);
  const [leaving, setLeaving] = useState(false);
  const exchange = useExchange(game);
  const [closed, setClosed] = useState('');  // the round whose plaque was put away
  const [sheet, setSheet] = useState(false);
  const [forms, setForms] = useState(false);
  const done = !!game?.lesson?.done && activity === 'idle';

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
  const names = game.names ?? NAMES;
  // Alone, the bots move at once; with others you also watch them take their turn.
  const aborted = game.status === 'aborted';
  const over = view.game_over || aborted;
  const watching = !!shared && view.to_move !== 0 && !view.result;
  const ready = !!game.ready?.[0];
  const trouble = aborted ? 'Dieses Spiel wurde abgebrochen.'
    : offline ? 'Verbindung unterbrochen, ich versuche es weiter …' : (!exercise && error) || '';
  const hint = activity === 'dealing' ? 'Es wird gegeben …' : !idle ? ''
    : trouble || (watching ? `${names[view.to_move]} ist am Zug.`
      : (view.phase === 'keep' ? exchange.hint : HINTS[view.phase]) || '');

  // Resi's move: the expected one of a guided exercise, or the hint asked for.
  const suggested = idle ? game.lesson?.expected ?? tip : null;
  const marked = !suggested ? [] : suggested.type === 'behalten'
    ? (exchange.laying ? suggested.shown! : suggested.cards!) : suggested.card !== undefined ? [suggested.card] : [];
  const next = exercise?.next ?? 'Weiter';

  function confirm() {
    const action = exchange.confirm();
    if (action) send(action);
  }

  /** Asks once more: a bot takes the seat for the rest of the game. */
  async function leave() {
    if (!over) {
      if (!leaving) return setLeaving(true);
      await call('POST', `/api/tables/${shared!.code}/leave`, {}).catch(() => {});
    }
    shared!.onLobby();
  }

  return (
    <Names.Provider value={names}>
    <div className="stube">
      <Wall deals={deals} view={view} tricks={shown.tricks} disabled={!idle && !shared} inert={modal}
        onNew={shared ? leave : start} onSheet={() => setSheet(true)}
        newLabel={!shared ? undefined : over ? 'Zur Lobby' : leaving ? 'Wirklich verlassen?' : 'Verlassen'}
        onForms={() => setForms(true)} nav={nav} side={exercise?.contents}
        middle={exercise && <Resi text={error || game.lesson?.say || ''} wrong={!!error} />} />
      <Table cards={cards} shown={shown} bubbles={bubbles} bid={currentBid(view, names)} inert={modal}
        over={!!view.result && idle} away={game.away} />

      <footer className={idle && shown.toMove === 0 && !view.result ? 'turn' : ''} inert={modal}>
        <OpenCards cards={cards} shown={shown} />
        <div className="prompt" aria-live="polite">
          <span data-testid="prompt-text" className={idle && trouble ? 'error' : ''}>{hint}</span>
          {idle && view.phase === 'bid' && view.legal_actions.map((a) => (
            <button key={a.type + (a.ulti ?? '')} onClick={() => send(a)}
              className={suggested?.type === a.type && suggested.ulti === a.ulti ? 'red marked' : 'red'}
              aria-description={suggested?.type === a.type && suggested.ulti === a.ulti ? 'Resis Vorschlag' : undefined}>
              {actionLabel(a, view)}
            </button>
          ))}
          {idle && !watching && view.phase === 'keep' && <>
            {exchange.back && <button className="wood" onClick={exchange.back}>Zurück</button>}
            <button className="red" disabled={!exchange.complete} onClick={confirm}>{exchange.button}</button>
          </>}
          {free && idle && view.to_move === 0 && !view.result &&
            <button className="wood" onClick={ask}>Resi, was würdest du tun?</button>}
          {free && <a className="to-chapter" href={free.back}>← Zum Kapitel</a>}
          {done && <button className="red" onClick={exercise?.onNext}>{next}</button>}
          {!exercise && result && !plaque && (view.game_over
            ? <button className="red" autoFocus onClick={shared ? shared.onLobby : start}>
              {shared ? 'Zur Lobby' : 'Neues Spiel beginnen'}
            </button>
            : <button className="red" autoFocus onClick={nextRound} disabled={ready}>
              {ready ? 'Warten auf die anderen …' : 'Nächste Runde'}
            </button>)}
        </div>
        <Hand cards={cards} hand={shown.hand} laid={shown.declarer === 0 ? shown.laid : []} view={view} idle={idle}
          exchange={exchange} onSend={send} marked={marked} watching={watching} />
      </footer>

      {plaque && (
        <Plaque view={view} error={error} onNext={nextRound} onNew={shared ? shared.onLobby : start}
          newLabel={shared && 'Zur Lobby'} waiting={ready} onClose={() => setClosed(round)}
          next={exercise && { label: next, go: exercise.onNext }} />
      )}
      {sheet && <Sheet view={view} onClose={() => setSheet(false)} />}
      {forms && <Forms onClose={() => setForms(false)} />}
    </div>
    </Names.Provider>
  );
}
