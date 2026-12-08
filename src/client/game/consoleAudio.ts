export type ConsoleToneKind = 'step' | 'blocked' | 'unlock' | 'win' | 'probe';

export type ConsoleProbeStatus = 'MUTED' | 'TOO LOW' | 'STABLE' | 'TOO HIGH';

let sharedAudioCtx: AudioContext | null = null;
let visibilityBound = false;

function getAudioContextConstructor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  );
}

function ensureVisibilityListener() {
  if (visibilityBound || typeof document === 'undefined') return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && sharedAudioCtx && sharedAudioCtx.state === 'running') {
      void sharedAudioCtx.suspend().catch(() => {});
    }
  });
}

export function getOrCreateAudioContext(): AudioContext | null {
  try {
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    ensureVisibilityListener();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockConsoleAudio(): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx || ctx.state === 'running') return;
  void ctx.resume().catch(() => {});
}

function scheduleTone(
  ctx: AudioContext,
  kind: ConsoleToneKind,
  volume: number,
  probeStatus?: ConsoleProbeStatus
): void {
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const level = Math.max(0.18, Math.min(1, volume / 100));
    const maxGain = level * 0.16;

    if (kind === 'step') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      gain.gain.setValueAtTime(maxGain * 0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (kind === 'blocked') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115, now);
      gain.gain.setValueAtTime(maxGain * 0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (kind === 'unlock' || kind === 'win') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(kind === 'win' ? 660 : 554.37, now + 0.08);
      gain.gain.setValueAtTime(maxGain * 0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (kind === 'probe') {
      osc.type = probeStatus === 'STABLE' ? 'sine' : 'triangle';
      const freq =
        probeStatus === 'STABLE'
          ? 440
          : probeStatus === 'TOO LOW'
            ? 260
            : 620;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(maxGain * 0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    }
  } catch {
    // Ignore Web Audio errors
  }
}

export function playConsoleTone(
  kind: ConsoleToneKind,
  options: {
    muted: boolean;
    volume: number;
    probeStatus?: ConsoleProbeStatus;
  }
): void {
  if (options.muted || options.volume <= 0) return;
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  if (ctx.state === 'running') {
    scheduleTone(ctx, kind, options.volume, options.probeStatus);
    return;
  }

  void ctx
    .resume()
    .then(() => {
      if (ctx.state === 'running') {
        scheduleTone(ctx, kind, options.volume, options.probeStatus);
      }
    })
    .catch(() => {});
}
