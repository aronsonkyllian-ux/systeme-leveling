function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  const audio = new Ctx();
  void audio.resume();
  return audio;
}

function tone(audio: AudioContext, frequency: number, at: number, duration: number, gain = 0.05) {
  const oscillator = audio.createOscillator();
  const amp = audio.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, audio.currentTime + at);
  amp.gain.setValueAtTime(0.0001, audio.currentTime + at);
  amp.gain.exponentialRampToValueAtTime(gain, audio.currentTime + at + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + at + duration);
  oscillator.connect(amp);
  amp.connect(audio.destination);
  oscillator.start(audio.currentTime + at);
  oscillator.stop(audio.currentTime + at + duration + 0.02);
}

export function playChime() {
  const audio = context();
  if (!audio) return;
  tone(audio, 740, 0, 0.18, 0.04);
  tone(audio, 1180, 0.08, 0.22, 0.035);
}

export function playLevel() {
  const audio = context();
  if (!audio) return;
  tone(audio, 523, 0, 0.2, 0.05);
  tone(audio, 659, 0.12, 0.22, 0.05);
  tone(audio, 784, 0.24, 0.28, 0.055);
  tone(audio, 1046, 0.4, 0.4, 0.05);
}
