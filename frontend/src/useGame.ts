// Talks to the server and replays its events one by one.
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Action, ApiError, Card, Game, GameEvent, germanName, request } from './api';
import { fly, reducedMotion, wait } from './fx/flight';
import { cuckoo, fanfare, knock, snap } from './fx/sound';
import { beforeDeal, fromView, Shown, step, without } from './shown';
import { spoken } from './text';

export type Activity = 'dealing' | 'moving' | 'idle';
/** Where the table comes from. The id stored under `key` survives a reload of the tab. */
export type Source = { key: string; url: string; body: object; deals: boolean };
export const PLAY: Source = { key: 'cego.game', url: '/api/games', body: {}, deals: true };
export const exerciseSource = (exercise: string): Source =>
  ({ key: `cego.training.${exercise}`, url: '/api/training', body: { exercise }, deals: false });
/** The free round of the training: a normal game with its own id. */
export const FREE: Source = { ...PLAY, key: 'cego.training.frei' };
type Bubbles = Record<number, string>;

/** The announcements so far, for the seats that keep their bubble during the bidding. */
const saidIn = (view: Game['view']): Bubbles => Object.fromEntries(
  Object.entries(view.bidding?.said ?? {}).map(([seat, event]) => [seat, spoken(event)]).filter(([, text]) => text),
);
const spot = (name: string) => document.querySelector(`[data-spot="${name}"]`);

export function useGame(source: Source) {
  const [cards, setCards] = useState<Record<number, Card>>({});
  const [game, setGame] = useState<Game | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const [bubbles, setBubbles] = useState<Bubbles>({});
  const [activity, setActivity] = useState<Activity>('moving');
  const [error, setError] = useState('');
  const [deals, setDeals] = useState(0);
  const [tip, setTip] = useState<{ at: string; action: Action } | null>(null);  // Resi's suggestion for one view

  // Refs: a replay and a second click both need the current value, not that of the last render.
  const running = useRef(false);
  const faces = useRef<Record<number, Card>>({});
  const table = useRef<Shown | null>(null);
  const played = useRef(new Set<string>());
  const left = useRef(false);  // the table is gone: a replay still running must not touch the next one

  function put(next: Shown) {
    table.current = next;
    flushSync(() => setShown(next));  // flights measure the page right after
  }

  async function say(seat: number, text: string) {
    if (!text) return;
    knock();
    setBubbles((old) => ({ ...old, [seat]: text }));
    await wait(650);
  }

  async function replay(events: GameEvent[]) {
    for (const event of events) {
      if (left.current) return;
      const { seat, type } = event;
      const now = table.current!;
      if (type === 'karte') {
        const from = (seat === 0 && spot(`card-${event.card}`)) || spot(`seat-${seat}`);
        const flight = fly(faces.current[event.card!].img, from, spot(`trick-${seat}`));
        // The card leaves its owner now and lands in the trick when the flight ends.
        const after = step(now, event);
        put({ ...after, table: now.table });
        await flight;
        if (left.current) return;
        snap();
        put(after);
        await wait(160);
      } else if (type === 'trick') {
        await wait(900);
        if (left.current) return;
        const flights = now.table.map((play) =>
          fly(faces.current[play.card].img, spot(`trick-${play.seat}`), spot(`seat-${seat}`), { duration: 450 }));
        put({ ...now, table: [] });
        await Promise.all(flights);
        if (left.current) return;
        put(step(now, event));
      } else {
        put(step(now, event));
        if (type === 'exchange') {
          await Promise.all([0, 1, 2, 3, 4].map((i) => fly(null, spot('leger'), spot(`seat-${seat}`), { delay: i * 70 })));
        } else if (type === 'contract') {
          await say(seat, event.name === 'Solo' ? 'Ich spiel’s!' : `${event.name}!`);
          setBubbles({});
        } else {
          await say(seat, spoken(event));
        }
      }
    }
  }

  /** Snaps the table to the server's view and celebrates a finished round once. */
  function settle(next: Game) {
    if (left.current) return;
    put(fromView(next.view));
    setGame(next);
    setBubbles(saidIn(next.view));
    const { result, round, totals, game_over } = next.view;
    const key = `${next.id}:${round}`;
    if (!result || played.current.has(key)) return;
    played.current.add(key);
    fanfare(game_over ? totals[0] === Math.max(...totals) : result.payments[0] > 0);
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
    setBubbles({});
    put(beforeDeal(next.view));
    flushSync(() => setGame(next));  // on page load there is no table until now, and the flights need one
    setDeals((n) => n + 1);
    cuckoo();
    if (!reducedMotion()) {
      const flights = [];
      for (let i = 0; i < 12; i++) {
        flights.push(fly(null, spot('leger'), spot(`seat-${i % 4}`), { delay: i * 80, duration: 320 }));
        snap(i * .08);
      }
      await Promise.all(flights);
    }
    if (left.current) return;
    put({ ...table.current!, hand: next.view.hand, sizes: [11, 11, 11, 11] });
    await wait(500);
    setActivity('moving');
    await replay(next.events);
    settle(next);
  }

  async function loadCards() {
    if (Object.keys(faces.current).length) return;
    const list = await request<Card[]>('/api/cards');
    faces.current = Object.fromEntries(list.map((c) => [c.id, { ...c, name: germanName(c.name) }]));
    setCards(faces.current);
  }

  async function create() {
    const next = await request<Game>(source.url, source.body);
    sessionStorage.setItem(source.key, next.id);
    if (source.deals) await deal(next);
    else settle(next);
  }

  const start = () => exclusive(async () => {
    await loadCards();
    await create();
  });

  /** On coming back or after a reload: carry on with the stored one; an unknown one starts anew. */
  const resume = () => exclusive(async () => {
    await loadCards();
    const id = sessionStorage.getItem(source.key);
    if (!id) return create();
    try {
      const next = await request<Game>(`${source.url}/${id}`);
      if (next.view.result) played.current.add(`${next.id}:${next.view.round}`);
      settle(next);
    } catch (problem) {
      if (!(problem instanceof ApiError) || problem.status !== 404) throw problem;
      await create();
    }
  });

  /** A POST on the current game or exercise; an outdated one is reloaded before the error is shown. */
  async function post(path: string, body: object) {
    const url = `${source.url}/${game!.id}`;
    try {
      return await request<Game>(`${url}/${path}`, { version: game!.version, ...body });
    } catch (problem) {
      if (!(problem instanceof ApiError) || problem.status !== 409) throw problem;
      settle(await request<Game>(url));
      throw problem;  // the table is current again, the message stays
    }
  }

  const send = (action: Action) => exclusive(async () => {
    const next = await post('actions', action);
    // No event tells us about our own discard.
    if (action.type === 'druecken') {
      put(without(table.current!, action.card!));
      snap();
    }
    await replay(next.events);
    settle(next);
  });

  const nextRound = () => exclusive(async () => deal(await post('rounds', {})));

  const at = game ? `${game.id}:${game.version}` : '';
  const ask = () => exclusive(async () => {
    const { action } = await request<{ action: Action }>(`${source.url}/${game!.id}/hint`);
    setTip({ at, action });
  });

  const started = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => { left.current = true; };
  }, []);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void resume();
  }, []);

  return { cards, game, shown, bubbles, activity, error, deals, start, resume, send, nextRound,
    ask, tip: tip?.at === at ? tip.action : null };
}
