// Writes the three bundled profile-song loops to public/music/*.wav.
// Every note is original (written here), synthesized from square, triangle and noise
// waves with no samples, so there is nothing to license. 8-bit mono, 11025 Hz.
// Run: node scripts/make-chiptune.mjs
import { writeFileSync, mkdirSync } from "node:fs";

const RATE = 11025;
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

function render({ bpm, bars, lead, bass, leadWave, hats }) {
  const beat = 60 / bpm;
  const step = beat / 2; // eighth notes
  const steps = bars * 8;
  const total = Math.floor(steps * step * RATE);
  const out = new Float32Array(total);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  const osc = (wave, f, t) => {
    const p = (f * t) % 1;
    if (wave === "tri") return 4 * Math.abs(p - 0.5) - 1;
    if (wave === "pulse") return p < 0.25 ? 1 : -1;
    return p < 0.5 ? 1 : -1;
  };
  for (let s = 0; s < steps; s += 1) {
    const start = Math.floor(s * step * RATE);
    const len = Math.floor(step * RATE);
    const l = lead[s % lead.length];
    const b = bass[Math.floor(s / 2) % bass.length];
    for (let i = 0; i < len && start + i < total; i += 1) {
      const t = i / RATE;
      const env = Math.min(1, i / 60) * Math.max(0, 1 - i / len) ** 0.6; // short attack, decay to zero
      let v = 0;
      if (l !== null) v += 0.3 * env * osc(leadWave, midi(l), t);
      v += 0.32 * osc("tri", midi(b) / 2, s * step + t) * Math.min(1, i / 40) * Math.min(1, (len - i) / 40);
      if (hats && s % 2 === 1) v += 0.08 * rnd() * Math.max(0, 1 - i / (len * 0.25));
      out[start + i] += v;
    }
  }
  return out;
}

function wav(samples) {
  const data = Buffer.alloc(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    data[i] = Math.max(0, Math.min(255, Math.round(128 + samples[i] * 120)));
  }
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // pcm
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE, 28);
  head.writeUInt16LE(1, 32);
  head.writeUInt16LE(8, 34);
  head.write("data", 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

// notes are MIDI numbers, null = rest; bass is one note per quarter beat
const tracks = {
  "moth-hour": { bpm: 96, bars: 8, leadWave: "pulse", hats: true,
    lead: [69, null, 72, null, 76, null, 72, 69, 67, null, 71, null, 74, null, 71, 67, 65, null, 69, null, 72, null, 69, 65, 67, 71, 74, null, 71, null, 67, null],
    bass: [45, 45, 43, 43, 41, 41, 43, 43] },
  "slow-candle": { bpm: 72, bars: 8, leadWave: "tri", hats: false,
    lead: [64, null, null, 67, null, null, 71, null, 69, null, null, 67, null, null, 64, null, 62, null, null, 65, null, null, 69, null, 67, null, null, 64, null, null, null, null],
    bass: [40, 40, 36, 36, 38, 38, 35, 35] },
  "crypt-arcade": { bpm: 138, bars: 8, leadWave: "square", hats: true,
    lead: [76, 79, 83, 79, 76, 79, 83, 86, 84, 81, 84, 88, 84, 81, 79, 76, 74, 77, 81, 77, 74, 77, 81, 84, 83, 79, 76, 79, 83, null, 79, null],
    bass: [40, 52, 40, 52, 36, 48, 38, 50, 33, 45, 33, 45, 35, 47, 35, 47] },
};

mkdirSync("public/music", { recursive: true });
for (const [name, spec] of Object.entries(tracks)) {
  const buf = wav(render(spec));
  writeFileSync(`public/music/${name}.wav`, buf);
  console.log(name, `${(buf.length / 1024).toFixed(0)} KB`, `${((buf.length - 44) / RATE).toFixed(1)} s`);
}
