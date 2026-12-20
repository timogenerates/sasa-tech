import { createFileRoute, Link } from "@tanstack/react-router";
import { Settings as SettingsIcon } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  getAudioSettings,
  getServerAudioSettings,
  initSfx,
  setAudioVolume,
  setSfxMuted,
  startAmbient,
  stopAmbient,
  subscribeSfx,
  type AudioVolumeChannel,
} from "@/lib/sasa-sfx";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — SASA" },
      { name: "description", content: "Adjust SASA's sound effects, background music, typing speed, and display preferences." },
      { property: "og:title", content: "Settings — SASA" },
      { property: "og:description", content: "Adjust SASA's sound effects, background music, typing speed, and display preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

const KEYS = {
  reduce: "sasa.reduceMotion",
  typing: "sasa.typingSpeed",
} as const;

function useLocal<T>(key: string, init: T) {
  const [v, setV] = useState<T>(init);
  useEffect(() => {
    try { const raw = localStorage.getItem(key); if (raw !== null) setV(JSON.parse(raw) as T); } catch { /* ignore */ }
  }, [key]);
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ }
  }, [key, v]);
  return [v, setV] as const;
}

function SettingsPage() {
  const [reduce, setReduce] = useLocal<boolean>(KEYS.reduce, false);
  const [typing, setTyping] = useLocal<number>(KEYS.typing, 55);
  const audio = useSyncExternalStore(subscribeSfx, getAudioSettings, getServerAudioSettings);

  useEffect(() => { initSfx(); }, []);

  const volumeSetter = (channel: AudioVolumeChannel) => (values: number[]) => {
    setAudioVolume(channel, values[0] ?? 0);
  };

  return (
    <div className="min-h-screen px-4 md:px-8 py-10">
      <div className="max-w-2xl mx-auto space-y-6">
        <Link to="/" className="text-xs text-muted-foreground underline">← Back to SASA</Link>
        <header className="flex items-center gap-3">
          <SettingsIcon size={22} className="text-primary" />
          <h1 className="sasa-display text-3xl tracking-widest sasa-text-glow">SETTINGS</h1>
        </header>

        <section className="sasa-panel rounded-md p-5 space-y-5">
          <div>
            <div className="sasa-mono text-[10px] uppercase tracking-widest text-muted-foreground">Audio mixer</div>
            <p className="mt-1 text-xs text-muted-foreground">Tune each SASA sound independently. Changes apply immediately.</p>
          </div>
          <Row label="Sound effects">
            <Switch
              aria-label="Sound effects"
              checked={!audio.muted}
              onCheckedChange={(enabled) => setSfxMuted(!enabled)}
            />
          </Row>
          <Row label="Background music">
            <Switch
              aria-label="Background music"
              checked={audio.ambientOn}
              onCheckedChange={(enabled) => { if (enabled) startAmbient(); else stopAmbient(); }}
            />
          </Row>
          <VolumeControl label="Master volume" value={audio.master} onChange={volumeSetter("master")} />
          <VolumeControl label="SASA typing" value={audio.typing} onChange={volumeSetter("typing")} />
          <VolumeControl
            label="Status processing"
            description="Soft futuristic scanner and data chirp while stats calibrate."
            value={audio.status}
            onChange={volumeSetter("status")}
          />
          <VolumeControl label="Interface clicks" value={audio.interface} onChange={volumeSetter("interface")} />
          <VolumeControl label="Background music volume" value={audio.ambient} onChange={volumeSetter("ambient")} />
        </section>

        <section className="sasa-panel rounded-md p-5 space-y-5">
          <div className="sasa-mono text-[10px] uppercase tracking-widest text-muted-foreground">Display</div>
          <Row label="Reduce motion / scanlines"><Switch checked={reduce} onCheckedChange={setReduce} /></Row>
          <div>
            <Label className="text-xs">Deliberate typing speed · {typing} chars/sec</Label>
            <Slider value={[typing]} min={20} max={120} step={5} onValueChange={(v) => setTyping(v[0] ?? 55)} className="mt-2" />
          </div>
        </section>

        <p className="text-[11px] text-muted-foreground">Preferences are stored locally on this device.</p>
      </div>
    </div>
  );
}

function VolumeControl({
  label,
  value,
  onChange,
  description,
}: {
  label: string;
  value: number;
  onChange: (values: number[]) => void;
  description?: string;
}) {
  return (
    <div>
      <Label className="text-xs">{label} · {value}%</Label>
      {description && <p className="mt-1 text-[11px] text-muted-foreground">{description}</p>}
      <Slider
        aria-label={label}
        value={[value]}
        min={0}
        max={100}
        step={1}
        onValueChange={onChange}
        className="mt-2"
      />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Label className="text-sm">{label}</Label>
      {children}
    </div>
  );
}
