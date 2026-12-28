// Ausspielen, Bedienen, Stechen.
import { SUITS, card, trumpId } from './cards.mjs';
import { HAND_SIZE, SEATS } from './rules.mjs';

export function legalCards(state) {
  const seat = state.toMove;
  const hand = state.hands[seat];
  const declarer = state.contract.declarer;
  const trick = state.trick.cards;
  let legal = hand;

  if (!trick.length) {
    // Offen ausgelegte Karten eröffnen Stich 1 (und bei zweien auch Stich 2).
    const open = state.shown.filter((id) => hand.includes(id));
    if (seat === declarer && open.length) return open;
  } else {
    const led = card(trick[0].card).suit;
    const follow = hand.filter((id) => card(id).suit === led);
    const trumps = hand.filter((id) => card(id).suit === 'trumpf');
    legal = follow.length ? follow : trumps.length ? trumps : hand;
  }

  // Die angesagte Ulti-Karte wird bis zum letzten Stich zurückgehalten, wenn es anders geht.
  if (state.contract.ulti && seat === declarer && legal.length > 1) {
    legal = legal.filter((id) => id !== trumpId(state.contract.ulti));
  }
  return legal;
}

/** Platz, der den Stich gewinnt. `shown` = Karten, die nie stechen. */
export function trickWinner(plays, shown = []) {
  const led = card(plays[0].card).suit;
  const rank = ({ card: id }) => {
    const c = card(id);
    if (shown.includes(id)) return 0;
    if (c.suit === 'trumpf') return 100 + c.strength;
    return c.suit === led ? c.strength : 0;
  };
  const best = plays.reduce((a, b) => (rank(b) > rank(a) ? b : a));
  // Kann keine Karte stechen, nimmt der Nächste nach dem Ausspieler den Stich.
  return rank(best) > 0 ? best.seat : plays[1].seat;
}

/** Nach zwei offen ausgespielten Karten: wer mit der höheren Karte gestochen hat, kommt raus. */
export function higherTrick(a, b) {
  const key = (t) => {
    const c = card(t.cards.find((p) => p.seat === t.winner).card);
    return c.suit === 'trumpf' ? 1000 + c.strength : c.strength * 10 + (SUITS.length - SUITS.indexOf(c.suit));
  };
  return key(b) > key(a) ? b : a;
}

export function playCard(state, id) {
  const seat = state.toMove;
  state.hands[seat] = state.hands[seat].filter((c) => c !== id);
  state.trick.cards.push({ seat, card: id });
  if (state.trick.cards.length < SEATS) {
    state.toMove = (seat + 1) % SEATS;
    return;
  }
  const winner = trickWinner(state.trick.cards, state.shown);
  state.tricks.push({ ...state.trick, winner });
  let leader = winner;
  if (state.shown.length === 2) {
    if (state.tricks.length === 1) leader = state.contract.declarer;
    if (state.tricks.length === 2) leader = higherTrick(state.tricks[0], state.tricks[1]).winner;
  }
  state.trick = { leader, cards: [] };
  state.toMove = leader;
  if (state.tricks.length === HAND_SIZE) state.phase = 'done';
}
