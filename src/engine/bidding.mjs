// Ansagen und Steigern.
import { card, trumpId } from './cards.mjs';
import { LADDER, SEATS, SPECIALS, ULTI_BONUS } from './rules.mjs';

const next = (seat) => (seat + 1) % SEATS;
const seatsFrom = (first) => Array.from({ length: SEATS }, (_, i) => (first + i) % SEATS);

/** Kann diese Hand das Spiel der Stufe `level` erfüllen? */
export function canPlay(hand, level) {
  const cards = hand.map(card);
  const leereSuits = cards.filter((c) => c.kind === 'leere').map((c) => c.suit);
  switch (LADDER[level]?.id) {
    case 'cego':
    case 'eine': return true;
    case 'halbe': return cards.some((c) => c.suit !== 'trumpf');
    case 'zweiLeere': return new Set(leereSuits).size < leereSuits.length;
    case 'zweiVerschiedene': return new Set(leereSuits).size > 1;
    case 'eineLeere': return leereSuits.length > 0;
    case 'geiss': return hand.includes(trumpId(1));
    default: return false;
  }
}

export function startBidding(state) {
  state.phase = 'solo';
  state.bid = { queue: seatsFrom(state.vorhand), solo: null, special: null };
  state.toMove = state.vorhand;
}

export function biddingActions(state) {
  const { bid, hands } = state;
  const hand = hands[state.toMove];
  switch (state.phase) {
    case 'solo': {
      const actions = [{ type: 'fort' }];
      if (bid.solo === null) actions.push({ type: 'solo' });
      for (const ulti of Object.keys(ULTI_BONUS).map(Number)) {
        if (hand.includes(trumpId(ulti))) actions.push({ type: 'soloUlti', ulti });
      }
      return actions;
    }
    case 'gegensolo': return [{ type: 'fort' }, { type: 'gegensolo' }];
    case 'sonder': {
      const min = bid.special ? SPECIALS.findIndex((s) => s.id === bid.special.id) + 1 : 0;
      return [{ type: 'fort' }, ...SPECIALS.slice(min).map((s) => ({ type: s.id }))];
    }
    case 'steigern': {
      if (bid.answering) {
        return canPlay(hand, bid.level) ? [{ type: 'gut' }, { type: 'selbst' }] : [{ type: 'gut' }];
      }
      return canPlay(hand, bid.level + 1) ? [{ type: 'gut' }, { type: 'hoeher' }] : [{ type: 'gut' }];
    }
    case 'ansage': {
      const actions = [{ type: 'spielen' }];
      if (canPlay(hand, bid.level + 1)) actions.push({ type: 'hoeher' });
      // Räuber: nur Vorhand, nur wenn niemand gesteigert hat (und nicht nach einem Gegensolo).
      if (!bid.gegensolo && bid.level === 0 && state.toMove === state.vorhand) actions.push({ type: 'raeuber' });
      return actions;
    }
    default: return [];
  }
}

function startSteigern(state, holder, contenders, gegensolo) {
  state.phase = 'steigern';
  state.bid = {
    holder, level: 0, gegensolo, answering: false,
    queue: seatsFrom(next(holder)).filter((s) => s !== holder && contenders.includes(s)),
  };
  state.toMove = state.bid.queue[0];
}

/** Liefert den feststehenden Vertrag oder null, solange noch angesagt wird. */
export function applyBid(state, action) {
  const { bid } = state;
  const seat = state.toMove;
  switch (state.phase) {
    case 'solo': {
      if (action.type === 'soloUlti') return { kind: 'solo', declarer: seat, ulti: action.ulti };
      if (action.type === 'solo') bid.solo = seat;
      bid.queue.shift();
      if (bid.queue.length) { state.toMove = bid.queue[0]; return null; }
      if (bid.solo === null) {
        state.phase = 'sonder';
        bid.queue = seatsFrom(state.vorhand);
      } else {
        state.phase = 'gegensolo';
        bid.queue = seatsFrom(next(bid.solo)).filter((s) => s !== bid.solo);
      }
      state.toMove = bid.queue[0];
      return null;
    }
    case 'gegensolo': {
      if (action.type === 'gegensolo') {
        startSteigern(state, seat, [0, 1, 2, 3].filter((s) => s !== bid.solo), true);
        return null;
      }
      bid.queue.shift();
      if (!bid.queue.length) return { kind: 'solo', declarer: bid.solo, ulti: null };
      state.toMove = bid.queue[0];
      return null;
    }
    case 'sonder': {
      if (action.type !== 'fort') bid.special = { id: action.type, seat };
      bid.queue.shift();
      if (bid.queue.length) { state.toMove = bid.queue[0]; return null; }
      if (bid.special) return { kind: 'special', declarer: bid.special.seat, id: bid.special.id };
      startSteigern(state, state.vorhand, [0, 1, 2, 3], false); // Vorhand muss "Cego"
      return null;
    }
    case 'steigern': {
      if (action.type === 'hoeher') {
        bid.level += 1;
        bid.answering = true;
        state.toMove = bid.holder;
        return null;
      }
      if (action.type === 'selbst') {
        bid.answering = false;
        state.toMove = bid.queue[0];
        return null;
      }
      // "gut": entweder gibt der Halter ab, oder der Herausforderer steigt aus.
      if (bid.answering) { bid.holder = bid.queue[0]; bid.answering = false; }
      bid.queue.shift();
      if (bid.queue.length) { state.toMove = bid.queue[0]; return null; }
      state.phase = 'ansage';
      state.toMove = bid.holder;
      return null;
    }
    case 'ansage': {
      if (action.type === 'raeuber') return { kind: 'raeuber', declarer: seat };
      const level = action.type === 'hoeher' ? bid.level + 1 : bid.level;
      return { kind: 'leger', declarer: seat, id: LADDER[level].id, gegensolo: bid.gegensolo };
    }
    default: throw new Error(`Keine Ansage in Phase ${state.phase}`);
  }
}
