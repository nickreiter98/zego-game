// Stage 3 of specs/multiplayer: lobby, waiting room and a table shared with others.
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import type { Game, GameEvent, View } from '../src/api';
import { CARDS, playing, view } from './server';

const NAMES = ['Du', 'Resi', 'Berta', 'Xaver'];
const ev = (type: string, seat: number, extra: Partial<GameEvent> = {}): GameEvent => ({ type, seat, ...extra });
const table = (v: View, version: number, over: Partial<Game> = {}): Game => ({
  id: 'abc', version, view: v, events: [], names: NAMES, away: [false, false, false, false],
  ready: [false, false, false, false], log: [], ...over,
});

class Stream {
  static last: Stream;
  onmessage?: (message: { data: string }) => void;
  onerror?: () => void;
  onopen?: () => void;
  readyState = 1;
  closed = false;
  constructor(readonly url: string) { Stream.last = this; }
  close() { this.closed = true; }
  push(game: Game) { act(() => this.onmessage!({ data: JSON.stringify(game) })); }
}

/** Answers by "METHOD url"; a list is used up, its last answer stays. */
function serve(answers: Record<string, [number, unknown?][]>) {
  const requests: string[] = [];
  const bodies: any[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`;
    requests.push(key);
    bodies.push(init?.body && JSON.parse(init.body as string));
    if (url === '/api/cards') return new Response(JSON.stringify(CARDS));
    const queue = answers[key];
    if (!queue) throw new Error(`no answer for ${key}`);
    const [status, body] = queue.length > 1 ? queue.shift()! : queue[0];
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  });
  return { requests, bodies };
}

const room = (over: object = {}) => ({
  code: 'abc', status: 'waiting', rounds: 8, private: false, players: ['Berta', null, null, null], me: null,
  creator: false, ...over,
});

const open = (hash: string) => {
  location.hash = hash;
  const user = userEvent.setup();
  render(<App />);
  return user;
};
const prompt = () => screen.getByTestId('prompt-text').textContent;
const until = (text: string) => waitFor(() => expect(prompt()).toBe(text));
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

beforeEach(() => vi.stubGlobal('EventSource', Stream));

describe('lobby', () => {
  it('asks a stranger to sign in and remembers the way back', async () => {
    serve({ 'GET /api/tables/abc/room': [[401, { detail: 'Bitte melde dich an' }]] });
    open('#tisch/abc');
    expect(await screen.findByText('Dafür brauchst du ein Konto.')).toBeTruthy();
    expect(sessionStorage.getItem('cego.next')).toBe('#tisch/abc');
  });

  it('lists open tables and opens a new one', async () => {
    const server = serve({
      'GET /api/tables': [[200, { mine: null, open: [{ code: 'x1', rounds: 4, players: ['Berta'], free: 3 }] }]],
      'POST /api/tables': [[200, { code: 'neu' }]],
      'GET /api/tables/neu/room': [[200, room({ code: 'neu', me: 0, creator: true })]],
    });
    const user = open('#lobby');
    expect(await screen.findByText('4 Runden · 3 frei', { exact: false })).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Runden'), '8');
    await user.click(screen.getByRole('checkbox'));
    await user.click(button('Tisch eröffnen'));
    await waitFor(() => expect(location.hash).toBe('#tisch/neu'));
    expect(server.bodies[server.requests.indexOf('POST /api/tables')]).toEqual({ rounds: 8, private: true });
  });

  it('joins by link, shows the invite link and starts', async () => {
    serve({
      'GET /api/tables/abc/room': [
        [200, room()],
        [200, room({ me: 0, creator: true, players: ['Du', null, 'Berta', null] })],
        [200, room({ me: 0, creator: true, status: 'playing' })],
      ],
      'POST /api/tables/abc/join': [[200, room()]],
      'POST /api/tables/abc/start': [[204]],
      'GET /api/tables/abc': [[200, table(view(), 0)]],
    });
    const user = open('#tisch/abc');
    await user.click(await screen.findByRole('button', { name: 'Beitreten' }));
    expect((await screen.findByLabelText('Einladungslink') as HTMLInputElement).value).toMatch(/#tisch\/abc$/);
    await user.click(button('Spiel starten'));
    await until('Deine Ansage:');
    expect(screen.getByRole('group', { name: 'Berta' })).toBeTruthy();
  });
});

describe('a table with others', () => {
  const theirs = view({ to_move: 2, legal_actions: [], rounds: 8 });
  const seated = (game: Game) => ({
    'GET /api/tables/abc/room': [[200, room({ me: 0, status: 'playing' })] as [number, unknown]],
    'GET /api/tables/abc': [[200, game] as [number, unknown]],
  });

  it('says whose turn it is and plays what the stream brings', async () => {
    serve(seated(table(theirs, 4)));
    open('#tisch/abc');
    await until('Berta ist am Zug.');
    expect(screen.getByText('Runde 1/8')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Fort' })).toBeNull();
    expect(Stream.last.url).toBe('/api/tables/abc/stream?after=4');

    Stream.last.push(table(view({ rounds: 8, to_move: 0 }), 5,
      { log: [{ version: 5, round: 1, events: [ev('fort', 2), ev('fort', 3)] }] }));
    await until('Deine Ansage:');
    expect(button('Fort')).toBeTruthy();

    // an older message changes nothing
    Stream.last.push(table(theirs, 4));
    await until('Deine Ansage:');
  });

  it('shows who a bot is filling in for, also without a move', async () => {
    serve(seated(table(theirs, 4)));
    open('#tisch/abc');
    await until('Berta ist am Zug.');
    expect(screen.queryByText('Bot spielt')).toBeNull();
    Stream.last.push(table(theirs, 4, { away: [false, false, true, false] }));
    expect(within(screen.getByRole('group', { name: 'Berta' })).getByText('Bot spielt')).toBeTruthy();
  });

  it('waits for the others before the next round, then deals', async () => {
    const result = { kind: 'leger', payments: [30, -10, -10, -10], won: true, declarer_points: 40,
      tricks_taken: 5, fach: 1, factor: 1, game: 10, ulti_won: null, ulti: 0 };
    const done = view({ phase: 'done', declarer: 0, rounds: 4, legal_actions: [], result,
      contract: { id: 'cego', kind: 'leger', name: 'Cego', factor: 1, value: null, declarer: 0, ulti: null, gegensolo: false },
      totals: [30, -10, -10, -10] });
    const server = serve({
      ...seated(table(done, 50)),
      'POST /api/tables/abc/rounds': [[200, table(done, 50, { ready: [true, false, false, false] })]],
    });
    const user = open('#tisch/abc');
    await user.click(await screen.findByRole('button', { name: 'Nächste Runde' }));
    await waitFor(() => expect(button('Warten auf die anderen …').disabled).toBe(true));
    expect(server.bodies[server.requests.indexOf('POST /api/tables/abc/rounds')]).toEqual({ version: 50 });

    Stream.last.push(table(view({ round: 2, rounds: 4, dealer: 0, vorhand: 1 }), 51,
      { log: [{ version: 51, round: 2, events: [] }] }));
    await until('Deine Ansage:');
    expect(screen.getByText('Runde 2/4')).toBeTruthy();
  });

  it('sends a move with the current version and replays the answer', async () => {
    const mine = playing([1, 2], { rounds: 4 });
    const server = serve({
      ...seated(table(mine, 7)),
      'POST /api/tables/abc/actions': [[200, table(view({ phase: 'play', to_move: 1, hand: [2], legal_actions: [] }), 8,
        { log: [{ version: 8, round: 1, events: [ev('karte', 0, { card: 1 })] }] })]],
    });
    const user = open('#tisch/abc');
    await user.click(await screen.findByRole('button', { name: 'Karte 1' }));
    await until('Resi ist am Zug.');
    expect(server.bodies[server.requests.indexOf('POST /api/tables/abc/actions')])
      .toEqual({ version: 7, type: 'karte', card: 1 });
  });

  it('says so when the game was given up', async () => {
    const server = serve({ ...seated(table(theirs, 4)), 'GET /api/tables': [[200, { mine: null, open: [] }]] });
    const user = open('#tisch/abc');
    await until('Berta ist am Zug.');
    Stream.last.push(table(theirs, 4, { status: 'aborted' }));
    await until('Dieses Spiel wurde abgebrochen.');
    await user.click(button('Zur Lobby'));
    expect(await screen.findByText('Offene Tische')).toBeTruthy();
    expect(server.requests).not.toContain('POST /api/tables/abc/leave');
  });

  it('leaves only after asking twice, and closes the stream', async () => {
    const server = serve({
      ...seated(table(theirs, 4)),
      'POST /api/tables/abc/leave': [[204]],
      'GET /api/tables': [[200, { mine: null, open: [] }]],
    });
    const user = open('#tisch/abc');
    await until('Berta ist am Zug.');
    await user.click(button('Verlassen'));
    expect(server.requests).not.toContain('POST /api/tables/abc/leave');
    const stream = Stream.last;
    await user.click(button('Wirklich verlassen?'));
    expect(await screen.findByText('Offene Tische')).toBeTruthy();
    expect(location.hash).toBe('#lobby');
    expect(stream.closed).toBe(true);
  });
});

describe('history and ranking', () => {
  it('shows the ranking without signing in', async () => {
    serve({ 'GET /api/ranking': [[200, { min_rounds: 24, players: [
      { place: 1, name: 'Berta', games: 3, wins: 2, rounds: 28, points: 210, average: 7.5 }] }]] });
    open('#rangliste');
    const row = (await screen.findByRole('rowheader', { name: 'Berta' })).closest('tr')!;
    expect(row.textContent).toBe('1Berta+7.5282 / 3');
  });

  it('lists your games with every round', async () => {
    serve({ 'GET /api/history': [[200, [{
      code: 'abc', finished_at: 1_800_000_000, rounds: 4, names: NAMES, totals: [30, -10, -10, -10], place: 1,
      history: [{ round: 1, contract: 'Cego', declarer: 2, payments: [30, -10, -10, -10] }],
    }]]] });
    const user = open('#historie');
    await user.click(await screen.findByText(/Platz 1 · \+30/));
    expect(screen.getByRole('rowheader', { name: 'CegoBerta' })).toBeTruthy();
  });

  it('asks a stranger to sign in for the history', async () => {
    serve({ 'GET /api/history': [[401, { detail: 'Bitte melde dich an' }]] });
    open('#historie');
    expect(await screen.findByText('Dafür brauchst du ein Konto.')).toBeTruthy();
  });
});
