// All sounds are synthesised with Web Audio, so there are no audio files.
let context: AudioContext | null = null;
let muted = localStorage.getItem('cego.muted') === '1';

export const isMuted = () => muted;
export function setMuted(value: boolean) {
  muted = value;
  localStorage.setItem('cego.muted', value ? '1' : '0');
}

// Browsers only allow audio after the first click or key press.
function unlock() {
  context ??= new AudioContext();
  void context.resume();
}
addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);

function tone(frequency: number, start: number, length: number, volume = .12, type: OscillatorType = 'sine') {
  if (!context) return;
  const at = context.currentTime + start;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + .02);
  gain.gain.exponentialRampToValueAtTime(.001, at + length);
  osc.connect(gain).connect(context.destination);
  osc.start(at);
  osc.stop(at + length);
}

/** A short burst of filtered noise: a card hitting the table. */
export function snap(start = 0) {
  if (muted || !context) return;
  const length = Math.floor(context.sampleRate * .07);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  source.buffer = buffer;
  source.connect(filter).connect(context.destination);
  source.start(context.currentTime + start);
}

export function cuckoo() {
  if (muted) return;
  for (const t of [0, .55]) {
    tone(784, t, .22, .14, 'triangle');
    tone(622, t + .22, .3, .14, 'triangle');
  }
}

export function knock() {
  if (muted) return;
  tone(150, 0, .12, .25);
}

export function fanfare(won: boolean) {
  if (muted) return;
  (won ? [523, 659, 784, 1047] : [392, 370, 330, 262]).forEach((f, i) => tone(f, i * .16, .4, .12, 'triangle'));
}
