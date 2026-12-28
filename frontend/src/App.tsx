// Start page, play and training. The address (#spielen, #training/4) says where we are.
import { useEffect, useState } from 'react';
import { CHAPTERS } from './chapters';
import Lesson from './components/Lesson';
import Quiz from './components/Quiz';
import Stube from './components/Stube';
import { QUIZZES } from './quizzes';

const DONE = 'cego.training.read';  // the ticks, kept across visits
const CHAPTER = 'cego.training.chapter';  // the chapter read last

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [done, setDone] = useState<number[]>(() => JSON.parse(localStorage.getItem(DONE) ?? '[]'));
  useEffect(() => {
    const read = () => setHash(location.hash);
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);

  const [mode, number, page] = hash.slice(1).split('/');
  const last = Number(sessionStorage.getItem(CHAPTER) ?? 0);
  const chapter = number && CHAPTERS[Number(number)] ? Number(number) : last;
  if (mode === 'training') sessionStorage.setItem(CHAPTER, String(chapter));

  function tick() {
    if (done.includes(chapter)) return;
    const next = [...done, chapter];
    localStorage.setItem(DONE, JSON.stringify(next));
    setDone(next);
  }

  /** Reading on ticks a chapter; one with an exercise is ticked by passing it. */
  const read = () => { if (!CHAPTERS[chapter].exercise) tick(); };

  const nav = (
    <nav className="modes" aria-label="Bereich">
      <a href="#training" aria-current={mode === 'training' ? 'page' : undefined}>Training</a>
      <a href="#spielen" aria-current={mode === 'spielen' ? 'page' : undefined}>Spielen</a>
    </nav>
  );

  if (mode === 'spielen') return <Stube nav={nav} />;
  if (mode === 'training') {
    // Exercises live at #training/N/uebung; so far they are quizzes.
    const quiz = QUIZZES[chapter];
    const exercise = page === 'uebung' && quiz
      ? <Quiz key={chapter} chapter={chapter} quiz={quiz} onPassed={tick} /> : undefined;
    return <Lesson chapter={chapter} done={done} nav={nav} onRead={read} exercise={exercise} practise={!!quiz} />;
  }
  return (
    <div className="loading start">
      <h1>Cego</h1>
      <p>Schwarzwälder Stube</p>
      <a className="choice" href="#training"><b>Training</b><span>Resi bringt dir das Spiel bei.</span></a>
      <a className="choice" href="#spielen"><b>Spielen</b><span>12 Runden gegen Resi, Bärbel und Xaver.</span></a>
    </div>
  );
}
