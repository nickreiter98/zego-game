// Talks to the server and replays its events one by one.
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Action, ApiError, Card, Game, GameEvent, request } from './api';
import { fly, reducedMotion, wait } from './fx/flight';
import { cuckoo, fanfare, knock, snap } from './fx/sound';
import { beforeDeal, fromView, Shown, step, without } from './shown';

export type Activity = 'dealing' | 'moving' | 'idle';
export type Score = { won: number; lost: number };

const SAY: Record<string, string> = { fort: 'Fort!', solo: 'Solo!' };
const RECORD = 'cego.record';
const spot = (name: string) => document.querySelector(`[data-spot="${name}"]`);

export function useGame() {
  const [cards, setCards] = useState<Record<number, Card>>({});
  const [game, setGame] = useState<Game | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const [bubbles, setBubbles] = useState<Record<number, string>>({});
  const [activity, setActivity] = useState<Activity>('moving');
  const [error, setError] = useState('');
  const [round, setRound] = useState(0);
  const [record, setRecord] = useState<Score>(() => JSON.parse(sessionStorage.getItem(RECORD) ?? '{"won":0,"lost":0}'));

  // Refs: a replay and a second click both need the current value, not that of the last render.
  const running = useRef(false);
  const faces = useRef<Record<number, Card>>({});
  const table = useRef<Shown | null>(null);
  const counted = useRef(new Set<string>());

  function put(next: Shown) {
    table.current = next;
    flushSync(() => setShown(next));  // flights measure the page right after
  }

  async function say(seat: number, text: string) {
    knock();
    setBubbles({ [seat]: text });
    await wait(650);
    setBubbles({});
  }

  async function replay(events: GameEvent[]) {
    for (const event of events) {
      const { seat, type } = event;
      const now = table.current!;
      if (type === 'karte') {
        const from = (seat === 0 && spot(`card-${event.card}`)) || spot(`seat-${seat}`);
        const flight = fly(faces.current[event.card!].img, from, spot(`trick-${seat}`), { turn: seat * 3 - 4 });
        // The card leaves its owner now and lands in the trick when the flight ends.
        const after = step(now, event);
        put({ ...after, table: now.table });
        await flight;
        snap();
        put(after);
        await wait(160);
      } else if (type === 'trick') {
        await wait(900);
        const flights = now.table.map((play) =>
          fly(faces.current[play.card].img, spot(`trick-${play.seat}`), spot(`seat-${seat}`), { duration: 450 }));
        put({ ...now, table: [] });
        await Promise.all(flights);
        put(step(now, event));
      } else {
        put(step(now, event));
        if (type === 'exchange') {
          await Promise.all([0, 1, 2, 3, 4].map((i) => fly(null, spot('leger'), spot(`seat-${seat}`), { delay: i * 70 })));
        } else if (type === 'contract') {
          await say(seat, event.name === 'Solo' ? 'Ich spiel’s!' : `${event.name}!`);
        } else {
          await say(seat, SAY[type] ?? type);
        }
      }
    }
  }

  /** Snaps the table to the server's view and counts a finished game once. */
  function settle(next: Game) {
    put(fromView(next.view));
    setGame(next);
    const { result, declarer } = next.view;
    if (!result || counted.current.has(next.id)) return;
    counted.current.add(next.id);
    const won = (declarer === 0) === result.won;
    setRecord((old) => {
      const score = won ? { ...old, won: old.won + 1 } : { ...old, lost: old.lost + 1 };
      sessionStorage.setItem(RECORD, JSON.stringify(score));
      return score;
    });
    fanfare(won);
  }

  /** One request at a time: whatever is clicked meanwhile is ignored. */
  async function exclusive(work: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setActivity('moving');
    setError('');
    try {
      await work();
    } catch (problem) {
      setError((problem as Error).message);
    }
    running.current = false;
    setActivity('idle');
  }

  async function deal(next: Game) {
    setActivity('dealing');
    put(beforeDeal(next.view));
    flushSync(() => setGame(next));  // on page load there is no table until now, and the flights need one
    setRound((n) => n + 1);
    cuckoo();
    if (!reducedMotion()) {
      const flights = [];
      for (let i = 0; i < 12; i++) {
        flights.push(fly(null, spot('leger'), spot(`seat-${i % 4}`), { delay: i * 80, duration: 320 }));
        snap(i * .08);
      }
      await Promise.all(flights);
    }
    put({ ...table.current!, hand: next.view.hand, sizes: next.view.hand_sizes });
    await wait(500);
    setActivity('moving');
    await replay(next.events);
    settle(next);
  }

  const start = () => exclusive(async () => {
    if (!Object.keys(faces.current).length) {
      const list = await request<Card[]>('/api/cards');
      faces.current = Object.fromEntries(list.map((c) => [c.id, c]));
      setCards(faces.current);
    }
    await deal(await request<Game>('/api/games', {}));
  });

  const send = (action: Action) => exclusive(async () => {
    const url = `/api/games/${game!.id}`;
    let next: Game;
    try {
      next = await request<Game>(`${url}/actions`, { version: game!.version, ...action });
    } catch (problem) {
      if (!(problem instanceof ApiError) || problem.status !== 409) throw problem;
      settle(await request<Game>(url));
      throw problem;  // the table is current again, the message stays
    }
    // No event tells us about our own discard.
    if (action.type === 'druecken') {
      put(without(table.current!, action.card!));
      snap();
    }
    await replay(next.events);
    settle(next);
  });

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, []);

  return { cards, game, shown, bubbles, activity, error, round, record, start, send };
}
