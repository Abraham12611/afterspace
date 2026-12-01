import { useEffect, useSyncExternalStore } from "react";
import { stopRadio } from "../lib/radio";

/**
 * F3: this browser's one profile-song player, shared by the header button and the y2k player card.
 * It never autoplays: audio only starts from `toggle`, which runs inside a tap. Playback is local to
 * this tab, so each person controls their own.
 */

type Snap = { url: string | null; playing: boolean; current: number; duration: number; error: boolean };

let audio: HTMLAudioElement | null = null;
let snap: Snap = { url: null, playing: false, current: 0, duration: 0, error: false };
const listeners = new Set<() => void>();

function set(patch: Partial<Snap>) {
  snap = { ...snap, ...patch };
  listeners.forEach((l) => l());
}

function element(): HTMLAudioElement {
  if (audio) return audio;
  const el = new Audio();
  el.loop = true;
  el.preload = "none";
  el.addEventListener("timeupdate", () => set({ current: el.currentTime }));
  el.addEventListener("loadedmetadata", () => set({ duration: Number.isFinite(el.duration) ? el.duration : 0 }));
  el.addEventListener("play", () => set({ playing: true, error: false }));
  el.addEventListener("pause", () => set({ playing: false }));
  el.addEventListener("error", () => set({ playing: false, error: true }));
  audio = el;
  return el;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const getSnap = () => snap;

export function pauseSong() {
  audio?.pause();
}

/** Play `url` (or pause it if it is already playing). Call from a tap. */
export function toggleSong(url: string) {
  const el = element();
  if (snap.url === url && !el.paused) {
    el.pause();
    return;
  }
  if (snap.url !== url) {
    el.src = url;
    set({ url, current: 0, duration: 0, error: false });
  }
  stopRadio();
  void el.play().catch(() => set({ playing: false, error: true }));
}

/** 0..1 */
export function seekSong(fraction: number) {
  if (!audio || !Number.isFinite(audio.duration)) return;
  audio.currentTime = Math.min(1, Math.max(0, fraction)) * audio.duration;
}

/** State for one song url. If the space's song changes under a playing tab, playback stops. */
export function useProfileSong(url: string | undefined) {
  const s = useSyncExternalStore(subscribe, getSnap, getSnap);
  useEffect(() => {
    if (snap.url && snap.url !== url) pauseSong();
  }, [url]);
  const mine = Boolean(url) && s.url === url;
  return {
    playing: mine && s.playing,
    current: mine ? s.current : 0,
    duration: mine ? s.duration : 0,
    error: mine && s.error,
    toggle: () => url && toggleSong(url),
    seek: seekSong,
  };
}
