// Your hand as a fan. Which cards may be clicked comes from the server.
import { CSSProperties } from 'react';
import type { Action, Card, View } from '../api';
import type { Exchange } from '../exchange';

type Props = {
  cards: Record<number, Card>; hand: number[]; laid: number[]; view: View; idle: boolean;
  exchange: Exchange; onSend: (action: Action) => void;
  marked: number[];  // cards Resi points at
  watching?: boolean;  // someone else's turn: nothing to choose, nothing to grey out
};

export default function Hand({ cards, hand, laid, view, idle, exchange, onSend, marked, watching }: Props) {
  const keeping = idle && !watching && view.phase === 'keep';
  const dims = idle && !watching && ['keep', 'discard', 'play'].includes(view.phase);

  function actionFor(id: number) {
    return idle ? view.legal_actions.find((a) => a.card === id) : undefined;
  }

  function click(id: number) {
    if (keeping) return exchange.toggle(id);
    const action = actionFor(id);
    if (action) onSend(action);
  }

  return (
    <div className={hand.length > 11 ? 'hand full' : 'hand'} data-spot="seat-0" role="group" aria-label="Deine Karten">
      {hand.map((id, i) => {
        const chosen = keeping && exchange.laid.includes(id);
        const usable = keeping ? exchange.usable(id) : !!actionFor(id);
        const picked = keeping && exchange.picked.includes(id);
        const open = chosen || laid.includes(id);
        return (
          // aria-disabled, not disabled: a disabled button would drop the keyboard focus
          <button key={id} data-spot={`card-${id}`} title={cards[id].name} onClick={() => click(id)}
            aria-disabled={!usable} aria-pressed={keeping ? picked : undefined}
            className={`card ${picked ? 'picked' : ''} ${open ? 'laid' : ''} ${dims && !usable && !open ? 'blocked' : ''} ${marked.includes(id) ? 'marked' : ''}`}
            aria-description={marked.includes(id) ? 'Resis Vorschlag' : undefined}
            style={{ '--d': i - (hand.length - 1) / 2 } as CSSProperties}>
            <img src={cards[id].img} alt={cards[id].name} />
          </button>
        );
      })}
    </div>
  );
}
