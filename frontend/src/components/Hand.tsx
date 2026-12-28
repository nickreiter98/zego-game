// Your hand as a fan. Which cards may be clicked comes from the server.
import { CSSProperties } from 'react';
import type { Action, Card, View } from '../api';

type Props = {
  cards: Record<number, Card>; hand: number[]; view: View; idle: boolean; picked: number[];
  onPick: (picked: number[]) => void; onSend: (action: Action) => void;
};

export default function Hand({ cards, hand, view, idle, picked, onPick, onSend }: Props) {
  const keeping = idle && view.phase === 'keep';

  function actionFor(id: number) {
    return idle ? view.legal_actions.find((a) => a.card === id) : undefined;
  }

  function click(id: number) {
    if (keeping) {
      onPick(picked.includes(id) ? picked.filter((c) => c !== id) : [...picked, id].slice(-2));
      return;
    }
    const action = actionFor(id);
    if (action) onSend(action);
  }

  return (
    <div className="hand" data-spot="seat-0" role="group" aria-label="Deine Karten" style={{ '--n': hand.length } as CSSProperties}>
      {hand.map((id, i) => {
        const usable = keeping || !!actionFor(id);
        return (
          // aria-disabled, not disabled: a disabled button would drop the keyboard focus
          <button key={id} data-spot={`card-${id}`} title={cards[id].name} onClick={() => click(id)}
            aria-disabled={!usable} aria-pressed={keeping ? picked.includes(id) : undefined}
            className={`card ${picked.includes(id) ? 'picked' : ''} ${idle && view.phase === 'play' && !usable ? 'blocked' : ''}`}
            style={{ '--d': i - (hand.length - 1) / 2 } as CSSProperties}>
            <img src={cards[id].img} alt={cards[id].name} />
          </button>
        );
      })}
    </div>
  );
}
