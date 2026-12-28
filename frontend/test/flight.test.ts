// A flying card must leave and arrive looking like the card it replaces, or it visibly jumps.
import { expect, it, vi } from 'vitest';
import { fly } from '../src/fx/flight';

function place(className: string, width: number, rotate = '') {
  const element = document.createElement('div');
  element.className = className;
  element.style.rotate = rotate;
  Object.defineProperty(element, 'offsetWidth', { value: width });
  // the bounding box of a tilted card is wider than the card
  element.getBoundingClientRect = () => new DOMRect(0, 0, width * 1.25, width * 2);
  document.body.append(element);
  return element;
}

async function flight(from: Element, to: Element) {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  let seen = { width: '', start: '', end: '' };
  Element.prototype.animate = function (this: HTMLElement, frames: Keyframe[]) {
    seen = { width: this.style.width, start: String(frames[0].transform), end: String(frames[1].transform) };
    return { finished: Promise.resolve() } as unknown as Animation;
  } as never;
  await fly('/cards/x.png', from, to);
  delete (Element.prototype as Partial<Element>).animate;
  return seen;
}

it('lands with the size and tilt of the card in the trick', async () => {
  const { width, end } = await flight(place('portrait', 70), place('slot', 78, '8deg'));
  expect(width).toBe('78px');
  expect(end).toContain('rotate(8deg) scale(1)');
});

it('leaves the trick with the size and tilt it had there', async () => {
  const { width, start } = await flight(place('slot', 78, '-8deg'), place('portrait', 70));
  expect(width).toBe('70px');
  expect(start).toContain(`rotate(-8deg) scale(${78 / 70})`);
});

it('leaves the hand as large as the hand card', async () => {
  const { start } = await flight(place('card', 96), place('slot', 78));
  expect(start).toContain(`scale(${96 / 78})`);
});
