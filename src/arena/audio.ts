import type { SkillDef } from './roster';

export class ArenaAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playSwitch(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.28);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  playSkill(kind: SkillDef['sound'], tier: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseGain = 0.05 + tier * 0.012;

    const tone = (
      type: OscillatorType,
      f0: number,
      f1: number,
      dur: number,
      delay = 0,
      vol = baseGain
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, f1), now + delay + dur);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    const noiseBurst = (dur: number, freq: number, delay = 0, vol = baseGain * 0.9) => {
      const size = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, size, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, now + delay);
      filter.Q.setValueAtTime(1.4, now + delay);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now + delay);
      src.stop(now + delay + dur + 0.02);
    };

    switch (kind) {
      case 'bolt':
      case 'beam':
        tone('sawtooth', 460, 140, 0.35);
        noiseBurst(0.24, 1400, 0.04);
        break;
      case 'shield':
        tone('sine', 280, 620, 0.45);
        tone('triangle', 560, 840, 0.45, 0.04, baseGain * 0.5);
        break;
      case 'slam':
        tone('sine', 160, 36, 0.5, 0.12, baseGain * 1.3);
        noiseBurst(0.4, 320, 0.12, baseGain * 1.1);
        break;
      case 'flurry':
        for (let i = 0; i < 3; i++) noiseBurst(0.12, 1800 + i * 450, i * 0.11, baseGain * 0.7);
        break;
      case 'metal':
        tone('square', 980, 310, 0.18, 0, baseGain * 0.55);
        noiseBurst(0.18, 2800, 0.02, baseGain * 0.8);
        break;
      case 'web':
        noiseBurst(0.14, 2400, 0, baseGain * 0.75);
        tone('triangle', 740, 220, 0.16);
        break;
      case 'shrink':
        tone('sine', 820, 140, 0.36);
        tone('sine', 140, 880, 0.3, 0.2, baseGain * 0.65);
        break;
      case 'flame':
        noiseBurst(0.55, 650, 0, baseGain * 1.0);
        tone('sawtooth', 140, 68, 0.45, 0, baseGain * 0.6);
        break;
      case 'storm':
        noiseBurst(0.45, 1900, 0, baseGain * 1.0);
        tone('sawtooth', 260, 48, 0.5, 0.03, baseGain * 0.9);
        break;
      case 'vortex':
        tone('triangle', 120, 320, 0.65);
        noiseBurst(0.7, 900, 0.05, baseGain * 0.8);
        break;
      case 'ult':
        tone('sine', 95, 34, 1.2, 0.0, baseGain * 1.3);
        tone('sawtooth', 190, 520, 0.9, 0.05, baseGain * 0.5);
        noiseBurst(0.9, 1100, 0.22, baseGain * 1.0);
        break;
    }
  }

  dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
