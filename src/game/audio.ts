import type { Screen } from "./types";

export type SoundType =
  | "click"
  | "jump"
  | "build"
  | "mine"
  | "crystal"
  | "hurt"
  | "win"
  | "craft";

let audioContext: AudioContext | null = null;
let musicTimer: number | null = null;
let musicBeat = 0;

function getAudio() {
  if (!audioContext) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioContext = new AudioCtor();
  }

  return audioContext;
}

export function playSound(enabled: boolean, type: SoundType) {
  if (!enabled) return;

  const ctx = getAudio();

  if (ctx.state === "suspended") {
    void ctx.resume();
  }

  const soundMap = {
    click: [420, 0.05, "square"],
    jump: [260, 0.08, "triangle"],
    build: [520, 0.05, "square"],
    mine: [180, 0.07, "sawtooth"],
    crystal: [760, 0.13, "sine"],
    hurt: [90, 0.16, "sawtooth"],
    win: [880, 0.22, "triangle"],
    craft: [640, 0.12, "sine"],
  } as const;

  const [frequency, duration, wave] = soundMap[type];

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = wave;
  osc.frequency.value = frequency;
  gain.gain.value = 0.06;
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + duration + 0.02);
}

export function startMusic(soundEnabled: boolean, musicEnabled: boolean, getScreen: () => Screen) {
  if (!soundEnabled || !musicEnabled || musicTimer !== null) return;

  const ctx = getAudio();
  const notes = [196, 247, 294, 330, 294, 247, 220, 247];

  musicTimer = window.setInterval(() => {
    if (!soundEnabled || !musicEnabled || getScreen() !== "playing") return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.value = notes[musicBeat % notes.length];

    gain.gain.value = 0.018;
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.3);

    musicBeat += 1;
  }, 360);
}

export function stopMusic() {
  if (musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}