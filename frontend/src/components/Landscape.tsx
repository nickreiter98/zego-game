// The view out of the window: dusk, fir ridges, a farmhouse, drifting fog and snow.
import { useEffect, useRef } from 'react';
import { reducedMotion } from '../fx/flight';

const W = 640;
const H = 220;

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function fir(c: CanvasRenderingContext2D, x: number, y: number, h: number) {
  c.beginPath();
  c.moveTo(x, y - h);
  for (const [dx, dy] of [[.14, .68], [.07, .68], [.22, .4], [.12, .4], [.3, .08]]) c.lineTo(x + dx * h, y - dy * h);
  for (const [dx, dy] of [[-.3, .08], [-.12, .4], [-.22, .4], [-.07, .68], [-.14, .68]]) c.lineTo(x + dx * h, y - dy * h);
  c.fill();
}

function ridge(c: CanvasRenderingContext2D, base: number, swing: number, color: string, size: number, seed: number) {
  const random = seeded(seed);
  const top = (x: number) => base + Math.sin(x / 90 + seed) * swing + Math.sin(x / 37 + seed * 2) * swing * .35;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) c.lineTo(x, top(x));
  c.lineTo(W, H);
  c.fill();
  for (let x = 0; x < W; x += size * .26 + random() * 6) fir(c, x, top(x) + 6, size * (.55 + random() * .6));
}

/** A Black Forest farmhouse: the big roof reaches almost to the ground. */
function house(c: CanvasRenderingContext2D, x: number, y: number) {
  c.fillStyle = '#3a2417';
  c.fillRect(x - 30, y - 20, 60, 24);
  c.fillStyle = '#1c100a';
  c.beginPath();
  c.moveTo(x - 46, y - 8); c.lineTo(x - 18, y - 46); c.lineTo(x + 18, y - 46); c.lineTo(x + 46, y - 8);
  c.fill();
  c.fillStyle = '#e8eef2';
  c.fillRect(x - 18, y - 48, 36, 3);
  c.fillStyle = '#ffc45c';
  c.shadowColor = '#ffb040';
  c.shadowBlur = 10;
  for (const dx of [-22, -9, 6, 19]) c.fillRect(x + dx, y - 11, 6, 7);
  c.fillRect(x - 3, y - 30, 7, 7);
  c.shadowBlur = 0;
}

function scenery() {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#17243f');
  sky.addColorStop(.5, '#6a5578');
  sky.addColorStop(.75, '#e59a6a');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fdf1d0';
  c.beginPath();
  c.arc(W * .8, 46, 17, 0, Math.PI * 2);
  c.fill();
  ridge(c, 128, 16, '#4b5575', 26, 3);
  ridge(c, 156, 18, '#2b4350', 40, 11);
  house(c, W * .34, 168);
  ridge(c, 205, 10, '#0e2a20', 62, 29);
  return canvas;
}

export default function Landscape() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current!.getContext('2d');
    if (!c) return;
    const back = scenery();
    const random = seeded(7);
    const flakes = Array.from({ length: 90 }, () => ({ x: random() * W, y: random() * H, r: .6 + random() * 1.6 }));
    let frame = 0;
    const draw = (time: number) => {
      c.drawImage(back, 0, 0);
      for (let i = 0; i < 3; i++) {
        const x = ((time * (.006 + i * .003) + i * 260) % (W + 400)) - 200;
        const fog = c.createRadialGradient(x, 150 + i * 22, 0, x, 150 + i * 22, 180);
        fog.addColorStop(0, '#dfe6f03a');
        fog.addColorStop(1, '#dfe6f000');
        c.fillStyle = fog;
        c.fillRect(0, 100, W, H - 100);
      }
      c.fillStyle = '#fffc';
      for (const f of flakes) {
        const y = (f.y + time * f.r * .012) % H;
        const x = f.x + Math.sin(time / 900 + f.y) * 6;
        c.beginPath();
        c.arc(x, y, f.r, 0, Math.PI * 2);
        c.fill();
      }
      if (!reducedMotion()) frame = requestAnimationFrame(draw);
    };
    draw(0);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={ref} width={W} height={H} role="img" aria-label="Fenster mit Blick auf den verschneiten Schwarzwald" />;
}
