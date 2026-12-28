// Card flights: a throw-away copy of a card moves between two places on the screen.
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

type Options = { duration?: number; delay?: number };

// Layout width and tilt. The bounding box of a tilted card is larger than the card itself.
const widthOf = (element: Element) => (element as HTMLElement).offsetWidth;
const tiltOf = (element: Element) => parseFloat(getComputedStyle(element).rotate) || 0;

/** `img` null shows the card back. Resolves when the card has arrived. */
export async function fly(img: string | null, from: Element | null, to: Element | null,
  { duration = 420, delay = 0 }: Options = {}) {
  if (!from || !to || reducedMotion() || document.hidden) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const width = Math.min(widthOf(to), 92) || 40;
  // Leaving the hand or the trick, the card starts as large as it was there.
  const scale = from.matches('.card, .slot') ? widthOf(from) / width || .8 : .8;
  const height = width * 1.875;
  const card = document.createElement(img ? 'img' : 'div');
  if (img) (card as HTMLImageElement).src = img;
  card.className = img ? 'flying' : 'flying back';
  Object.assign(card.style, { width: `${width}px`, height: `${height}px` });
  document.body.append(card);
  const at = (r: DOMRect) => `translate(${r.x + r.width / 2 - width / 2}px, ${r.y + r.height / 2 - height / 2}px)`;
  const flight = card.animate([
    { transform: `${at(a)} rotate(${tiltOf(from)}deg) scale(${scale})` },
    { transform: `${at(b)} rotate(${tiltOf(to)}deg) scale(1)` },
  ], { duration, delay, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'both' });
  // A background tab may never finish the animation, so do not wait for it alone.
  await Promise.race([flight.finished, wait(duration + delay + 200)]);
  card.remove();
}
