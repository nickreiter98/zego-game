// The result of a game. Focus stays inside while it is open; the rest of the page is inert.
import { KeyboardEvent, useEffect, useRef } from 'react';

type Props = { won: boolean; line: string; error: string; onNew: () => void; onClose: () => void };

export default function Plaque({ won, line, error, onNew, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current!.querySelector('button')!.focus(), []);

  function trap(event: KeyboardEvent) {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const buttons = [...box.current!.querySelectorAll('button')];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = at < 0 ? 0 : (at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
    buttons[next].focus();
  }

  return (
    // a click beside the buttons would take the focus out of the plaque
    <div className="overlay" onKeyDown={trap} onMouseDown={(e) => !(e.target as Element).closest('button') && e.preventDefault()}>
      <div className="plaque" ref={box} role="dialog" aria-modal="true" aria-labelledby="result">
        <h2 id="result">{won ? 'Gewonnen!' : 'Verloren'}</h2>
        <p>{line}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="red" onClick={onNew}>Neue Runde</button>
        <button className="wood" onClick={onClose}>Tisch ansehen</button>
      </div>
    </div>
  );
}
