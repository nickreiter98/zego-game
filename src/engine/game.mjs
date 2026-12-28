// Spielablauf als Zustandsmaschine: newGame → legalActions → apply.
// Plätze 0–3 in Spielrichtung (gegen den Uhrzeigersinn); Vorhand sitzt nach dem Geber.
import { DECK } from './cards.mjs';
import { applyBid, biddingActions, startBidding } from './bidding.mjs';
import { discard, discardActions, keepActions, needsDiscard, takeLeger } from './exchange.mjs';
import { legalCards, playCard } from './play.mjs';
import { score } from './scoring.mjs';
import { HAND_SIZE, LEGER_SIZE, SEATS, specialById } from './rules.mjs';

export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deal(random = Math.random) {
  const ids = DECK.map((c) => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const leger = ids.slice(0, LEGER_SIZE);
  const hands = Array.from({ length: SEATS }, (_, s) =>
    ids.slice(LEGER_SIZE + s * HAND_SIZE, LEGER_SIZE + (s + 1) * HAND_SIZE));
  return { leger, hands };
}

export function newGame({ seed, random = seed === undefined ? Math.random : seededRandom(seed), dealer = 3 } = {}) {
  const state = {
    ...deal(random),
    dealer,
    vorhand: (dealer + 1) % SEATS,
    contract: null,
    pile: [], // vom Spielmacher weggelegt
    found: [], // aus dem Leger aufgenommen
    shown: [], // offen ausgelegt, stechen nie
    trick: null,
    tricks: [],
    result: null,
  };
  startBidding(state);
  return state;
}

export function legalActions(state) {
  switch (state.phase) {
    case 'behalten': return keepActions(state.hands[state.toMove], state.contract.id);
    case 'druecken': return discardActions(state);
    case 'play': return legalCards(state).map((card) => ({ type: 'karte', card }));
    case 'done': return [];
    default: return biddingActions(state);
  }
}

function startPlay(state) {
  state.phase = 'play';
  state.trick = { leader: state.contract.declarer, cards: [] };
  state.toMove = state.contract.declarer;
}

/** Bei Bettelmord/Piccolomord liegt die Hand des Ansagers nach seiner ersten Karte offen. */
export const openHand = (state) =>
  state.contract?.kind === 'special' && specialById[state.contract.id].open
  && (state.tricks.length > 0 || state.trick?.cards.length > 0)
    ? state.contract.declarer : null;

const key = (action) => JSON.stringify(action, Object.keys(action).sort());

/** Liefert den neuen Zustand; der alte bleibt unverändert. Ungültige Züge werfen. */
export function apply(previous, action) {
  if (!legalActions(previous).some((a) => key(a) === key(action))) {
    throw new Error(`Ungültiger Zug in Phase ${previous.phase}: ${JSON.stringify(action)}`);
  }
  const state = structuredClone(previous);
  switch (state.phase) {
    case 'behalten':
      takeLeger(state, action);
      if (needsDiscard(state.contract.id)) state.phase = 'druecken';
      else startPlay(state);
      break;
    case 'druecken':
      discard(state, action.card);
      startPlay(state);
      break;
    case 'play':
      playCard(state, action.card);
      if (state.phase === 'done') state.result = score(state);
      break;
    default: {
      const contract = applyBid(state, action);
      if (!contract) break;
      state.contract = contract;
      if (contract.kind === 'leger') {
        state.phase = 'behalten';
        state.toMove = contract.declarer;
      } else {
        startPlay(state);
      }
    }
  }
  return state;
}
