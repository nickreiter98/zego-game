// A quiz under a chapter: one question at a time, asked again until the answer is right.
import { useState } from 'react';
import { germanName } from '../api';
import type { Quiz as QuizData } from '../quizzes';
import { Cards, useFaces } from './figures';
import Resi from './Resi';

type Props = { chapter: number; quiz: QuizData; onPassed: () => void };

export default function Quiz({ chapter, quiz, onPassed }: Props) {
  const key = `cego.training.quiz.${chapter}`;  // the question reached, kept across switching and reload
  const [index, setIndex] = useState(() => Number(sessionStorage.getItem(key) ?? 0));
  const [picked, setPicked] = useState<string | null>(null);
  const cards = useFaces();
  const question = quiz.questions[index];
  const solved = picked !== null && picked === question?.right;
  const last = index === quiz.questions.length - 1;

  function go(to: number) {
    sessionStorage.setItem(key, String(to));
    setIndex(to);
    setPicked(null);
  }

  function pick(label: string) {
    setPicked(label);
    if (last && label === question.right) onPassed();
  }

  if (!question) return (
    <div className="quiz">
      <Resi text={quiz.closing} />
      <button type="button" className="red" onClick={() => go(0)}>Nochmal von vorn</button>
    </div>
  );

  return (
    <div className="quiz">
      <p className="count">Frage {index + 1} von {quiz.questions.length}</p>
      <Resi text={picked === null ? quiz.ask : `${solved ? 'Richtig.' : 'Noch nicht.'} ${question.why}`}
        wrong={picked !== null && !solved} />
      {question.show && <div role="group" aria-label="Der Stich"><Cards names={question.show} /></div>}
      <div className="answers" role="group" aria-label={question.show ? 'Wie viele Punkte?' : 'Welche Karte?'}>
        {question.choices.map(({ label, card }) => {
          const face = cards.find((c) => c.name === card);
          return (
            <button key={label} type="button" className={card ? 'pick' : 'wood'} disabled={solved}
              aria-pressed={picked === label} aria-label={card ? germanName(card) : undefined}
              onClick={() => pick(label)}>
              {face ? <img src={face.img} alt="" /> : label}
            </button>
          );
        })}
      </div>
      {solved && <button type="button" className="red" onClick={() => go(index + 1)}>{last ? 'Fertig' : 'Nächste Frage'}</button>}
    </div>
  );
}
