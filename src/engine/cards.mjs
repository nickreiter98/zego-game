// Die 54 Karten. IDs, Namen und Werte wie in docs/input/cego_defintitionen.xlsx.
// Die Stichstärke folgt aus Farbe und Rang, nicht aus der ID (bei Rot sticht die 1 am höchsten).

export const SUITS = ['kreuz', 'pik', 'herz', 'karo']; // Reihenfolge = Vorrang bei Gleichstand
const RED = new Set(['herz', 'karo']);
const PREFIX = { kreuz: 'Kreuz', pik: 'Pig', herz: 'Herz', karo: 'Karo' };
const PICTURES = [['B', 'Bue', 2], ['R', 'Ritter', 3], ['D', 'Dame', 4], ['K', 'Hanor', 5]];
const BEI3OUT = new Set(['Karo-04', 'Pig-07', 'Kreuz-07']);

function build() {
  const cards = [];
  const add = (card) => cards.push({ ...card, id: cards.length + 1, bei3out: BEI3OUT.has(card.name) });
  // IDs 1–16: Leere
  for (const suit of SUITS) {
    const ranks = RED.has(suit) ? [1, 2, 3, 4] : [7, 8, 9, 10];
    for (const rank of ranks) {
      add({
        suit, rank, kind: 'leere', value: 0,
        strength: RED.has(suit) ? 5 - rank : rank - 6,
        name: `${PREFIX[suit]}-${String(rank).padStart(2, '0')}`,
      });
    }
  }
  // IDs 17–32: Bilder
  for (const suit of SUITS) {
    PICTURES.forEach(([rank, label, value], i) => {
      add({ suit, rank, kind: 'bild', value, strength: 5 + i, name: `${PREFIX[suit]}-${label}` });
    });
  }
  // IDs 33–54: Trümpfe
  for (let rank = 1; rank <= 22; rank++) {
    const name = rank === 22 ? 'Gstiess' : rank === 21 ? 'Mund' : rank === 1 ? 'Geiss'
      : `Truck${String(rank).padStart(2, '0')}`;
    add({ suit: 'trumpf', rank, kind: 'trumpf', value: [1, 21, 22].includes(rank) ? 5 : 0, strength: rank, name });
  }
  return cards;
}

export const DECK = Object.freeze(build().map(Object.freeze));
export const card = (id) => DECK[id - 1];
export const trumpId = (rank) => 32 + rank;

/** 2er-Zählweise: Zählkarte = Wert − ½, jede andere Karte ½. Alle Karten zusammen: 79. */
export const points = (ids) => ids.reduce((sum, id) => sum + (card(id).value ? card(id).value - 0.5 : 0.5), 0);
