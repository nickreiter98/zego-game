// What the table shows. During a replay it lags behind the server's view, one event at a time.
import type { Contract, GameEvent, OpenHand, Play, View } from './api';

export type Shown = {
  hand: number[]; sizes: number[]; tricks: number[]; table: Play[]; legerSize: number;
  declarer: number | null; contract: Contract | null; toMove: number;
  laid: number[]; openHand: OpenHand | null; lastTrick: Play[] | null;
};

export const fromView = (view: View): Shown => ({
  hand: view.hand, sizes: view.hand_sizes, tricks: view.tricks_won, table: view.trick,
  legerSize: view.leger_size, declarer: view.declarer, contract: view.contract, toMove: view.to_move,
  laid: view.shown, openHand: view.open_hand, lastTrick: view.last_trick?.cards ?? null,
});

/** The table before the cards are dealt. Bots may already have played in the view. */
export const beforeDeal = (view: View): Shown => ({
  ...fromView(view), hand: [], sizes: [0, 0, 0, 0], tricks: [0, 0, 0, 0], table: [], declarer: null,
  contract: null, legerSize: 10, toMove: view.vorhand, laid: [], openHand: null, lastTrick: null,
});

export const without = (shown: Shown, card: number): Shown => ({ ...shown, hand: shown.hand.filter((c) => c !== card) });

const bump = (list: number[], seat: number, by: number) => list.map((n, s) => (s === seat ? n + by : n));

export function step(shown: Shown, event: GameEvent): Shown {
  const { type, seat, card, cards } = event;
  const next = { ...shown, toMove: seat };
  switch (type) {
    case 'karte': {
      const open = next.openHand;
      return { ...(seat === 0 ? without(next, card!) : next),
        sizes: bump(next.sizes, seat, -1), table: [...next.table, { seat, card: card! }],
        laid: next.laid.filter((c) => c !== card),
        openHand: open?.seat === seat ? { seat, cards: open.cards.filter((c) => c !== card) } : open };
    }
    case 'trick': return { ...next, table: [], lastTrick: shown.table, tricks: bump(next.tricks, seat, 1) };
    case 'exchange': return { ...next, legerSize: 0, laid: event.shown ?? [] };
    case 'open_hand': return { ...next, toMove: shown.toMove, openHand: { seat, cards: cards! } };
    case 'contract': return { ...next, declarer: seat, contract: event.contract ?? next.contract };
    default: return next;
  }
}
