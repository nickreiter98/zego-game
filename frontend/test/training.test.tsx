// Acceptance examples of specs/training/spec.md, slices 1 and 2. Numbers are those of the spec.
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { fakeServer, game, playing, view } from './server';

// The names as the server lists them.
const suit = (name: string) => ['Hanor', 'Dame', 'Ritter', 'Bue'].map((rank) => `${name}-${rank}`);
const two = (n: number) => String(n).padStart(2, '0');
const NAMES = [
  'Gstiess', 'Mund', ...Array.from({ length: 19 }, (_, i) => `Truck${two(20 - i)}`), 'Geiss',
  ...['Karo', 'Herz', 'Pig', 'Kreuz'].flatMap(suit),
  ...['Karo', 'Herz'].flatMap((s) => [4, 3, 2, 1].map((n) => `${s}-${two(n)}`)),
  ...['Pig', 'Kreuz'].flatMap((s) => [10, 9, 8, 7].map((n) => `${s}-${two(n)}`)),
];
const cards = NAMES.map((name, i) => ({ id: i + 1, name, img: `/cards/${i + 1}.png` }));
const id = (name: string) => NAMES.indexOf(name) + 1;

const TITLES = ['Worum geht’s?', 'Die Karten und ihre Werte', 'Reihum: Geben und Stechen', 'Zählen',
  'Ansagen: wer spricht wann', 'Cego und der Leger', 'Die höheren Spiele', 'Steigern', 'Solo, Gegensolo, Ulti',
  'Sonderspiele und Räuber', 'Abrechnen', 'Deine erste Runde'];

const go = (hash: string) => act(async () => {
  location.hash = hash;
  await new Promise((done) => setTimeout(done, 5));
});
const link = (name: string | RegExp) => screen.getByRole('link', { name });
const modes = () => within(screen.getByRole('navigation', { name: 'Bereich' }));
const contents = () => within(screen.getByRole('navigation', { name: 'Kapitel' }));
const chapterTitle = () => document.querySelector('.title')?.textContent;
const reads = (title: string) => waitFor(() => expect(chapterTitle()).toBe(title));
const atTable = () => waitFor(() => expect(screen.getByTestId('prompt-text').textContent).toBe('Deine Ansage:'));
const handNames = () => within(screen.getByRole('group', { name: 'Deine Karten' })).getAllByRole('img')
  .map((img) => img.getAttribute('alt'));

