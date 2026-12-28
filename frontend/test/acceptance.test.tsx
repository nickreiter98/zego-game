// The acceptance examples of specs/stube-table/spec.md, numbered as there.
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import type { GameEvent } from '../src/api';
import { fakeServer, game, playing, range, view } from './server';

const card = (id: number) => screen.getByRole('button', { name: `Karte ${id}` });
const hand = () => within(screen.getByRole('group', { name: 'Deine Karten' })).queryAllByRole('button');
const button = (name: string) => screen.getByRole('button', { name });
const backs = (seat: string) => screen.getByRole('group', { name: seat }).querySelectorAll('.back').length;
const tally = (seat: string) => screen.getByTestId(`tally-${seat}`).textContent;
const prompt = () => screen.getByTestId('prompt-text').textContent;
const trick = () => document.querySelectorAll('.played').length;
const badge = (seat: string) => within(screen.getByRole('group', { name: seat })).queryByText('spielt');
const until = (text: string) => waitFor(() => expect(prompt()).toBe(text));
const ev = (type: string, seat: number, extra: Partial<GameEvent> = {}): GameEvent => ({ type, seat, ...extra });

describe('loading', () => {
  it('shows that the Stube is being heated, without controls', async () => {
    fakeServer({ create: [game(view())] });
    render(<App />);
    expect(screen.getByText('Die Stube wird eingeheizt …')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    await until('Deine Ansage:'); // let the load finish before the next test
  });
});

describe('2. new game', () => {
  it('deals 11 face-up cards, 11 backs per bot and 10 to the Leger, then asks for a bid', async () => {
    fakeServer({ create: [game(view())] });
    render(<App />);
    await screen.findByText('Es wird gegeben …');
    expect((button('Neues Spiel') as HTMLButtonElement).disabled).toBe(true);
    await until('Deine Ansage:');
    expect(hand()).toHaveLength(11);
    for (const name of ['Resi', 'Bärbel', 'Xaver']) expect(backs(name)).toBe(11);
    expect(screen.getByText('Leger · 10')).toBeTruthy();
    expect(button('Fort')).toBeTruthy();
    expect(button('Solo')).toBeTruthy();
  });
});

describe('movement', () => {
  it('deals from the Leger to the seats already when the page opens', async () => {
    const flights = vi.fn(() => ({ finished: Promise.resolve() }));
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    Element.prototype.animate = flights as never;
    fakeServer({ create: [game(view())] });
    render(<App />);
    await until('Deine Ansage:');
    expect(flights).toHaveBeenCalledTimes(12);
    delete (Element.prototype as Partial<Element>).animate;
  });
});

const cegoEvents = [ev('fort', 0), ev('fort', 1), ev('fort', 2), ev('fort', 3), ev('contract', 0, { name: 'Cego' })];
const keepView = view({
  phase: 'keep', declarer: 0, contract: 'Cego',
  legal_actions: [{ type: 'behalten', cards: [1, 2] }],
});

describe('3. Cego', () => {
  it('takes the Leger, discards one card and starts play', async () => {
    const twelve = [1, 2, ...range(20, 29)];
    const discard = view({
      phase: 'discard', declarer: 0, contract: 'Cego', hand: twelve, leger_size: 0,
      legal_actions: twelve.map((c) => ({ type: 'druecken', card: c })),
    });
    const server = fakeServer({
      create: [game(view())],
      act: [
        game(keepView, cegoEvents, 1),
        game(discard, [ev('exchange', 0)], 2),
        game(playing(range(20, 29), { hand: [2, ...range(20, 29)] }), [], 3),
      ],
    });
    const user = userEvent.setup();
    render(<App />);
    await until('Deine Ansage:');

    await user.click(button('Fort'));
    await until('Wähle 2 Karten, die du behältst.');
    expect(screen.getByText('Cego · du spielst')).toBeTruthy();

    await user.click(card(1));
    await user.click(card(2));
    await user.click(button('Behalten'));
    await until('Drücke eine Karte.');
    expect(hand()).toHaveLength(12);
    expect(screen.queryByText(/^Leger ·/)).toBeNull();

    await user.click(card(1));
    await until('Du bist am Zug.');
    expect(hand()).toHaveLength(11);
    expect(server.actions().map((r) => r.body)).toEqual([
      { version: 0, type: 'fort' },
      { version: 1, type: 'behalten', cards: [1, 2] },
      { version: 2, type: 'druecken', card: 1 },
    ]);
  });
});

describe('4. keep limit', () => {
  it('drops the first pick at the third and enables "Behalten" only with 2', async () => {
    fakeServer({ create: [game(keepView)] });
    const user = userEvent.setup();
    render(<App />);
    await until('Wähle 2 Karten, die du behältst.');
    const keep = () => (button('Behalten') as HTMLButtonElement).disabled;
    const picked = () => hand().filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.title);

    expect(keep()).toBe(true);
    await user.click(card(1));
    expect(keep()).toBe(true);
    await user.click(card(2));
    expect(keep()).toBe(false);
    await user.click(card(3));
    expect(picked()).toEqual(['Karte 2', 'Karte 3']);
    await user.click(card(3));
    expect(keep()).toBe(true);
  });
});

