// Kartentausch mit dem Leger.
import { card, trumpId } from './cards.mjs';
import { contractById } from './rules.mjs';

const pairs = (list) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b]));

/** Welche Karten dürfen behalten (keep) bzw. offen ausgelegt (shown) werden? */
export function keepActions(hand, contractId) {
  const leere = hand.filter((id) => card(id).kind === 'leere');
  const action = (keep, shown = []) => ({ type: 'behalten', keep, shown });
  switch (contractId) {
    case 'cego': return pairs(hand).map((two) => action(two));
    case 'eine': return hand.map((id) => action([id]));
    case 'halbe':
      return hand.filter((id) => card(id).suit !== 'trumpf').flatMap(
        (shown) => hand.filter((id) => id !== shown).map((keep) => action([keep], [shown])));
    case 'zweiLeere':
      return pairs(leere).filter(([a, b]) => card(a).suit === card(b).suit).map((two) => action([], two));
    case 'zweiVerschiedene':
      return pairs(leere).filter(([a, b]) => card(a).suit !== card(b).suit).map((two) => action([], two));
    case 'eineLeere': return leere.map((id) => action([], [id]));
    case 'geiss': return hand.includes(trumpId(1)) ? [action([], [trumpId(1)])] : [];
    default: throw new Error(`Unbekanntes Spiel: ${contractId}`);
  }
}

/** Handkarte ablegen (wird neuer Leger) und den alten Leger aufnehmen. */
export function takeLeger(state, { keep, shown }) {
  const seat = state.contract.declarer;
  const held = new Set([...keep, ...shown]);
  state.pile = state.hands[seat].filter((id) => !held.has(id));
  state.found = [...state.leger];
  state.hands[seat] = [...keep, ...shown, ...state.leger];
  state.shown = [...shown];
  state.leger = [];
}

export function discardActions(state) {
  const { id, declarer } = state.contract;
  // Halbe: "drückt eine der gefundenen Karten". Cego: beliebige Handkarte.
  const from = id === 'halbe' ? state.found
    : state.hands[declarer].filter((c) => !state.shown.includes(c));
  return from.map((c) => ({ type: 'druecken', card: c }));
}

export function discard(state, id) {
  const seat = state.contract.declarer;
  state.hands[seat] = state.hands[seat].filter((c) => c !== id);
  state.pile.push(id);
}

export const needsDiscard = (contractId) => contractById[contractId].discard > 0;
