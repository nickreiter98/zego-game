// What the table shows. During a replay it lags behind the server's view, one event at a time.
import type { GameEvent, Play, View } from './api';

export type Shown = {
  hand: number[]; sizes: number[]; tricks: number[]; table: Play[]; legerSize: number;
  declarer: number | null; contract: string | null; toMove: number;
};

export const fromView = (view: View): Shown => ({
  hand: view.hand, sizes: view.hand_sizes, tricks: view.tricks_won, table: view.trick,
  legerSize: view.leger_size, declarer: view.declarer, contract: view.contract, toMove: view.to_move,
});

/** The table before the cards are dealt. */
export const beforeDeal = (view: View): Shown => ({
  ...fromView(view), hand: [], sizes: [0, 0, 0, 0], tricks: [0, 0, 0, 0], table: [], declarer: null, contract: null,
});

export const without = (shown: Shown, card: number): Shown => ({ ...shown, hand: shown.hand.filter((c) => c !== card) });

const bump = (list: number[], seat: number, by: number) => list.map((n, s) => (s === seat ? n + by : n));

export function step(shown: Shown, { type, seat, card, name }: GameEvent): Shown {
  const next = { ...shown, toMove: seat };
  switch (type) {
    case 'karte':
      return { ...(seat === 0 ? without(next, card!) : next),
        sizes: bump(next.sizes, seat, -1), table: [...next.table, { seat, card: card! }] };
    case 'trick': return { ...next, table: [], tricks: bump(next.tricks, seat, 1) };
    case 'exchange': return { ...next, legerSize: 0 };
    case 'contract': return { ...next, declarer: seat, contract: name! };
    default: return next;
  }
}
