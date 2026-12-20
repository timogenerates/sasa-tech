/**
 * Cyberpunk SFX + synthwave ambient pad, all synthesized via Web Audio API
 * so we don't ship audio assets. Lazy-instantiates the AudioContext on first
 * user interaction (browser autoplay rules).
 */

export type AudioVolumeChannel = "master" | "typing" | "status" | "interface" | "ambient";

export type AudioSettings = {
  master: number;
  typing: number;
  status: number;
  interface: number;
  ambient: number;
  muted: boolean;
  ambientOn: boolean;
};

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  master: 60,
  typing: 75,
  // Status processing is deliberately softer than SASA's keyboard taps.
  status: 35,
  interface: 65,
  ambient: 35,
  muted: false,
  ambientOn: false,
};

const LS_AUDIO = "sasa:audio:v2";
const LS_SFX = "sasa:sfx:muted";
const LS_AMBIENT = "sasa:ambient:on";
const LS_LEGACY_SFX_ENABLED = "sasa.sfx.enabled";
const LS_LEGACY_AMBIENT_ENABLED = "sasa.amb.enabled";
const LS_LEGACY_MASTER = "sasa.vol";

let ctx: AudioContext | null = null;
let masterSfx: GainNode | null = null;
let ambientOutput: GainNode | null = null;
let ambientNodes: { stop: () => void } | null = null;
let audioSettings: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };
let settingsLoaded = false;
let statusLoop: ReturnType<typeof setInterval> | null = null;
let statusLoopUsers = 0;
const listeners = new Set<() => void>();

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function readStoredSettings(): AudioSettings {
  const stored = asRecord(readJson(LS_AUDIO));
  let legacyMuted: string | null = null;
  let legacyAmbient: string | null = null;
  try {
    legacyMuted = localStorage.getItem(LS_SFX);
    legacyAmbient = localStorage.getItem(LS_AMBIENT);
  } catch { /* ignore */ }

  const legacySfxEnabled = readJson(LS_LEGACY_SFX_ENABLED);
  const legacyAmbientEnabled = readJson(LS_LEGACY_AMBIENT_ENABLED);
  const legacyMaster = clampVolume(readJson(LS_LEGACY_MASTER), DEFAULT_AUDIO_SETTINGS.master);

  return {
    master: clampVolume(stored["master"], legacyMaster),
    typing: clampVolume(stored["typing"], DEFAULT_AUDIO_SETTINGS.typing),
    status: clampVolume(stored["status"], DEFAULT_AUDIO_SETTINGS.status),
    interface: clampVolume(stored["interface"], DEFAULT_AUDIO_SETTINGS.interface),
    ambient: clampVolume(stored["ambient"], DEFAULT_AUDIO_SETTINGS.ambient),
    muted: typeof stored["muted"] === "boolean"
      ? stored["muted"]
      : legacyMuted === "1" || legacySfxEnabled === false,
    ambientOn: typeof stored["ambientOn"] === "boolean"
      ? stored["ambientOn"]
      : legacyAmbient === "1" || legacyAmbientEnabled === true,
  };
}

function masterLevel(): number {
  return 0.42 * (audioSettings.master / DEFAULT_AUDIO_SETTINGS.master);
}

function ambientLevel(): number {
  const channelScale = audioSettings.ambient / DEFAULT_AUDIO_SETTINGS.ambient;
  return 0.04 * channelScale * (audioSettings.master / DEFAULT_AUDIO_SETTINGS.master);
}

function applyVolumeLevels() {
  if (masterSfx) masterSfx.gain.value = masterLevel();
  if (ambientOutput) ambientOutput.gain.value = ambientLevel();
}

function emitChange() {
  applyVolumeLevels();
  listeners.forEach((listener) => listener());
}

function persistSettings() {
  try { localStorage.setItem(LS_AUDIO, JSON.stringify(audioSettings)); } catch { /* ignore */ }
}

