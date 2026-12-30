// The German words for what the server sends. No rules here.
import { Action, Contract, GameEvent, NAMES, View } from './api';

export const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function title({ id, name, factor, value, ulti, gegensolo }: Contract) {
  if (ulti) return `${name} (${ulti}er)`;
  if (value) return `${name} (${value})`;
  const times = factor && factor > 1 ? ` ×${factor}` : '';
  return `${name}${times}${gegensolo && id !== 'solo' ? ' (Gegensolo)' : ''}`;
}

export function contractLine(contract: Contract, names = NAMES) {
  const { declarer } = contract;
  if (contract.id === 'raeuber') return `${title(contract)} · jeder gegen jeden`;
  return `${title(contract)} · ${declarer === 0 ? 'du spielst' : `${names[declarer]} spielt`}`;
}

const SPECIALS: Record<string, string> = {
  bettel: 'Bettel', piccolo: 'Piccolo', bettelmord: 'Bettelmord', piccolomord: 'Piccolomord',
};
const VALUES: Record<string, number> = { bettel: 30, piccolo: 40, bettelmord: 60, piccolomord: 80 };
const PLAIN: Record<string, string> = { fort: 'Fort', solo: 'Solo', gegensolo: 'Gegensolo', gut: 'Gut', raeuber: 'Räuber' };

export function actionLabel(action: Action, view: View) {
  const { type, ulti } = action;
  if (type === 'soloUlti') return `Solo-Ulti (${ulti}er)`;
  if (SPECIALS[type]) return `${SPECIALS[type]} (${VALUES[type]})`;
  const bid = view.bidding;
  const current = bid?.name ? ` ${bid.name} (×${bid.factor})` : '';
  if (type === 'hoeher') return `Höher: ${bid?.next?.name} (×${bid?.next?.factor})`;
  if (type === 'selbst') return `Selbst:${current}`;
  if (type === 'spielen') return `Spielen:${current}`;
  return PLAIN[type] ?? type;
}

/** What a player says aloud, or nothing if the contract bubble follows anyway. */
export function spoken({ type, name, ulti }: GameEvent) {
  if (type === 'soloUlti') return `Solo-Ulti, ${ulti}er!`;
  if (type === 'hoeher') return `${name}!`;
  if (type === 'selbst') return `Selbst: ${name}!`;
  if (type === 'spielen' || type === 'raeuber') return '';
  const word = SPECIALS[type] ?? PLAIN[type];
  return word ? `${word}!` : '';
}

export function currentBid(view: View, names = NAMES) {
  const bid = view.bidding;
  if (!bid?.name) return 'Ansagen';
  const factor = bid.factor ? ` (×${bid.factor})` : '';
  return `Gebot: ${bid.name}${factor} bei ${bid.holder === 0 ? 'dir' : names[bid.holder!]}`;
}