describe('5. a bot\'s Solo', () => {
  it('shows the bubble, the contract and the badge, then bots play until your turn', async () => {
    const events = [
      ev('fort', 0), ev('fort', 1), ev('solo', 2), ev('contract', 2, { name: 'Solo' }),
      ev('karte', 2, { card: 40 }), ev('karte', 3, { card: 41 }),
    ];
    const after = playing([1], {
      declarer: 2, contract: 'Solo', leger_size: 10, hand_sizes: [11, 11, 10, 10],
      trick: [{ seat: 2, card: 40 }, { seat: 3, card: 41 }],
    });
    fakeServer({ create: [game(view())], act: [game(after, events, 1)] });
    const user = userEvent.setup();
    render(<App />);
    await until('Deine Ansage:');
    await user.click(button('Fort'));

    await screen.findByText('Solo!');
    expect(within(screen.getByRole('group', { name: 'Bärbel' })).getByText('Solo!')).toBeTruthy();
    expect(prompt()).toBe('');

    await until('Du bist am Zug.');
    expect(screen.getByText('Solo · Bärbel spielt')).toBeTruthy();
    expect(badge('Bärbel')).toBeTruthy();
    expect(badge('Resi')).toBeNull();
    expect(trick()).toBe(2);
    expect(backs('Bärbel')).toBe(10);
  });
});

describe('6. following suit', () => {
  it('dims a card that is not legal and sends nothing', async () => {
    const server = fakeServer({ create: [game(playing([2]))] });
    const user = userEvent.setup();
    render(<App />);
    await until('Du bist am Zug.');
    expect(card(1).classList.contains('blocked')).toBe(true);
    expect(card(1).getAttribute('aria-disabled')).toBe('true');
    expect(card(2).classList.contains('blocked')).toBe(false);
    await user.click(card(1));
    expect(server.actions()).toHaveLength(0);
  });
});

describe('7. double click', () => {
  it('sends exactly one action', async () => {
    const after = playing([2], { hand: range(2, 11) });
    const server = fakeServer({ create: [game(playing([1]))], act: [game(after, [ev('karte', 0, { card: 1 })], 1)] });
    const user = userEvent.setup();
    render(<App />);
    await until('Du bist am Zug.');
    await user.dblClick(card(1));
    await waitFor(() => expect(hand()).toHaveLength(10));
    await until('Du bist am Zug.');
    expect(server.actions()).toHaveLength(1);
  });
});

describe('8. trick', () => {
  it('goes to the winner, leaves the table empty and grows the tally by one', async () => {
    const before = playing([1], {
      hand_sizes: [11, 10, 10, 10],
      trick: [{ seat: 1, card: 40 }, { seat: 2, card: 41 }, { seat: 3, card: 42 }],
    });
    const after = playing([2], { hand: range(2, 11), hand_sizes: [10, 10, 10, 10], tricks_won: [1, 0, 0, 0] });
    fakeServer({ create: [game(before)], act: [game(after, [ev('karte', 0, { card: 1 }), ev('trick', 0)], 1)] });
    const user = userEvent.setup();
    render(<App />);
    await until('Du bist am Zug.');
    expect(trick()).toBe(3);
    expect(tally('Du')).toBe('–');

    await user.click(card(1));
    await waitFor(() => expect(trick()).toBe(4));
    await waitFor(() => expect(trick()).toBe(0));
    await waitFor(() => expect(tally('Du')).toBe('|'));
    expect(tally('Resi')).toBe('–');
  });
});

const ending = (declarer: number, points: number, won: boolean) => game(view({
  phase: 'done', declarer, contract: declarer ? 'Solo' : 'Cego', hand: [], hand_sizes: [0, 0, 0, 0],
  leger_size: 0, legal_actions: [], result: { points, won },
}), [], 1);

async function finish(declarer: number, points: number, won: boolean) {
  fakeServer({ create: [game(playing([1])), game(view(), [], 0, 'g2')], act: [ending(declarer, points, won)] });
  const user = userEvent.setup();
  render(<App />);
  await until('Du bist am Zug.');
  await user.click(card(1));
  return { user, plaque: within(await screen.findByRole('dialog')) };
}

