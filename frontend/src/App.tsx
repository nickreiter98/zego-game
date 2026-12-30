// Start page, play, training, lobby and account. The address (#spielen, #training/4, #konto) says where we are.
import { useEffect, useState } from 'react';
import { Legal } from './account/Frame';
import Konto from './account/Konto';
import { Imprint, Privacy } from './account/LegalPages';
import { Confirm, Forgot, NewPassword } from './account/Links';
import Register from './account/Register';
import { CHAPTERS } from './chapters';
import Lesson from './components/Lesson';
import Quiz from './components/Quiz';
import Stube from './components/Stube';
import { QUIZZES } from './quizzes';
import History from './tables/History';
import Lobby from './tables/Lobby';
import Ranking from './tables/Ranking';
import Room from './tables/Room';

const TABLES: Record<number, string> = { 2: 'stich', 5: 'leger', 11: 'runde' };
const FIRST_ROUND = 11;  // its exercise is followed by the free round

const CHAPTER = 'cego.training.chapter';  // the chapter read last

export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const read = () => setHash(location.hash);
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);

  const [mode, number, page] = hash.slice(1).split('/');
  const last = Number(sessionStorage.getItem(CHAPTER) ?? 0);
  const chapter = number && CHAPTERS[Number(number)] ? Number(number) : last;
  if (mode === 'training') sessionStorage.setItem(CHAPTER, String(chapter));

  const nav = (
    <nav className="modes" aria-label="Bereich">
      <a href="#training" aria-current={mode === 'training' ? 'page' : undefined}>Training</a>
      <a href="#spielen" aria-current={mode === 'spielen' ? 'page' : undefined}>Spielen</a>
    </nav>
  );

  if (mode === 'spielen') return <Stube key="play" nav={nav} />;
  if (mode === 'lobby') return <Lobby />;
  if (mode === 'historie') return <History />;
  if (mode === 'rangliste') return <Ranking />;
  if (mode === 'tisch') return <Room key={number} code={number ?? ''} nav={nav} />;
  if (mode === 'konto') return <Konto />;
  if (mode === 'registrieren') return <Register />;
  if (mode === 'bestaetigen') return <Confirm key={number} token={number ?? ''} />;
  if (mode === 'passwort-vergessen') return <Forgot />;
  if (mode === 'passwort-neu') return <NewPassword key={number} token={number ?? ''} />;
  if (mode === 'impressum') return <Imprint />;
  if (mode === 'datenschutz') return <Privacy />;
  if (mode === 'training') {
    // Exercises live at #training/N/uebung: a quiz in the book, or the table.
    const table = TABLES[chapter];
    if (page === 'frei' && chapter === FIRST_ROUND) {
      return <Stube key="frei" nav={nav} free={{ back: `#training/${chapter}` }} />;
    }
    if (page === 'uebung' && table) {
      const contents = (
        <nav className="chapters" aria-label="Kapitel">
          <h2>Kapitel</h2>
          <ol>
            {CHAPTERS.map((c, i) => (
              <li key={c.title}>
                <a href={`#training/${i}`} title={c.title}
                  aria-current={i === chapter ? 'step' : undefined}>{i + 1}</a>
              </li>
            ))}
          </ol>
          <a className="to-text" href={`#training/${chapter}`}>← Zum Kapitel</a>
        </nav>
      );
      const first = chapter === FIRST_ROUND;
      return <Stube key={table} nav={nav} exercise={{ name: table, contents,
        next: first ? 'Zur freien Runde' : undefined,
        onNext: () => { location.hash = first ? `#training/${chapter}/frei` : `#training/${chapter + 1}`; } }} />;
    }
    const quiz = QUIZZES[chapter];
    const exercise = page === 'uebung' && quiz
      ? <Quiz key={chapter} chapter={chapter} quiz={quiz} /> : undefined;
    return <Lesson chapter={chapter} nav={nav} exercise={exercise} practise={!!quiz || !!table}
      free={chapter === FIRST_ROUND} />;
  }
  return (
    <div className="loading start">
      <h1>Cego</h1>
      <p>Schwarzwälder Stube</p>
      <a className="choice" href="#training"><b>Training</b><span>Resi bringt dir das Spiel bei.</span></a>
      <a className="choice" href="#spielen"><b>Spielen</b><span>12 Runden gegen Resi, Bärbel und Xaver.</span></a>
      <a className="choice" href="#lobby"><b>Mit anderen</b><span>Online gegen Freunde, Bots füllen auf.</span></a>
      <a className="to-account" href="#konto">Konto: anmelden oder registrieren</a>
      <a className="to-account" href="#rangliste">Rangliste</a>
      <Legal />
    </div>
  );
}
