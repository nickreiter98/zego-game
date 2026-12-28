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
  // jsdom has no Web Audio: a context that accepts everything and plays nothing.
  const node = (): any => ({ connect: node, start() {}, stop() {}, frequency: {}, gain: {
    setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } });
  vi.stubGlobal('AudioContext', class {
    currentTime = 0; sampleRate = 8000; destination = {};
    resume = async () => {};
    createOscillator = node; createGain = node; createBiquadFilter = node; createBufferSource = node;
    createBuffer = (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
  });
  localStorage.clear();
  sessionStorage.clear();
  location.hash = '#spielen';  // without an address the app opens on the start page
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
