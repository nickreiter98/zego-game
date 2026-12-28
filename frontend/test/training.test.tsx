// Acceptance examples of specs/training/spec.md, slice 1. Numbers are those of the spec.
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
    await go('#training/3/uebung');  // no exercises yet: the chapter itself
    await reads('Zählen');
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
