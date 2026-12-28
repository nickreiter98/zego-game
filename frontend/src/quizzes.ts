// The quizzes of the textbook (texts: specs/training/storyline.md), by chapter index.
export type Choice = { label: string; card?: string };  // `card`: shown as the card's face
export type Question = { show?: string[]; choices: Choice[]; right: string; why: string };
export type Quiz = { ask: string; closing: string; questions: Question[] };

const higher = (a: string, b: string, right: string, why: string, labels: [string, string]): Question => ({
  choices: [{ label: labels[0], card: a }, { label: labels[1], card: b }], right, why,
});

const count = (show: string[], points: number[], right: number, why: string): Question => ({
  show, choices: points.map((n) => ({ label: `${n} Punkte` })), right: `${right} Punkte`, why,
});

export const QUIZZES: Record<number, Quiz> = {
  1: {
    ask: 'Welche Karte ist höher? Tipp sie an.',
    closing: 'Die Reihenfolge sitzt. So hock ich gern mit dir am Tisch.',
    questions: [
      higher('Herz-01', 'Herz-04', 'Herz 1', 'Bei den roten Farben zählt’s rückwärts.', ['Herz 1', 'Herz 4']),
      higher('Kreuz-10', 'Kreuz-07', 'Kreuz 10', 'Schwarz läuft, wie du’s gewohnt bist.', ['Kreuz 10', 'Kreuz 7']),
      higher('Karo-Bue', 'Karo-01', 'Karo Bube', 'Jedes Bild steht über jeder Leeren.', ['Karo Bube', 'Karo 1']),
      higher('Truck02', 'Herz-Hanor', 'Trumpf 2', 'Auch der kleinste Trumpf sticht jeden König.',
        ['Trumpf 2', 'Herz König']),
      higher('Mund', 'Gstiess', 'Gstieß', 'Über dem Gstieß ist nur der Himmel.', ['Mund', 'Gstieß']),
    ],
  },
  3: {
    ask: 'Wie viele Punkte bringt dieser Stich?',
    closing: '20 Punkte hast du. Für 40 fehlt dir noch mal so viel.',
    questions: [
      count(['Herz-Hanor', 'Herz-02', 'Herz-Dame', 'Herz-04'], [7, 9, 11], 9,
        'König und Leere: 5 + 1 − 1 = 5. Dame und Leere: 4 + 1 − 1 = 4. Zusammen 9.'),
      count(['Geiss', 'Truck07', 'Truck09', 'Truck12'], [4, 6, 8], 6,
        'Geiß und 7: 5 + 1 − 1 = 5. 9 und 12: 1 + 1 − 1 = 1. Zusammen 6.'),
      count(['Kreuz-Ritter', 'Kreuz-Bue', 'Kreuz-07', 'Kreuz-09'], [3, 5, 7], 5,
        'Ritter und Bube: 3 + 2 − 1 = 4. 7 und 9: 1 + 1 − 1 = 1. Zusammen 5.'),
    ],
  },
};
