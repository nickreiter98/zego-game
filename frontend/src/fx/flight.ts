// Card flights: a throw-away copy of a card moves between two places on the screen.
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

type Options = { duration?: number; delay?: number; turn?: number };

/** `img` null shows the card back. Resolves when the card has arrived. */
export async function fly(img: string | null, from: Element | null, to: Element | null,
  { duration = 420, delay = 0, turn = 0 }: Options = {}) {
  if (!from || !to || reducedMotion() || document.hidden) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const width = Math.min(b.width, 92) || 40;
  const height = width * 1.875;
  const card = document.createElement(img ? 'img' : 'div');
  if (img) (card as HTMLImageElement).src = img;
  card.className = img ? 'flying' : 'flying back';
  Object.assign(card.style, { width: `${width}px`, height: `${height}px` });
  document.body.append(card);
  const at = (r: DOMRect) => `translate(${r.x + r.width / 2 - width / 2}px, ${r.y + r.height / 2 - height / 2}px)`;
  const flight = card.animate([
    { transform: `${at(a)} rotate(${-turn}deg) scale(.8)` },
    { transform: `${at(b)} rotate(${turn}deg) scale(1)` },
  ], { duration, delay, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'both' });
  // A background tab may never finish the animation, so do not wait for it alone.
  await Promise.race([flight.finished, wait(duration + delay + 200)]);
  card.remove();
}
