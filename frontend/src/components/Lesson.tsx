// One chapter as a page to read, or its exercise, with the table of contents beside it.
import { ReactNode, useEffect } from 'react';
import { CHAPTERS } from '../chapters';
import Resi from './Resi';

type Props = { chapter: number; done: number[]; nav: ReactNode; onRead: () => void;
  exercise?: ReactNode;  // shown instead of the text, at #training/N/uebung
  practise?: boolean;  // there is an exercise to link to
  free?: boolean;  // the free round is open
};

export default function Lesson({ chapter, done, nav, onRead, exercise, practise, free }: Props) {
  const { part, title, say, body } = CHAPTERS[chapter];
  const next = CHAPTERS[chapter + 1];
  useEffect(() => { window.scrollTo?.(0, 0); }, [chapter, !exercise]);

  return (
    <div className="book">
      <aside className="contents">
        <h1>Cego</h1>
        {nav}
        <nav aria-label="Kapitel">
          {[...new Set(CHAPTERS.map((c) => c.part))].map((name) => (
            <div key={name}>
              <h2>{name}</h2>
              <ol>
                {CHAPTERS.map((c, i) => c.part === name && (
                  <li key={c.title}>
                    <a href={`#training/${i}`} aria-current={i === chapter ? 'step' : undefined}>
                      <i className={done.includes(i) ? 'done' : ''}>{done.includes(i) ? '✓' : i + 1}</i>{c.title}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </nav>
      </aside>

      <main className="page">
        <p className="part">{part} · Kapitel {chapter + 1} von {CHAPTERS.length}</p>
        <h2 className="title">{title}</h2>
        {exercise ?? <><Resi text={say} /><article key={chapter}>{body}</article></>}
        <footer className="pager">
          {exercise ? <a className="back-link" href={`#training/${chapter}`}>← Zum Kapitel</a>
            : chapter > 0 ? <a className="back-link" href={`#training/${chapter - 1}`}>← Zurück</a> : <span />}
          {free && !exercise && <a className="next practise" href={`#training/${chapter}/frei`}>Freie Runde</a>}
          {practise && !exercise &&
            <a className="next practise" href={`#training/${chapter}/uebung`}>Jetzt selbst probieren</a>}
          <a className="next" href={next ? `#training/${chapter + 1}` : '#spielen'} onClick={onRead}>
            {next ? `Weiter: ${next.title} →` : 'Ab an den Tisch!'}
          </a>
        </footer>
      </main>
    </div>
  );
}
