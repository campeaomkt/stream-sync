export function dbToGain(db: number): number {
  if (db <= -60) return 0;
  return Math.pow(10, db / 20);
}

export function gainToDb(gain: number): number {
  if (gain <= 0.0001) return -60;
  return Math.max(-60, Math.min(6, 20 * Math.log10(gain)));
}

export function formatDb(db: number): string {
  if (db <= -59.5) return '-∞ dB';
  const rounded = db.toFixed(1);
  return `${db > 0 ? '+' : ''}${rounded} dB`;
}

export function dbToMeterPercent(db: number): number {
  // Maps -60 dB..0 dB to 0..100% with slight logarithmic curve for readability
  const clamped = Math.max(-60, Math.min(0, db));
  return ((clamped + 60) / 60) * 100;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function computeRmsDbFromTimeDomain(buffer: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) {
    const sample = buffer[i];
    sum += sample * sample;
  }
  const rms = Math.sqrt(sum / Math.max(1, buffer.length));
  if (rms < 0.0008) return -60;
  return Math.max(-60, Math.min(6, 20 * Math.log10(rms)));
}

export function isLikelyVirtualCable(label: string): boolean {
  const lower = label.toLowerCase();
  return (
    lower.includes('cable') ||
    lower.includes('vb-audio') ||
    lower.includes('blackhole') ||
    lower.includes('voicemeeter') ||
    lower.includes('virtual') ||
    lower.includes('soundflower') ||
    lower.includes('loopback') ||
    lower.includes('vac')
  );
}
