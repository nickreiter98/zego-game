import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DECK, points, trumpId } from '../src/engine/cards.mjs';
import { apply, legalActions, newGame } from '../src/engine/game.mjs';
import { keepActions } from '../src/engine/exchange.mjs';
import { legalCards, trickWinner } from '../src/engine/play.mjs';
import { fach, gameValue, score, scoreRaeuber } from '../src/engine/scoring.mjs';
import { LADDER } from '../src/engine/rules.mjs';

const id = (name) => DECK.find((c) => c.name === name).id;
const plays = (...names) => names.map((name, seat) => ({ seat, card: id(name) }));

test('79 Punkte im Spiel', () => assert.equal(points(DECK.map((c) => c.id)), 79));

test('rot sticht die 1, schwarz die 10; Trumpf sticht Bild', () => {
  assert.equal(trickWinner(plays('Karo-04', 'Karo-01', 'Karo-02', 'Karo-03')), 1);
  assert.equal(trickWinner(plays('Pig-07', 'Pig-10', 'Pig-08', 'Pig-09')), 1);
  assert.equal(trickWinner(plays('Herz-Hanor', 'Geiss', 'Herz-Dame', 'Kreuz-Hanor')), 1);
});

test('offen ausgelegte Karten stechen nie', () => {
  assert.equal(trickWinner(plays('Herz-01', 'Herz-04', 'Herz-03', 'Kreuz-07'), [id('Herz-01')]), 2);
});

test('bedienen, sonst trumpfen, sonst frei', () => {
  const state = (hand) => ({
    toMove: 1, hands: [[], hand.map(id)], shown: [], contract: { declarer: 0 },
    trick: { cards: plays('Herz-Dame') },
  });
  const names = (s) => legalCards(s).map((c) => DECK[c - 1].name);
  assert.deepEqual(names(state(['Herz-01', 'Geiss', 'Pig-07'])), ['Herz-01']);
  assert.deepEqual(names(state(['Geiss', 'Truck05', 'Pig-07'])), ['Geiss', 'Truck05']);
  assert.deepEqual(names(state(['Kreuz-08', 'Pig-07'])), ['Kreuz-08', 'Pig-07']);
});

test('nach jedem Tausch hält der Spielmacher 11 Karten', () => {
  const hand = ['Geiss', 'Truck05', 'Herz-01', 'Herz-02', 'Pig-07', 'Pig-Dame', 'Karo-03', 'Kreuz-09', 'Truck10', 'Mund', 'Gstiess'].map(id);
  for (const { id: contract, keep, shown, discard } of LADDER) {
    const [first] = keepActions(hand, contract);
    assert.equal(first.keep.length, keep, contract);
    assert.equal(first.shown.length, shown, contract);
    assert.equal(keep + shown + 10 - discard, 11, contract);
  }
});

test('Fach und Spielwert (Beispiele der Schwarzwaldmeisterschaft)', () => {
  assert.deepEqual([39, 35, 34, 30, 9, 5, 2].map(fach), [1, 1, 2, 2, 7, 7, 7]);
  assert.equal(gameValue(fach(34), 2), 20); // Halbe verloren mit 34
  assert.equal(gameValue(fach(38), 3), 20); // Eine gewonnen mit 41
  assert.equal(gameValue(8, 1), 40); // Berg beim Cego
});

const trick = (winner, ...names) => ({ winner, cards: plays(...names) });

test('Solo-Ulti: Kartenspiel und Ulti werden getrennt gewertet', () => {
  const result = score({
    contract: { kind: 'solo', declarer: 0, ulti: 1 }, pile: [], leger: [],
    tricks: [trick(1, 'Herz-04', 'Herz-Hanor', 'Herz-03', 'Herz-02'), trick(0, 'Geiss', 'Pig-07', 'Pig-08', 'Pig-09')],
  });
  assert.equal(result.ultiWon, true);
  assert.equal(result.won, false);
  assert.deepEqual(result.payments, [3 * (50 - 40), -10, -10, -10]); // 8 Punkte: 7 Fach × 5 → 40
});

test('Räuber: Ansager verliert doppelt, Gleichstand anderer zahlt je −60', () => {
  const t = (winner, high) => trick(winner, high, 'Herz-04', 'Pig-07', 'Kreuz-07');
  const all = [t(0, 'Truck05'), t(1, 'Gstiess'), t(2, 'Mund'), t(3, 'Truck06')];
  assert.deepEqual(scoreRaeuber({ contract: { declarer: 0 }, tricks: all }).payments, [60, -60, -60, 60]);
  assert.deepEqual(scoreRaeuber({ contract: { declarer: 1 }, tricks: all }).payments, [60, -180, 60, 60]);
});

test('Ungültige Züge werden abgelehnt', () => {
  assert.throws(() => apply(newGame({ seed: 1 }), { type: 'raeuber' }));
});

test('Gegensolo führt ins Steigern ohne den Solospieler', () => {
  let state = newGame({ seed: 2 });
  for (const type of ['solo', 'fort', 'fort', 'fort', 'gegensolo']) state = apply(state, { type });
  assert.equal(state.phase, 'steigern');
  assert.ok(!state.bid.queue.includes(0));
});

test('Vorhand muss Cego, darf dann Räuber', () => {
  let state = newGame({ seed: 3 });
  for (const type of ['fort', 'fort', 'fort', 'fort', 'fort', 'fort', 'fort', 'fort', 'gut', 'gut', 'gut']) {
    state = apply(state, { type });
  }
  assert.equal(state.toMove, state.vorhand);
  assert.ok(legalActions(state).some((a) => a.type === 'raeuber'));
});

test('Geiß braucht den 1er', () => assert.deepEqual(keepActions([trumpId(2)], 'geiss'), []));