describe('training, slice 1', () => {
  it('1: a first visit shows the start page with two choices and creates no game', async () => {
    const server = fakeServer({ cards });
    location.hash = '';
    render(<App />);
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(link(/^Training/)).toBeTruthy();
    expect(link(/^Spielen/)).toBeTruthy();
    await new Promise((done) => setTimeout(done, 20));
    expect(server.requests).toHaveLength(0);
  });

  it('2: the running game is the same after a visit to the training, also after a reload', async () => {
    const running = game(playing([id('Truck07')], { hand: [id('Truck07'), id('Pig-Hanor')] }), [], 3);
    const server = fakeServer({ cards, create: [game(view())], read: [running, running] });
    const app = render(<App />);
    await atTable();
    await userEvent.click(modes().getByRole('link', { name: 'Training' }));
    await waitFor(() => expect(chapterTitle()).toBeTruthy());
    await userEvent.click(modes().getByRole('link', { name: 'Spielen' }));
    await waitFor(() => expect(handNames()).toEqual(['Trumpf 7', 'Pik König']));

    app.unmount();
    render(<App />);
    await waitFor(() => expect(handNames()).toEqual(['Trumpf 7', 'Pik König']));
    expect(server.requests.filter((r) => r.method === 'POST')).toHaveLength(1);
    expect(server.requests.filter((r) => r.url === '/api/games/g1')).toHaveLength(2);
  });

  it('3: leaving while a card flies ends the replay; the table then shows the server state', async () => {
    const errors = vi.spyOn(console, 'error');
    let land = () => {};
    const flights = vi.fn(() => ({ finished: new Promise<void>((done) => { land = done; }) }));
    const after = game(playing([], { hand: [id('Pig-Hanor')], to_move: 1 }), [], 1);
    const server = fakeServer({
      cards,
      create: [game(playing([id('Truck07')], { hand: [id('Truck07'), id('Pig-Hanor')] }))],
      act: [game(after.view, [
        { type: 'karte', seat: 0, card: id('Truck07') }, { type: 'karte', seat: 1, card: id('Truck08') },
      ], 1)],
      read: [after],
    });
    render(<App />);
    await waitFor(() => expect(handNames()).toHaveLength(2));
    await waitFor(() => expect((screen.getByRole('button', { name: 'Neues Spiel' }) as HTMLButtonElement).disabled).toBe(false));
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    Element.prototype.animate = flights as never;

    await userEvent.click(screen.getByRole('button', { name: 'Trumpf 7' }));
    await waitFor(() => expect(flights).toHaveBeenCalledTimes(1));
    await userEvent.click(modes().getByRole('link', { name: 'Training' }));
    await waitFor(() => expect(chapterTitle()).toBeTruthy());
    await userEvent.click(modes().getByRole('link', { name: 'Spielen' }));
    await waitFor(() => expect(handNames()).toEqual(['Pik König']));
    await act(async () => {
      land();
      await new Promise((done) => setTimeout(done, 100));
    });

    expect(flights).toHaveBeenCalledTimes(1);
    expect(handNames()).toEqual(['Pik König']);
    expect(server.actions()).toHaveLength(1);
    expect(errors).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('4: all 12 chapters are readable from the contents, and Zurück and Weiter lead through', async () => {
    fakeServer({ cards });
    location.hash = '#training/0';
    render(<App />);
    for (const title of [...TITLES].reverse()) {
      await userEvent.click(contents().getByRole('link', { name: new RegExp(title.replace('?', '\\?')) }));
      await reads(title);
    }
    expect(screen.queryByRole('link', { name: '← Zurück' })).toBeNull();
    for (const title of TITLES.slice(1)) {
      await userEvent.click(link(`Weiter: ${title} →`));
      await reads(title);
    }
    expect(link('Ab an den Tisch!').getAttribute('href')).toBe('#spielen');
    await userEvent.click(link('← Zurück'));
    await reads(TITLES[10]);
  });

  it('4: an unknown number shows the chapter read last', async () => {
    fakeServer({ cards });
    location.hash = '#training/3';
    render(<App />);
    await reads('Zählen');
    await go('#training/99');
    await reads('Zählen');
    await go('#training');
    await reads('Zählen');
    await go('#training/4/uebung');  // a chapter without an exercise: the chapter itself
    await reads('Ansagen: wer spricht wann');
    expect(screen.queryByRole('link', { name: 'Jetzt selbst probieren' })).toBeNull();
  });

  it('5: Weiter ticks a reading chapter for good, but not an exercise chapter', async () => {
    fakeServer({ cards });
    location.hash = '#training/0';
    const app = render(<App />);
    const ticked = () => TITLES.map((_, i) => i + 1)
      .filter((n) => contents().getAllByRole('link')[n - 1].textContent!.startsWith('✓'));
    for (const title of TITLES.slice(1)) await userEvent.click(link(`Weiter: ${title} →`));
    await userEvent.click(link('Ab an den Tisch!'));
    await go('#training/0');
    expect(ticked()).toEqual([1, 5, 7, 8, 9, 10, 11]);

    app.unmount();
    render(<App />);
    expect(ticked()).toEqual([1, 5, 7, 8, 9, 10, 11]);
  });

  it('6: Spielformen lists 15 games in three groups; Escape closes and the game stays', async () => {
    const server = fakeServer({ cards, create: [game(view())] });
    render(<App />);
    await atTable();
    const open = screen.getByRole('button', { name: 'Spielformen' });
    await userEvent.click(open);
    const dialog = screen.getByRole('dialog', { name: 'Spielformen' });
    expect([...dialog.querySelectorAll('h4')].map((h) => h.textContent))
      .toEqual(['Mit dem Leger', 'Aus der Hand', 'Sonderspiele und Räuber']);
    const forms = [...dialog.querySelectorAll('details')];
    expect(forms).toHaveLength(15);
    expect(forms.filter((f) => f.open)).toHaveLength(0);
    await userEvent.click(forms[0].querySelector('summary')!);
    expect(forms.map((f) => f.open).indexOf(true)).toBe(0);

    const reached = new Set<Element>();
    for (let i = 0; i < 18; i++) {
      await userEvent.tab();
      reached.add(document.activeElement!);
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    expect(forms.every((f) => reached.has(f.querySelector('summary')!))).toBe(true);
    expect(reached.has(within(dialog).getByRole('link', { name: 'Ausführlich im Training' }))).toBe(true);

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(handNames()).toHaveLength(11);
    expect(server.requests.filter((r) => r.method === 'POST')).toHaveLength(1);
  });

  it('7: cards are named in German, never Truck, Pig or Hanor', async () => {
    fakeServer({
      cards,
      create: [game(playing([id('Truck07')], {
        hand: [id('Truck07'), id('Pig-Hanor'), id('Gstiess'), id('Geiss'), id('Herz-Bue'), id('Pig-07')],
      }))],
    });
    const spoken = () => [document.body.textContent, ...[...document.querySelectorAll('[alt], [title], [aria-label]')]
      .flatMap((e) => ['alt', 'title', 'aria-label'].map((a) => e.getAttribute(a)))].join(' ');
    render(<App />);
    await waitFor(() => expect(handNames())
      .toEqual(['Trumpf 7', 'Pik König', 'Gstieß', 'Geiß', 'Herz Bube', 'Pik 7']));
    expect(spoken()).not.toMatch(/Truck|Pig|Hanor/);

    for (const [i, title] of TITLES.entries()) {
      await go(`#training/${i}`);
      await reads(title);
      expect(spoken()).not.toMatch(/Truck|Pig|Hanor/);
    }
    await go('#training/1');
    await waitFor(() => expect(screen.getByRole('img', { name: 'Herz König' })).toBeTruthy());
  });

  // Layout only: jsdom has no layout. tools/check_layout.py measures it in a real browser.
  it.skip('17: at 390 px no view scrolls sideways, the switch and the contents are reachable', () => {});
});

const say = () => screen.getByRole('region', { name: 'Resi erklärt' }).textContent;
const wrongTone = () => screen.getByRole('region', { name: 'Resi erklärt' }).classList.contains('wrong');
const answer = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const asks = (n: number, of: number) => waitFor(() => expect(screen.getByText(`Frage ${n} von ${of}`)).toBeTruthy());
const onward = () => answer('Nächste Frage');
const ticked = (title: string) => contents().getByRole('link', { name: new RegExp(title) }).textContent!.startsWith('✓');

/** Wrong first: explanation, same question. Then right: explanation, on to the next. */
async function solve(questions: { wrong: string; right: string; why: string }[], title: string) {
  for (const [i, { wrong, right, why }] of questions.entries()) {
    await asks(i + 1, questions.length);
    expect(ticked(title)).toBe(false);
    await answer(wrong);
    expect(say()).toContain(why);
    expect(wrongTone()).toBe(true);
    expect(screen.queryByRole('button', { name: 'Nächste Frage' })).toBeNull();
    await asks(i + 1, questions.length);
    await answer(right);
    expect(say()).toContain(why);
    expect(wrongTone()).toBe(false);
    if (i < questions.length - 1) await onward();
  }
  expect(ticked(title)).toBe(true);
}

describe('training, slice 2', () => {
  it('8: card height: a right card leads on, a wrong one is explained and asked again; tick after question 5', async () => {
    fakeServer({ cards });
    location.hash = '#training/1';
    const app = render(<App />);
    await userEvent.click(link('Jetzt selbst probieren'));
    expect(location.hash).toBe('#training/1/uebung');
    await solve([
      { wrong: 'Herz 4', right: 'Herz 1', why: 'Bei den roten Farben zählt’s rückwärts.' },
      { wrong: 'Kreuz 7', right: 'Kreuz 10', why: 'Schwarz läuft, wie du’s gewohnt bist.' },
      { wrong: 'Karo 1', right: 'Karo Bube', why: 'Jedes Bild steht über jeder Leeren.' },
      { wrong: 'Herz König', right: 'Trumpf 2', why: 'Auch der kleinste Trumpf sticht jeden König.' },
      { wrong: 'Mund', right: 'Gstieß', why: 'Über dem Gstieß ist nur der Himmel.' },
    ], 'Die Karten und ihre Werte');
    app.unmount();
    render(<App />);
    expect(ticked('Die Karten und ihre Werte')).toBe(true);
  });

  it('8: the question survives switching and a reload, and the quiz can be repeated', async () => {
    fakeServer({ cards, create: [game(view())] });
    location.hash = '#training/1/uebung';
    const app = render(<App />);
    await answer('Herz 1');
    await onward();
    await asks(2, 5);
    await userEvent.click(modes().getByRole('link', { name: 'Spielen' }));
    await atTable();
    await go('#training/1/uebung');
    await asks(2, 5);
    app.unmount();
    render(<App />);
    await asks(2, 5);
    for (const right of ['Kreuz 10', 'Karo Bube', 'Trumpf 2']) { await answer(right); await onward(); }
    await answer('Gstieß');
    await answer('Fertig');
    await answer('Nochmal von vorn');
    await asks(1, 5);
    expect(ticked('Die Karten und ihre Werte')).toBe(true);
  });

  it('9: counting: three tricks of 9, 6 and 5 points with three proposals each', async () => {
    fakeServer({ cards });
    location.hash = '#training/3';
    render(<App />);
    await userEvent.click(link('Jetzt selbst probieren'));
    await asks(1, 3);
    const trick = () => within(screen.getByRole('group', { name: 'Der Stich' })).getAllByRole('img')
      .map((img) => img.getAttribute('alt'));
    const proposals = () => within(screen.getByRole('group', { name: 'Wie viele Punkte?' })).getAllByRole('button');
    await waitFor(() => expect(trick()).toEqual(['Herz König', 'Herz 2', 'Herz Dame', 'Herz 4']));
    expect(proposals()).toHaveLength(3);
    await solve([
      { wrong: '11 Punkte', right: '9 Punkte', why: 'Zusammen 9' },
      { wrong: '8 Punkte', right: '6 Punkte', why: 'Zusammen 6' },
      { wrong: '7 Punkte', right: '5 Punkte', why: 'Zusammen 5' },
    ], 'Zählen');
    await answer('Fertig');
    expect(say()).toContain('20 Punkte hast du. Für 40 fehlt dir noch mal so viel.');
  });
});

describe('training, slice 3: exercises at the table', () => {
  const hand = (...names: string[]) => names.map(id);

  /** An answer of /api/training. */
  const exercise = (over: Parameters<typeof playing>[1], say: string, o: { done?: boolean; version?: number; id?: string;
    events?: Parameters<typeof game>[1] } = {}) => ({
    ...game(view({ declarer: 0, leger_size: 0, legal_actions: [], ...over }), o.events, o.version ?? 0, o.id ?? 'u1'),
    lesson: { say, step: 1, steps: 3, done: !!o.done, expected: null },
  });
  const trick = (names: string[], say: string, version = 0) => exercise({
    phase: 'play', hand: hand(...names),
    legal_actions: names.map((n) => ({ type: 'karte', card: id(n) })),
  }, say, { version });

  const resi = () => screen.getByRole('region', { name: 'Resi erklärt' }).textContent;
  const says = (text: string) => waitFor(() => expect(resi()).toContain(text));
  const card = (name: string) => within(screen.getByRole('group', { name: 'Deine Karten' }))
    .getByRole('button', { name });
  const ticked = (title: string) => contents().getByRole('link', { name: new RegExp(title) }).textContent;

  it('10: three tricks one after another; a wrong card is explained and only the right one goes on', async () => {
    const first = trick(['Herz-03', 'Truck05'], 'Stich eins');
    const server = fakeServer({
      cards, create: [first], act: [
        { status: 422, detail: 'Herz liegt, also Herz.' },
        trick(['Truck03', 'Herz-Dame'], 'Stich zwei', 1),
        trick(['Truck02', 'Truck19'], 'Stich drei', 2),
        exercise({ phase: 'lesson_done', hand: hand('Truck02') }, 'Beides geht.', { done: true, version: 3 }),
      ],
    });
    location.hash = '#training/2/uebung';
    render(<App />);
    await says('Stich eins');
    expect(server.requests.find((r) => r.url === '/api/training')?.body).toEqual({ exercise: 'stich' });

    await userEvent.click(card('Trumpf 5'));
    await says('Herz liegt, also Herz.');
    expect(handNames()).toEqual(['Herz 3', 'Trumpf 5']);
    await userEvent.click(card('Herz 3'));
    await says('Stich zwei');
    await userEvent.click(card('Trumpf 3'));
    await says('Stich drei');
    expect(screen.queryByRole('button', { name: 'Weiter' })).toBeNull();
    await userEvent.click(card('Trumpf 19'));
    await says('Beides geht.');
    await userEvent.click(await screen.findByRole('button', { name: 'Weiter' }));
    await reads('Zählen');
    expect(ticked('Reihum')).toContain('✓');
    expect(server.actions()).toHaveLength(4);
  });

  const HAND = ['Truck20', 'Truck14', 'Herz-Hanor'];
  const keeping = () => exercise({
    phase: 'keep', hand: hand(...HAND),
    legal_actions: [[0, 1], [0, 2], [1, 2]].map((two) => (
      { type: 'behalten', cards: two.map((i) => id(HAND[i])), shown: [] })),
  }, 'Behalte zwei Karten.');

  async function keep(...names: string[]) {
    for (const name of names) await userEvent.click(card(name));
    await userEvent.click(screen.getByRole('button', { name: 'Behalten' }));
  }

  it('11: keeping trumps 20 and 14 and discarding the queen of hearts passes, ticks and leads on', async () => {
    const server = fakeServer({
      cards, create: [keeping()], act: [
        exercise({ phase: 'discard', hand: hand('Herz-Dame', 'Karo-04'),
          legal_actions: ['Herz-Dame', 'Karo-04'].map((n) => ({ type: 'druecken', card: id(n) })) },
        'Eine musst du drücken.', { version: 1 }),
        exercise({ phase: 'lesson_done', hand: hand('Karo-04') }, 'So macht man’s!', { done: true, version: 2 }),
      ],
    });
    location.hash = '#training/5/uebung';
    render(<App />);
    await says('Behalte zwei Karten.');
    await keep('Trumpf 20', 'Trumpf 14');
    await says('Eine musst du drücken.');
    await userEvent.click(card('Herz Dame'));
    await says('So macht man’s!');
    expect(server.actions().map((r) => r.body)).toEqual([
      { version: 0, type: 'behalten', cards: hand('Truck20', 'Truck14'), shown: [] },
      { version: 1, type: 'druecken', card: id('Herz-Dame') },
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    await reads('Die höheren Spiele');
    expect(ticked('Cego und der Leger')).toContain('✓');
  });

  it('12: a wrong choice shows Resi’s explanation and leaves the exercise as it was', async () => {
    const why = 'Den König zählst du auch, wenn du ihn weglegst.';
    const server = fakeServer({ cards, create: [keeping()], act: [{ status: 422, detail: why }] });
    location.hash = '#training/5/uebung';
    render(<App />);
    await says('Behalte zwei Karten.');
    await keep('Trumpf 20', 'Herz König');
    await says(why);
    expect(handNames()).toEqual(['Trumpf 20', 'Trumpf 14', 'Herz König']);
    expect(server.actions()).toHaveLength(1);
    expect(localStorage.getItem('cego.training.read')).toBeNull();
  });

  it('15: each exercise keeps its own id across switching and reload', async () => {
    const stich = trick(['Herz-03'], 'Stich eins');
    const leger = { ...keeping(), id: 'u2' };
    const server = fakeServer({ cards, create: [stich, leger], read: [stich, leger] });
    location.hash = '#training/2/uebung';
    const app = render(<App />);
    await says('Stich eins');
    await go('#training/5/uebung');
    await says('Behalte zwei Karten.');
    await go('#training/2/uebung');
    await says('Stich eins');
    app.unmount();
    location.hash = '#training/5/uebung';
    render(<App />);
    await says('Behalte zwei Karten.');
    expect(server.requests.filter((r) => r.method === 'GET' && r.url.startsWith('/api/training')).map((r) => r.url))
      .toEqual(['/api/training/u1', '/api/training/u2']);
  });

  it('16: without a server there is a retry; a lost exercise starts anew', async () => {
    const server = fakeServer({
      cards, create: [trick(['Herz-03'], 'Stich eins')], read: [{ status: 404, detail: 'Übung nicht gefunden' }],
    });
    sessionStorage.setItem('cego.training.stich', 'weg');
    server.setDown(true);
    location.hash = '#training/2/uebung';
    render(<App />);
    const retry = await screen.findByRole('button', { name: 'Nochmal versuchen' });
    expect(screen.getByText(/Der Server antwortet nicht/)).toBeTruthy();
    server.setDown(false);
    await userEvent.click(retry);
    await says('Stich eins');
    expect(sessionStorage.getItem('cego.training.stich')).toBe('u1');
  });
});
