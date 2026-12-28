// A modal plaque. Focus stays inside while it is open; the rest of the page is inert.
import { KeyboardEvent, ReactNode, useEffect, useRef } from 'react';

export default function Dialog({ label, onEscape, children }: { label: string; onEscape?: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current!.querySelector('button')!.focus(), []);

  function keys(event: KeyboardEvent) {
    if (event.key === 'Escape') onEscape?.();
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const buttons = [...box.current!.querySelectorAll('button')];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = at < 0 ? 0 : (at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
    buttons[next].focus();
  }

  return (
    // a click beside the buttons would take the focus out of the plaque
    <div className="overlay" onKeyDown={keys} onMouseDown={(e) => !(e.target as Element).closest('button') && e.preventDefault()}>
      <div className="plaque" ref={box} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
    </div>
  );
}
