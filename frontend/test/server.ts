// A fake backend: scripted answers, no rules.
import { vi } from 'vitest';
import type { Contract, Game, GameEvent, View } from '../src/api';

export const CARDS = Array.from({ length: 54 }, (_, i) => ({ id: i + 1, name: `Karte ${i + 1}`, img: `/cards/${i + 1}.png` }));

export const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export function view(over: Partial<View> = {}): View {
  return {
    phase: 'bid', to_move: 0, hand: range(1, 11), hand_sizes: [11, 11, 11, 11], leger_size: 10,
    declarer: null, contract: null, bidding: null, shown: [], open_hand: null, trick: [], last_trick: null,
    tricks_won: [0, 0, 0, 0], legal_actions: [{ type: 'fort' }, { type: 'solo' }], result: null,
    dealer: 3, vorhand: 0, round: 1, totals: [0, 0, 0, 0], history: [], game_over: false, ...over,
  };
}

export const contract = (name: string, declarer: number, over: Partial<Contract> = {}): Contract => ({
  id: 'cego', kind: 'leger', name, factor: 1, value: null, declarer, ulti: null, gegensolo: false, ...over,
});

/** A view in the play phase in which the given cards are legal. */
export const playing = (legal: number[], over: Partial<View> = {}) => view({
  phase: 'play', declarer: 0, contract: contract('Cego', 0), leger_size: 0,
  legal_actions: legal.map((card) => ({ type: 'karte', card })), ...over,
});

export const game = (v: View, events: GameEvent[] = [], version = 0, id = 'g1'): Game => ({ id, version, events, view: v });

type Answer = Game | { status: number; detail?: string } | 'down';
export type Request = { method: string; url: string; body?: any };

/** Answers are used up in order; `'down'` is a refused connection. */
export function fakeServer(script: { create?: Answer[]; act?: Answer[]; read?: Answer[]; rounds?: Answer[]; cards?: typeof CARDS }) {
  const requests: Request[] = [];
  let down = false;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    requests.push({ method, url, body: init?.body ? JSON.parse(init.body as string) : undefined });
    await new Promise((done) => setTimeout(done, 5));
    if (down) throw new TypeError('Failed to fetch');
    if (url === '/api/cards') return json(200, script.cards ?? CARDS);
    const queue = url === '/api/games' || url === '/api/training' ? script.create : url.endsWith('/rounds') ? script.rounds
      : method === 'POST' ? script.act : script.read;
    const answer = queue?.shift();
    if (!answer) throw new Error(`no answer scripted for ${method} ${url}`);
    if (answer === 'down') throw new TypeError('Failed to fetch');
    if (!('view' in answer) && 'status' in answer) return json(answer.status, answer.detail ? { detail: answer.detail } : null);
    return json(200, answer);
  });
  return {
    requests,
    actions: () => requests.filter((r) => r.method === 'POST' && r.url.endsWith('/actions')),
    setDown: (value: boolean) => { down = value; },
  };
}

const json = (status: number, data: unknown) =>
  new Response(data === null ? '' : JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