describe('9. result', () => {
  it('counts your own win', async () => {
    const { plaque } = await finish(0, 44, true);
    expect(plaque.getByRole('heading', { name: 'Gewonnen!' })).toBeTruthy();
    expect(plaque.getByText('Du hast 44 von 79 Punkten.')).toBeTruthy();
    expect(screen.getByText('Du: 1 gewonnen · 0 verloren')).toBeTruthy();
  });

  it('counts a bot\'s loss as your win', async () => {
    const { plaque } = await finish(1, 30, false);
    expect(plaque.getByRole('heading', { name: 'Gewonnen!' })).toBeTruthy();
    expect(plaque.getByText('Resi hat 30 von 79 Punkten.')).toBeTruthy();
    expect(screen.getByText('Du: 1 gewonnen · 0 verloren')).toBeTruthy();
  });

  it('counts a bot\'s win as your loss', async () => {
    const { plaque } = await finish(3, 50, true);
    expect(plaque.getByRole('heading', { name: 'Verloren' })).toBeTruthy();
    expect(screen.getByText('Du: 0 gewonnen · 1 verloren')).toBeTruthy();
  });

  it('can be closed to look at the table, and keeps the record for the next round', async () => {
    const { user } = await finish(0, 44, true);
    await user.click(button('Tisch ansehen'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button('Neue Runde'));
    await user.click(button('Neue Runde'));
    await until('Deine Ansage:');
    expect(screen.getByText('Du: 1 gewonnen · 0 verloren')).toBeTruthy();
  });

  it('keeps the focus inside the plaque when its text is clicked', async () => {
    const { user, plaque } = await finish(0, 44, true);
    await waitFor(() => expect(document.activeElement).toBe(button('Neue Runde')));
    await user.click(plaque.getByText('Du hast 44 von 79 Punkten.'));
    expect(document.activeElement).toBe(button('Neue Runde'));
  });

  it('keeps the focus inside the plaque', async () => {
    const { user } = await finish(0, 44, true);
    const [again, look] = [button('Neue Runde'), button('Tisch ansehen')];
    await waitFor(() => expect(document.activeElement).toBe(again));
    await user.tab();
    expect(document.activeElement).toBe(look);
    await user.tab();
    expect(document.activeElement).toBe(again);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(look);
  });
});

describe('10. backend down', () => {
  const message = 'Der Server antwortet nicht. Läuft das Backend?';

  it('says so and starts a game once the backend runs', async () => {
    const server = fakeServer({ create: [game(view())] });
    server.setDown(true);
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(message);
    server.setDown(false);
    await user.click(button('Nochmal versuchen'));
    await until('Deine Ansage:');
  });

  it('says the same when the dev proxy answers with an empty 500', async () => {
    fakeServer({ create: [{ status: 500 }] });
    render(<App />);
    await screen.findByText(message);
    expect(button('Nochmal versuchen')).toBeTruthy();
  });
});

describe('11. outdated state', () => {
  it('reloads the game on 409, shows the message and lets you continue', async () => {
    const server = fakeServer({
      create: [game(playing([1]))],
      act: [{ status: 409, detail: 'Veralteter Stand' }, game(playing([3], { hand: range(3, 11) }), [], 6)],
      read: [game(playing([2], { hand: range(2, 11) }), [], 5)],
    });
    const user = userEvent.setup();
    render(<App />);
    await until('Du bist am Zug.');
    await user.click(card(1));
    await until('Veralteter Stand');
    await waitFor(() => expect(hand()).toHaveLength(10));
    expect(server.requests.at(-1)).toMatchObject({ method: 'GET', url: '/api/games/g1' });

    await user.click(card(2));
    await waitFor(() => expect(hand()).toHaveLength(9));
    expect(server.actions().at(-1)!.body).toEqual({ version: 5, type: 'karte', card: 2 });
    await until('Du bist am Zug.');
  });

  it('starts over with "Neues Spiel" after a 404', async () => {
    fakeServer({
      create: [game(playing([1])), game(view(), [], 0, 'g2')],
      act: [{ status: 404, detail: 'Spiel nicht gefunden' }],
    });
    const user = userEvent.setup();
    render(<App />);
    await until('Du bist am Zug.');
    await user.click(card(1));
    await until('Spiel nicht gefunden');
    await user.click(button('Neues Spiel'));
    await until('Deine Ansage:');
  });
});

describe('13. mute', () => {
  it('stays muted after a reload and plays no sound', async () => {
    const sounds = vi.fn();
    const node = () => {
      const self: any = { connect: () => self, start: sounds, stop() {}, frequency: {}, gain: {
        setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } };
      return self;
    };
    vi.stubGlobal('AudioContext', class {
      currentTime = 0; sampleRate = 8000; destination = {};
      resume = async () => {};
      createOscillator = node; createGain = node; createBiquadFilter = node; createBufferSource = node;
      createBuffer = (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
    });
    const open = async () => {
      vi.resetModules(); // a reload reads the stored setting again
      const Fresh = (await import('../src/App')).default;
      fakeServer({ create: [game(view())], act: [game(keepView, cegoEvents, 1)] });
      return render(<Fresh />);
    };
    const bid = async () => {
      await until('Deine Ansage:');
      await userEvent.click(button('Fort'));
      await until('Wähle 2 Karten, die du behältst.');
    };

    const first = await open();
    await until('Deine Ansage:');
    await userEvent.click(button('Ton an'));
    expect(button('Ton aus')).toBeTruthy();
    first.unmount();

    await open();
    await until('Deine Ansage:');
    expect(button('Ton aus')).toBeTruthy();
    sounds.mockClear();
    await bid();
    expect(sounds).not.toHaveBeenCalled();

    await userEvent.click(button('Ton aus'));
    cleanup();
    await open();
    await bid();
    expect(sounds).toHaveBeenCalled(); // the fake would have noticed a sound
  });
});
