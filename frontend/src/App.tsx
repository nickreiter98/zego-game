// The whole UI. The server decides everything; this only shows views and sends actions.
import { useEffect, useRef, useState } from 'react';

type Play = { seat: number; card: number };
type Action = { type: string; card?: number; cards?: number[] };
type View = {
  phase: string; to_move: number; hand: number[]; hand_sizes: number[]; leger_size: number;
  declarer: number | null; contract: string | null; trick: Play[]; tricks_won: number[];
  legal_actions: Action[]; result: { points: number; won: boolean } | null;
};
type Game = { id: string; version: number; view: View; events: { type: string; seat: number; card?: number; name?: string }[] };
type Card = { id: number; name: string; img: string };

const NAMES = ['Du', 'Rechts', 'Gegenüber', 'Links'];
const LABELS: Record<string, string> = { fort: 'Fort', solo: 'Solo' };
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail ?? response.statusText);
  return data;
}

export default function App() {
  const [cards, setCards] = useState<Record<number, Card>>({});
  const [game, setGame] = useState<Game | null>(null);
  const [table, setTable] = useState<Play[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const started = useRef(false);

  // Replays the server's events one by one so bot moves are visible.
  async function show(next: Game, previousTable: Play[]) {
    setBusy(true);
    setGame({ ...next, view: { ...next.view, legal_actions: [] } });
    let current = previousTable;
    for (const event of next.events) {
      if (event.type === 'karte') {
        current = [...(current.length === 4 ? [] : current), { seat: event.seat, card: event.card! }];
        setTable(current);
        await wait(450);
      } else {
        const text = event.type === 'trick' ? 'macht den Stich' : event.type === 'contract' ? `spielt ${event.name}`
          : event.type === 'exchange' ? 'nimmt den Leger' : `sagt „${LABELS[event.type]}“`;
        setLog((old) => [`${NAMES[event.seat]}: ${text}`, ...old].slice(0, 8));
        await wait(event.type === 'trick' ? 900 : 300);
      }
    }
    setTable(next.view.trick.length ? next.view.trick : current);
    setGame(next);
    setBusy(false);
  }

  async function start() {
    setTable([]); setLog([]); setPicked([]); setError('');
    await show(await request<Game>('/api/games', {}), []);
  }

  async function send(action: Action) {
    if (busy) return;
    setBusy(true); setError(''); setPicked([]);
    try {
      await show(await request<Game>(`/api/games/${game!.id}/actions`, { version: game!.version, ...action }), table);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    request<Card[]>('/api/cards')
      .then((list) => setCards(Object.fromEntries(list.map((c) => [c.id, c]))))
      .then(start)
      .catch((problem) => setError(problem.message));
  }, []);

  if (!game) return <p className="hint">{error || 'Lade…'}</p>;
  const view = game.view;
  const playable = new Set(view.legal_actions.map((a) => a.card));
  const exchanging = view.legal_actions[0]?.type === 'behalten';

  function click(id: number) {
    if (exchanging) {
      setPicked((old) => old.includes(id) ? old.filter((c) => c !== id) : [...old, id].slice(-2));
    } else if (playable.has(id)) {
      send({ type: view.phase === 'discard' ? 'druecken' : 'karte', card: id });
    }
  }

  const hint = busy ? '…' : exchanging ? 'Wähle 2 Karten, die du behältst.'
    : view.phase === 'discard' ? 'Drücke eine Karte.' : view.phase === 'play' ? 'Du bist am Zug.'
    : view.phase === 'bid' ? 'Deine Ansage:' : '';

  return (
    <main>
      <header>
        <h1>Cego</h1>
        <span>{view.contract ? `${view.contract} · Spielmacher: ${NAMES[view.declarer!]}` : 'Ansagen'}</span>
        <button onClick={start} disabled={busy}>Neues Spiel</button>
      </header>
      <section className="opponents">
        {[1, 2, 3].map((seat) => (
          <div key={seat} className={view.to_move === seat ? 'active' : ''}>
            <b>{NAMES[seat]}</b><br />{view.hand_sizes[seat]} Karten · {view.tricks_won[seat]} Stiche
          </div>
        ))}
      </section>
      <section className="trick">
        {table.map((play) => (
          <figure key={play.card}>
            <img src={cards[play.card]?.img} alt={cards[play.card]?.name} />
            <figcaption>{NAMES[play.seat]}</figcaption>
          </figure>
        ))}
      </section>
      <ul className="log">{log.map((line, i) => <li key={i}>{line}</li>)}</ul>
      {!busy && view.result && (
        <p className="result">
          {NAMES[view.declarer!]} {view.result.won ? 'gewinn' : 'verlier'}{view.declarer === 0 ? 'st' : 't'} mit {view.result.points} Punkten.
        </p>
      )}
      <p className="hint">{error || hint} {view.leger_size > 0 && <em>Leger: {view.leger_size} Karten verdeckt</em>}</p>
      <div className="actions">
        {view.phase === 'bid' && view.legal_actions.map((a) => (
          <button key={a.type} onClick={() => send(a)}>{LABELS[a.type]}</button>
        ))}
        {exchanging && <button disabled={picked.length !== 2} onClick={() => send({ type: 'behalten', cards: picked })}>Behalten</button>}
      </div>
      <section className="hand">
        {view.hand.map((id) => (
          <button key={id} title={cards[id]?.name} onClick={() => click(id)}
            className={`${picked.includes(id) ? 'picked' : ''} ${view.phase !== 'play' || busy || playable.has(id) ? '' : 'blocked'}`}>
            <img src={cards[id]?.img} alt={cards[id]?.name} />
          </button>
        ))}
      </section>
    </main>
  );
}
