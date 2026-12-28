// The games at a glance, to unfold at the table. Same facts as the textbook (specs: docs/regeln-simonswald.md).
import { ReactNode } from 'react';
import Dialog from './Dialog';
import { Exchange } from './figures';

type Form = { name: string; value: string; rule: string; when: string; picture?: ReactNode };

const GROUPS: { title: string; forms: Form[] }[] = [
  {
    title: 'Mit dem Leger',
    forms: [
      { name: 'Cego', value: '×1', picture: <Exchange keep={2} discard />,
        rule: 'Zwei Karten behalten, Leger aufnehmen, eine drücken.',
        when: 'Die Vorhand muss, wenn alle „Fort“ gesagt haben. Gut mit zwei hohen Trümpfen.' },
      { name: 'Eine Halbe', value: '×2', picture: <Exchange keep={1} open={1} discard />,
        rule: 'Eine Leere oder ein Bild offen, eine Karte behalten, eine aus dem Leger drücken.',
        when: 'Mit einem sehr hohen Trumpf (ab 19).' },
      { name: 'Eine', value: '×3', picture: <Exchange keep={1} />,
        rule: 'Nur eine Karte behalten.', when: 'Wenn diese eine Karte überragend ist, etwa Gstieß oder Mund.' },
      { name: 'Zwei Leere', value: '×4', picture: <Exchange open={2} discard />,
        rule: 'Zwei Leere derselben Farbe offen, eine Karte drücken.', when: 'Selten, als Wagnis.' },
      { name: 'Zwei verschiedene Leere', value: '×5', picture: <Exchange open={2} discard />,
        rule: 'Zwei Leere verschiedener Farben offen, eine Karte drücken.', when: 'Selten, um zu überbieten.' },
      { name: 'Eine Leere', value: '×6', picture: <Exchange open={1} />,
        rule: 'Eine Leere offen, alles andere kommt aus dem Leger.', when: 'Nur mit Wagemut.' },
      { name: 'Geiß', value: '×7', picture: <Exchange keep={1} />,
        rule: 'Die Geiß behalten, den schwächsten Trumpf.', when: 'Nur mit sehr viel Mut.' },
    ],
  },
  {
    title: 'Aus der Hand',
    forms: [
      { name: 'Solo', value: 'gewonnen ×2, verloren ×1',
        rule: 'Mit den elf Handkarten allein gegen drei. Der Leger bleibt zu und zählt für dich, wenn du stichst.',
        when: 'Ab etwa sieben Trümpfen, davon mehrere hohe.' },
      { name: 'Solo-Ulti', value: '1er ±50, 2er ±30, 3er ±20',
        rule: 'Ein Solo, bei dem du den letzten Stich mit der 1, 2 oder 3 machst.',
        when: 'Mit sehr vielen und hohen Trümpfen.' },
      { name: 'Gegensolo', value: 'Faktor +1',
        rule: 'Antwort auf ein Solo: Es wird mit dem Leger gesteigert, ohne den Solospieler.',
        when: 'Wenn du selbst hohe Trümpfe hast.' },
    ],
  },
  {
    title: 'Sonderspiele und Räuber',
    forms: [
      { name: 'Bettel', value: '30', rule: 'Keinen einzigen Stich machen.', when: 'Mit lauter kleinen Karten.' },
      { name: 'Piccolo', value: '40', rule: 'Genau einen Stich machen.',
        when: 'Kleine Karten und eine, die sicher sticht.' },
      { name: 'Bettelmord', value: '60', rule: 'Wie Bettel, mit offener Hand.', when: 'Nur mit ganz kleinen Karten.' },
      { name: 'Piccolomord', value: '80', rule: 'Wie Piccolo, mit offener Hand.', when: 'Nur mit ganz sicherer Hand.' },
      { name: 'Räuber', value: '30 je Gegner',
        rule: 'Nur Vorhand, wenn niemand erhöht hat. Jeder gegen jeden, die meisten Punkte verlieren.',
        when: 'Ohne hohe und mit nur wenigen Trümpfen.' },
    ],
  },
];

export default function Forms({ onClose }: { onClose: () => void }) {
  return (
    <Dialog label="Spielformen" onEscape={onClose}>
      <div className="forms">
        <h3>Spielformen</h3>
        <button className="red" onClick={onClose}>Schließen</button>
        {GROUPS.map(({ title, forms }) => (
          <section key={title}>
            <h4>{title}</h4>
            {forms.map(({ name, value, rule, when, picture }) => (
              <details key={name} name="form">
                <summary><b>{name}</b><span>{value}</span></summary>
                {picture}
                <p>{rule}</p>
                <p><b>Wann (Faustregel):</b> {when}</p>
              </details>
            ))}
          </section>
        ))}
        <a href="#training/6">Ausführlich im Training</a>
      </div>
    </Dialog>
  );
}
