let context: AudioContext | null = null;

/** Browsers only allow sound after a tap or key press, so call this from one. */
export function unlockSound() {
  try {
    context ??= new AudioContext();
    void context.resume();
  } catch {
    // The game is fully playable without sound.
  }
}

function tone(frequency: number, delay: number, length: number, type: OscillatorType, volume: number, endFrequency = frequency) {
  if (!context) return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
}

export const sounds = {
  lantern: () => tone(784, 0, 0.18, "sine", 0.09, 1046),
  "power-spawn": () => [523, 659].forEach((f, i) => tone(f, i * 0.14, 0.4, "sine", 0.09)),
  power: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.07, 0.35, "triangle", 0.11)),
  blocked: () => tone(900, 0, 0.3, "triangle", 0.12, 300),
  hit: () => tone(170, 0, 0.35, "square", 0.08, 45),
  over: () => [392, 330, 262].forEach((f, i) => tone(f, 0.2 + i * 0.2, 0.5, "triangle", 0.1)),
};
