// Choosing the cards of an exchange, step by step. The legal choices all come from the server.
import { useEffect, useState } from 'react';
import type { Action, Game } from './api';

export function useExchange(game: Game | null) {
  const [picked, setPicked] = useState<number[]>([]);
  const [laid, setLaid] = useState<number[] | null>(null);  // the open cards, once chosen
  useEffect(() => { setPicked([]); setLaid(null); }, [game?.id, game?.version]);

  const actions = game?.view.phase === 'keep' ? game.view.legal_actions : [];
  const open = actions[0]?.shown?.length ?? 0;
  const keep = actions[0]?.cards?.length ?? 0;
  const laying = open > 0 && !laid;
  const need = laying ? open : keep;
  const choices = laying
    ? actions.map((a) => a.shown!)
    : actions.filter((a) => !laid || (a.shown!.length === laid.length && laid.every((c) => a.shown!.includes(c))))
      .map((a) => a.cards!);
  const possible = (cards: number[]) => choices.some((choice) => cards.every((c) => choice.includes(c)));

  function toggle(card: number) {
    if (picked.includes(card)) return setPicked(picked.filter((c) => c !== card));
    const next = [...picked, card];
    while (next.length && !possible(next)) next.shift();  // the oldest pick gives way
    if (next.includes(card)) setPicked(next);
  }

  /** The finished action, or null while the choice goes on. */
  function confirm(): Action | null {
    if (laying && keep > 0) {
      setLaid(picked);
      setPicked([]);
      return null;
    }
    return { type: 'behalten', cards: laying ? [] : picked, shown: laying ? picked : laid ?? [] };
  }

  const cards = `${need} ${need === 1 ? 'Karte' : 'Karten'}`;
  return {
    picked, laid: laid ?? [], laying, toggle, confirm,
    usable: (card: number) => choices.some((choice) => choice.includes(card)),
    complete: picked.length === need,
    hint: `Wähle ${cards}, die du ${laying ? 'offen legst' : 'behältst'}.`,
    button: laying ? 'Offen legen' : 'Behalten',
    back: !laying && open > 0 ? () => { setLaid(null); setPicked([]); } : null,
  };
}

export type Exchange = ReturnType<typeof useExchange>;
