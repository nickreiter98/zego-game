// The frontend acceptance examples of specs/complete-rules/spec.md, numbered as there.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from '../src/App';
import type { GameEvent, Result } from '../src/api';
import { contract, fakeServer, game, playing, range, view } from './server';

const card = (id: number) => screen.getByRole('button', { name: `Karte ${id}` });
const hand = () => within(screen.getByRole('group', { name: 'Deine Karten' })).queryAllByRole('button');
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const prompt = () => screen.getByTestId('prompt-text').textContent;
const until = (text: string) => waitFor(() => expect(prompt()).toBe(text));
const total = (name: string) => screen.getByTestId(`total-${name}`).textContent;
const said = (name: string) => within(screen.getByRole('group', { name })).queryByRole('status')?.textContent;
const ev = (type: string, seat: number, extra: Partial<GameEvent> = {}): GameEvent => ({ type, seat, ...extra });

describe('18. bidding', () => {
  it('offers a button per legal action and shows the announcements and the current bid', async () => {
    const first = view({ legal_actions: [{ type: 'fort' }, { type: 'solo' }, { type: 'soloUlti', ulti: 1 }] });
    const raise = view({
      legal_actions: [{ type: 'gut' }, { type: 'hoeher' }],
      bidding: {
        stage: 'steigern', holder: 2, name: 'Cego', factor: 1, next: { name: 'eine Halbe', factor: 2 },
        said: { 1: ev('fort', 1), 2: ev('selbst', 2, { name: 'Cego' }) },
      },
    });
    const events = [ev('fort', 0), ev('fort', 1), ev('selbst', 2, { name: 'Cego' })];
    const server = fakeServer({ create: [game(first)], act: [game(raise, events, 1)] });
    const user = userEvent.setup();
    render(<App />);
    await until('Deine Ansage:');
    expect(button('Solo-Ulti (1er)')).toBeTruthy();
    await user.click(button('Fort'));

    await waitFor(() => expect(button('Gut')).toBeTruthy());
    expect(button('Höher: eine Halbe (×2)')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Solo' })).toBeNull();
    expect(said('Resi')).toBe('Fort!');
    expect(said('Bärbel')).toBe('Selbst: Cego!');
    expect(screen.getByText('Gebot: Cego (×1) bei Bärbel')).toBeTruthy();

    expect(server.actions()[0].body).toEqual({ version: 0, type: 'fort' });
  });
});

describe('19. exchange with laid-open cards', () => {
  it('chooses the open card and the kept card, confirms and discards', async () => {
    const halbe = contract('eine Halbe', 0, { id: 'halbe', factor: 2 });
    const keep = view({
      phase: 'keep', declarer: 0, contract: halbe,
      legal_actions: [1, 2].flatMap((shown) => range(1, 11).filter((k) => k !== shown)
        .map((k) => ({ type: 'behalten', cards: [k], shown: [shown] }))),
    });
    const twelve = [1, 3, ...range(20, 29)];
    const discard = view({
      phase: 'discard', declarer: 0, contract: halbe, hand: twelve, shown: [1], leger_size: 0,
      legal_actions: range(20, 29).map((c) => ({ type: 'druecken', card: c })),
    });
    const after = playing([1], { contract: halbe, shown: [1], hand: [1, 3, ...range(21, 29)] });
    const server = fakeServer({
      create: [game(keep)],
      act: [game(discard, [ev('exchange', 0, { shown: [1] })], 1), game(after, [], 2)],
    });
    const user = userEvent.setup();
    render(<App />);
    await until('Wähle 1 Karte, die du offen legst.');
    const confirm = (name: string) => button(name) as HTMLButtonElement;
    expect(confirm('Offen legen').disabled).toBe(true);
    await user.click(card(5));  // not offered as an open card
    expect(confirm('Offen legen').disabled).toBe(true);
    await user.click(card(1));
    await user.click(confirm('Offen legen'));

    await until('Wähle 1 Karte, die du behältst.');
    expect(confirm('Behalten').disabled).toBe(true);
    await user.click(card(3));
    await user.click(confirm('Behalten'));

    await until('Drücke eine Karte.');
    expect(hand()).toHaveLength(12);
    await user.click(card(3));  // not a found card
    await user.click(card(20));
    await until('Du bist am Zug.');
    expect(hand()).toHaveLength(11);
    expect(server.actions().map((r) => r.body)).toEqual([
      { version: 0, type: 'behalten', cards: [3], shown: [1] },
      { version: 1, type: 'druecken', card: 20 },
    ]);
  });
});

const solo = contract('Solo', 1, { id: 'solo', kind: 'solo', factor: null });
const result: Result = {
  kind: 'solo', won: false, declarer_points: 34, fach: 2, factor: 1, game: -10, ulti_won: null, ulti: 0,
  payments: [10, -30, 10, 10],
};
const done = (round: number, totals: number[], game_over = false) => view({
  phase: 'done', declarer: 1, contract: solo, hand: [], hand_sizes: [0, 0, 0, 0], leger_size: 10,
  legal_actions: [], result, round, totals, game_over,
  history: [{ round, contract: 'Solo', declarer: 1, payments: result.payments }],
});

describe('20. round end', () => {
  it('shows breakdown and payments; "Nächste Runde" deals round 2 with the new totals', async () => {
    const next = view({ round: 2, dealer: 0, vorhand: 1, totals: [10, -30, 10, 10] });
    const server = fakeServer({
      create: [game(playing([1]))],
      act: [game(done(1, [10, -30, 10, 10]), [], 1)],
      rounds: [game(next, [], 2)],
    });
    const user = userEvent.setup();
    render(<App />);
    await until('Du bist am Zug.');
    expect(screen.getByText('Runde 1/12')).toBeTruthy();
    await user.click(card(1));

    const plaque = within(await screen.findByRole('dialog'));
    expect(plaque.getByRole('heading', { name: 'Gewonnen!' })).toBeTruthy();
    expect(plaque.getByText('Solo · Resi hat verloren')).toBeTruthy();
    expect(plaque.getByText('Resi hat 34 von 79 Punkten.')).toBeTruthy();
    expect(plaque.getByText('2 Fach × 5 × 1 = 10')).toBeTruthy();
    expect(plaque.getByRole('row', { name: 'Resi -30 -30' })).toBeTruthy();
    expect(plaque.getByRole('row', { name: 'Du +10 +10' })).toBeTruthy();
    await user.click(plaque.getByRole('button', { name: 'Nächste Runde' }));

    await until('Deine Ansage:');
    expect(screen.getByText('Runde 2/12')).toBeTruthy();
    expect(total('Du')).toBe('+10');
    expect(total('Resi')).toBe('-30');
    expect(server.requests.at(-1)).toMatchObject({ method: 'POST', url: '/api/games/g1/rounds', body: { version: 1 } });
  });
});

describe('21. game end', () => {
  it('shows the final ranking and "Neues Spiel"', async () => {
    fakeServer({
      create: [game(playing([1])), game(view(), [], 0, 'g2')],
      act: [game(done(12, [50, -90, 50, -10], true), [], 1)],
    });
    const user = userEvent.setup();
    render(<App />);
    await until('Du bist am Zug.');
    await user.click(card(1));

    const plaque = within(await screen.findByRole('dialog'));
    const ranking = within(plaque.getByRole('list', { name: 'Endstand' })).getAllByRole('listitem');
    expect(ranking.map((li) => li.textContent)).toEqual(['1. Du +50', '1. Bärbel +50', '3. Xaver -10', '4. Resi -90']);
    expect(plaque.queryByRole('button', { name: 'Nächste Runde' })).toBeNull();
    await user.click(plaque.getByRole('button', { name: 'Neues Spiel' }));
    await until('Deine Ansage:');
    expect(total('Du')).toBe('0');
  });
});

describe('22. reload', () => {
  it('resumes the running game', async () => {
    const running = playing([2], { hand: range(2, 11), round: 5, totals: [20, -20, 0, 0] });
    const server = fakeServer({ create: [game(playing([1]))], read: [game(running, [], 7)] });
    const first = render(<App />);
    await until('Du bist am Zug.');
    first.unmount();

    render(<App />);
    await waitFor(() => expect(hand()).toHaveLength(10));
    await until('Du bist am Zug.');
    expect(screen.getByText('Runde 5/12')).toBeTruthy();
    expect(total('Du')).toBe('+20');
    expect(server.requests.filter((r) => r.url === '/api/games')).toHaveLength(1);
    expect(server.requests.at(-1)).toMatchObject({ method: 'GET', url: '/api/games/g1' });
  });

  it('starts a new game for an unknown id', async () => {
    sessionStorage.setItem('cego.game', 'gone');
    fakeServer({ create: [game(view())], read: [{ status: 404, detail: 'Spiel nicht gefunden' }] });
    render(<App />);
    await until('Deine Ansage:');
    expect(sessionStorage.getItem('cego.game')).toBe('g1');
  });
});
