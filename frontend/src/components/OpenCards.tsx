// What everyone may see of the declarer's cards: those laid open, or the whole hand. Yours are in your hand.
import { Card } from '../api';
import { useNames } from '../names';
import type { Shown } from '../shown';

export default function OpenCards({ cards, shown }: { cards: Record<number, Card>; shown: Shown }) {
  const { declarer, laid, openHand } = shown;
  const names = useNames();
  const open = openHand && openHand.seat !== 0 ? { ...openHand, label: 'Offene Hand' }
    : declarer && laid.length ? { seat: declarer, cards: laid, label: 'Offen' } : null;
  if (!open) return null;

  return (
    <div className="open-cards" role="group" aria-label={`${open.label} von ${names[open.seat]}`}>
      <small>{open.label} · {names[open.seat]}</small>
      <span>{open.cards.map((id) => <img key={id} src={cards[id].img} alt={cards[id].name} title={cards[id].name} />)}</span>
    </div>
  );
}
