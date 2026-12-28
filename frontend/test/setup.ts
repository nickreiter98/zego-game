import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// The real pauses of the replay, fifty times faster.
vi.mock('../src/fx/flight', async (original) => ({
  ...(await original<typeof import('../src/fx/flight')>()),
  wait: (ms: number) => new Promise<void>((done) => setTimeout(done, ms / 50)),
}));

beforeEach(() => {
  // jsdom has no layout and no canvas: ask for reduced motion, so nothing flies.
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  HTMLCanvasElement.prototype.getContext = () => null;
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
