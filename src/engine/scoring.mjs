// Abrechnung. Jede Abrechnung ist ein Nullsummenspiel: payments[platz] > 0 heißt Gutschrift.
import { points, trumpId } from './cards.mjs';
import * as R from './rules.mjs';

/** Fach der unterlegenen Partei: 39–35 = 1, 34–30 = 2, …, höchstens 7, solange sie einen Stich hat. */
export const fach = (loserPoints) =>
  Math.min(R.MAX_FACH_WITH_TRICK, Math.floor((R.WIN_POINTS - 1 - loserPoints) / R.FACH_POINTS) + 1);

export const roundUp10 = (value) => Math.ceil(value / 10) * 10;

export const gameValue = (fachCount, factor) => roundUp10(fachCount * R.FACH_POINTS * factor);

const versusAll = (declarer, amount) =>
  Array.from({ length: R.SEATS }, (_, seat) => (seat === declarer ? amount * (R.SEATS - 1) : -amount));

const tricksOf = (tricks, seat) => tricks.filter((t) => t.winner === seat);
const cardsIn = (tricks) => tricks.flatMap((t) => t.cards.map((p) => p.card));

function scoreCardGame({ contract, tricks, pile, leger }) {
  const { declarer } = contract;
  const own = tricksOf(tricks, declarer);
  const solo = contract.kind === 'solo';
  // Weggelegte Karten zählen dem Spielmacher; beim Solo der Leger erst ab einem Stich.
  const extra = solo ? (own.length ? leger : []) : pile;
  const declarerPoints = points([...cardsIn(own), ...extra]);
  const berg = own.length === 0;
  const durch = own.length === tricks.length;
  const won = !berg && (durch || declarerPoints >= R.WIN_POINTS);
  const fachCount = berg || durch ? R.BERG_FACH : fach(won ? R.TOTAL_POINTS - declarerPoints : declarerPoints);
  const factor = solo
    ? R.SOLO_FACTOR[won ? 'won' : 'lost']
    : R.contractById[contract.id].factor + (contract.gegensolo ? R.GEGENSOLO_EXTRA : 0);
  const game = (won ? 1 : -1) * gameValue(fachCount, factor);

  let ulti = 0;
  let ultiWon = null;
  if (contract.ulti) {
    const last = tricks.at(-1);
    ultiWon = last.winner === declarer
      && last.cards.some((p) => p.seat === declarer && p.card === trumpId(contract.ulti));
    ulti = (ultiWon ? 1 : -1) * R.ULTI_BONUS[contract.ulti];
  }
  return { won, declarerPoints, fach: fachCount, factor, game, ultiWon, ulti, payments: versusAll(declarer, game + ulti) };
}

function scoreSpecial({ contract, tricks }) {
  const special = R.specialById[contract.id];
  const count = tricksOf(tricks, contract.declarer).length;
  const won = count === special.tricks;
  return { won, tricksTaken: count, payments: versusAll(contract.declarer, won ? special.value : -special.value) };
}

/** Räuber: jeder gegen jeden, wer die meisten Punkte hat, verliert. */
export function scoreRaeuber({ contract, tricks }) {
  const seats = [0, 1, 2, 3];
  const pointsBySeat = seats.map((s) => points(cardsIn(tricksOf(tricks, s))));
  const max = Math.max(...pointsBySeat);
  const jungfrau = seats.some((s) => tricksOf(tricks, s).length === 0);
  let value = R.RAEUBER_VALUE * (jungfrau ? 2 : 1);
  let losers = seats.filter((s) => pointsBySeat[s] === max);
  if (losers.includes(contract.declarer)) {
    losers = [contract.declarer]; // der Ansager verliert doppelt, auch bei Gleichstand
    value *= 2;
  }
  // Jeder Verlierer zahlt an jeden Nichtverlierer.
  const winners = seats.length - losers.length;
  const payments = seats.map((s) => (losers.includes(s) ? -value * winners : value * losers.length));
  return { losers, jungfrau, pointsBySeat, payments };
}

export function score(state) {
  switch (state.contract.kind) {
    case 'special': return scoreSpecial(state);
    case 'raeuber': return scoreRaeuber(state);
    default: return scoreCardGame(state);
  }
}
