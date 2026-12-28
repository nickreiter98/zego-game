import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, legalActions, newGame, seededRandom } from '../src/engine/game.mjs';

test('5000 Zufallspartien: enden, verlieren keine Karte, Summe null', () => {
  const seen = new Set();
  for (let seed = 0; seed < 5000; seed++) {
    const random = seededRandom(seed ^ 0xc3a5);
    let state = newGame({ seed, dealer: seed % 4 });
    let steps = 0;
    while (state.phase !== 'done') {
      const actions = legalActions(state);
      assert.ok(actions.length, `Seed ${seed}: keine Aktion in ${state.phase}`);
      const pass = actions.find((a) => ['fort', 'gut'].includes(a.type));
      const eagerness = (seed % 10) / 10; // manche Runden steigern bis ganz oben
      const raise = state.phase === 'steigern' && actions.find((a) => ['hoeher', 'selbst'].includes(a.type));
      const any = actions[Math.floor(random() * actions.length)];
      state = apply(state, pass && random() < eagerness ? pass : raise || any);
      assert.ok(++steps < 200, `Seed ${seed}: endet nicht`);
    }
    const { contract, pile, leger, tricks, result } = state;
    const cards = [...pile, ...leger, ...tricks.flatMap((t) => t.cards.map((p) => p.card))];
    assert.equal(new Set(cards).size, 54, `Seed ${seed}`);
    assert.equal(cards.length, 54, `Seed ${seed}`);
    assert.equal(tricks.length, 11);
    assert.equal(result.payments.reduce((a, b) => a + b, 0), 0, `Seed ${seed}`);
    if (result.declarerPoints !== undefined) assert.ok(Number.isInteger(result.declarerPoints), `Seed ${seed}`);
    seen.add(contract.id ?? (contract.ulti ? 'ulti' : contract.kind));
  }
  assert.equal(seen.size, 14, [...seen].join()); // 7 Leiter, 4 Sonderspiele, Solo, Ulti, Räuber
});
