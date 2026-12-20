/**
 * Procedural Web Audio synthesizer producing crisp Warcraft III-style SFX
 * without requiring external audio assets.
 */
class SoundEngineImpl {
  private ctx: AudioContext | null = null;
  public muted = false;
  private lastPlayed: Record<string, number> = {};

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== "undefined") {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureCtx();
  }

  public play(name: string): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const nowMs = performance.now();
    const minGap = name === "arrow" || name === "frost" || name === "lightning" || name === "cannon" ? 70 : 35;
    if (nowMs - (this.lastPlayed[name] ?? 0) < minGap) return;
    this.lastPlayed[name] = nowMs;

    const t = ctx.currentTime;
    switch (name) {
      case "click":
        this.tone(ctx, t, 560, 420, 0.045, "triangle", 0.08);
        break;
      case "error":
        this.tone(ctx, t, 180, 140, 0.14, "sawtooth", 0.11);
        this.tone(ctx, t + 0.09, 140, 110, 0.14, "sawtooth", 0.1);
        break;
      case "build":
        this.tone(ctx, t, 130, 55, 0.16, "triangle", 0.2);
        this.tone(ctx, t + 0.04, 310, 220, 0.1, "square", 0.05);
        break;
      case "upgrade":
      case "evolve":
        this.tone(ctx, t, 523, 523, 0.11, "triangle", 0.12);
        this.tone(ctx, t + 0.08, 659, 659, 0.11, "triangle", 0.12);
        this.tone(ctx, t + 0.16, 784, 1046, 0.24, "triangle", 0.14);
        break;
      case "sell":
      case "coin":
        this.tone(ctx, t, 987, 1318, 0.08, "sine", 0.1);
        this.tone(ctx, t + 0.06, 1318, 1760, 0.14, "sine", 0.09);
        break;
      case "wish":
        this.tone(ctx, t, 440, 880, 0.2, "sine", 0.1);
        this.tone(ctx, t + 0.1, 660, 1320, 0.26, "triangle", 0.09);
        break;
      case "arrow":
        this.tone(ctx, t, 760, 280, 0.05, "triangle", 0.03);
        break;
      case "frost":
        this.tone(ctx, t, 1180, 1620, 0.065, "sine", 0.03);
        break;
      case "lightning":
        this.tone(ctx, t, 920, 240, 0.08, "sawtooth", 0.035);
        break;
      case "cannon":
        this.tone(ctx, t, 140, 42, 0.14, "triangle", 0.07);
        break;
      case "wave":
        this.tone(ctx, t, 220, 293, 0.28, "sawtooth", 0.08);
        this.tone(ctx, t + 0.18, 293, 392, 0.35, "triangle", 0.09);
        break;
      case "boss":
        this.tone(ctx, t, 98, 72, 0.42, "sawtooth", 0.14);
        this.tone(ctx, t + 0.28, 110, 82, 0.48, "sawtooth", 0.14);
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    start: number,
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), start + dur);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.01);
  }
}

export const SoundEngine = new SoundEngineImpl();