function commitSettings(next: AudioSettings) {
  audioSettings = next;
  persistSettings();
  emitChange();
}

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  initSfx();
  if (!ctx) {
    try {
      const Ctor: typeof AudioContext =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      masterSfx = ctx.createGain();
      masterSfx.gain.value = masterLevel();
      masterSfx.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Load persisted preferences after hydration without causing an SSR mismatch. */
export function initSfx() {
  if (typeof window === "undefined" || settingsLoaded) return;
  settingsLoaded = true;
  audioSettings = readStoredSettings();
  emitChange();
}

export function subscribeSfx(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getAudioSettings(): AudioSettings {
  return audioSettings;
}

export function getServerAudioSettings(): AudioSettings {
  return DEFAULT_AUDIO_SETTINGS;
}

export function isSfxMuted() {
  initSfx();
  return audioSettings.muted;
}

export function isAmbientOn() {
  initSfx();
  return audioSettings.ambientOn;
}

export function setSfxMuted(v: boolean) {
  initSfx();
  commitSettings({ ...audioSettings, muted: v });
}

export function setAudioVolume(channel: AudioVolumeChannel, value: number) {
  initSfx();
  const volume = clampVolume(value, audioSettings[channel]);
  commitSettings({ ...audioSettings, [channel]: volume });
}

function channelScale(channel: "typing" | "status" | "interface"): number {
  return audioSettings[channel] / DEFAULT_AUDIO_SETTINGS[channel];
}

function canPlay(channel: "typing" | "status" | "interface"): boolean {
  initSfx();
  return !audioSettings.muted && audioSettings.master > 0 && audioSettings[channel] > 0;
}

/** Tight cyberpunk UI click. */
export function sfxClick() {
  if (!canPlay("interface")) return;
  const c = ensureCtx(); if (!c || !masterSfx) return;
  const t = c.currentTime;
  const scale = channelScale("interface");
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(880, t);
  osc.frequency.exponentialRampToValueAtTime(220, t + 0.08);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.4 * scale, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  osc.connect(g).connect(masterSfx);
  osc.start(t); osc.stop(t + 0.1);
}

/** Soft keypress blip used during deliberate typing. */
export function sfxKey() {
  if (!canPlay("typing")) return;
  const c = ensureCtx(); if (!c || !masterSfx) return;
  const t = c.currentTime;
  const scale = channelScale("typing");
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "triangle";
  const f = 520 + Math.random() * 220;
  osc.frequency.setValueAtTime(f, t);
  osc.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.04);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.55 * scale, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  osc.connect(g).connect(masterSfx);
  osc.start(t); osc.stop(t + 0.07);
}

/** Mechanical keyboard-ish tap for SASA typing. Slightly meatier than sfxKey. */
export function sfxType() {
  if (!canPlay("typing")) return;
  const c = ensureCtx(); if (!c || !masterSfx) return;
  const t = c.currentTime;
  const scale = channelScale("typing");
  // Noise burst
  const bufSize = Math.floor(c.sampleRate * 0.03);
  const buf = c.createBuffer(1, bufSize, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
  const noise = c.createBufferSource();
  noise.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1800 + Math.random() * 600;
  bp.Q.value = 3;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.5 * scale, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  noise.connect(bp).connect(ng).connect(masterSfx);
  noise.start(t); noise.stop(t + 0.04);
  // Body thunk
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(180 + Math.random() * 40, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.35 * scale, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  osc.connect(g).connect(masterSfx);
  osc.start(t); osc.stop(t + 0.06);
}

/** A soft rising scanner plus a high data chirp, distinct from keyboard taps. */
function playStatusPulse() {
  if (!canPlay("status")) return;
  const c = ensureCtx(); if (!c || !masterSfx) return;
  const t = c.currentTime;
  const out = c.createGain();
  out.gain.value = channelScale("status");
  out.connect(masterSfx);

  const scanner = c.createOscillator();
  const scannerGain = c.createGain();
  scanner.type = "sine";
  scanner.frequency.setValueAtTime(160, t);
  scanner.frequency.exponentialRampToValueAtTime(640, t + 0.28);
  scannerGain.gain.setValueAtTime(0.0001, t);
  scannerGain.gain.exponentialRampToValueAtTime(0.12, t + 0.025);
  scannerGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  scanner.connect(scannerGain).connect(out);
  scanner.start(t); scanner.stop(t + 0.35);

  const chirp = c.createOscillator();
  const chirpGain = c.createGain();
  chirp.type = "triangle";
  chirp.frequency.setValueAtTime(980, t + 0.11);
  chirp.frequency.exponentialRampToValueAtTime(1480, t + 0.22);
  chirpGain.gain.setValueAtTime(0.0001, t + 0.1);
  chirpGain.gain.exponentialRampToValueAtTime(0.045, t + 0.12);
  chirpGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  chirp.connect(chirpGain).connect(out);
  chirp.start(t + 0.1); chirp.stop(t + 0.26);
  chirp.onended = () => { out.disconnect(); };
}

/**
 * Runs the status-processing pulse until the returned cleanup is called.
 * Multiple consumers share one loop; muting or zero volume silences pulses live.
 */
export function startStatusProcessing(): () => void {
  if (typeof window === "undefined") return () => {};
  initSfx();
  statusLoopUsers += 1;
  if (statusLoop === null) {
    playStatusPulse();
    statusLoop = setInterval(playStatusPulse, 520);
  }

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    statusLoopUsers = Math.max(0, statusLoopUsers - 1);
    if (statusLoopUsers === 0 && statusLoop !== null) {
      clearInterval(statusLoop);
      statusLoop = null;
    }
  };
}

/** Looping synthwave pad. Two detuned saws into a slow LFO-filtered chain. */
export function startAmbient() {
  initSfx();
  commitSettings({ ...audioSettings, ambientOn: true });
  const c = ensureCtx(); if (!c) return;
  if (ambientNodes) return;
  const out = c.createGain();
  out.gain.value = ambientLevel();
  out.connect(c.destination);
  ambientOutput = out;

  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 700;
  filter.Q.value = 4;
  filter.connect(out);

  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  lfo.frequency.value = 0.08;
  lfoGain.gain.value = 350;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();

  // A minor 7: A2, C3, E3, G3
  const freqs = [110, 130.81, 164.81, 196];
  const oscs = freqs.flatMap((f) => {
    const a = c.createOscillator();
    const b = c.createOscillator();
    a.type = "sawtooth"; b.type = "sawtooth";
    a.frequency.value = f; b.frequency.value = f * 1.005;
    const g = c.createGain();
    g.gain.value = 0.22;
    a.connect(g); b.connect(g);
    g.connect(filter);
    a.start(); b.start();
    return [a, b];
  });

  ambientNodes = {
    stop: () => {
      try {
        oscs.forEach((o) => o.stop());
        lfo.stop();
        out.disconnect();
      } catch { /* ignore */ }
    },
  };
}

export function stopAmbient() {
  initSfx();
  commitSettings({ ...audioSettings, ambientOn: false });
  ambientNodes?.stop();
  ambientNodes = null;
  ambientOutput = null;
}

export function toggleAmbient() {
  if (audioSettings.ambientOn) stopAmbient(); else startAmbient();
  return audioSettings.ambientOn;
}
