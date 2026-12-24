import type { SoundId } from "./cues";
import { chordAt, frequency, MELODY, STEP_SEC } from "./music";

export interface Sound {
  /** 소리 설정을 바꾼다 */
  setEnabled(enabled: boolean): void;
  play(id: SoundId): void;
  /** 지금 익고 있는 틀의 수만큼 지글거린다 */
  sizzle(count: number): void;
}

const MUSIC_VOLUME = 0.16;
const WIND_VOLUME = 0.035;
/** 음악을 이만큼 앞서 예약한다 */
const AHEAD_SEC = 0.6;
const TICK_MS = 200;

/** 소리 파일 없이 그 자리에서 만들어 낸다. 첫 터치 전이나 소리를 못 내는 기기에서는 조용하다 */
export function createSound(enabled: boolean): Sound {
  let on = enabled;
  let audio: Engine | null = null;
  let failed = false;

  /** 터치한 순간에 불러야 휴대폰이 소리를 허락한다 */
  const wake = (): void => {
    if (!on || failed || document.hidden) return;
    try {
      audio ??= new Engine();
      audio.resume();
    } catch {
      failed = true;
      audio = null;
    }
  };
  for (const type of ["pointerdown", "pointerup", "keydown"]) window.addEventListener(type, wake, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) audio?.suspend();
    else wake();
  });

  return {
    setEnabled(next) {
      on = next;
      if (on) wake();
      else audio?.suspend();
    },
    play(id) {
      if (on) audio?.play(id);
    },
    sizzle(count) {
      if (on) audio?.sizzle(count);
    },
  };
}

class Engine {
  private readonly ctx = new AudioContext();
  private readonly out: GainNode;
  private readonly noise: AudioBuffer;
  private readonly sizzleGain: GainNode;
  private sizzling = 0;
  private step = 0;
  private nextNoteAt = 0;

  constructor() {
    const { ctx } = this;
    const limiter = ctx.createDynamicsCompressor();
    limiter.connect(ctx.destination);
    this.out = ctx.createGain();
    this.out.gain.value = 0.8;
    this.out.connect(limiter);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.sizzleGain = this.loop("highpass", 3800, 0);
    const wind = this.loop("bandpass", 320, WIND_VOLUME);
    // 바람은 천천히 세졌다 약해진다
    const sway = ctx.createOscillator();
    const depth = ctx.createGain();
    sway.frequency.value = 0.09;
    depth.gain.value = WIND_VOLUME * 0.8;
    sway.connect(depth).connect(wind.gain);
    sway.start();
    setInterval(() => this.schedule(), TICK_MS);
  }

  resume(): void {
    // 아이폰은 전화 뒤에 "interrupted"가 되기도 한다
    if (this.ctx.state !== "running") void this.ctx.resume().catch(() => undefined);
  }

  suspend(): void {
    void this.ctx.suspend().catch(() => undefined);
  }

  sizzle(count: number): void {
    if (count === this.sizzling) return;
    this.sizzling = count;
    this.sizzleGain.gain.setTargetAtTime(count === 0 ? 0 : 0.012 + 0.004 * Math.min(count, 6), this.ctx.currentTime, 0.08);
  }

  play(id: SoundId): void {
    if (this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const notes = (list: readonly number[], gap: number, length = 0.22, volume = 0.16): void =>
      list.forEach((note, i) => this.tone(now + i * gap, note, length, volume, "triangle"));
    switch (id) {
      case "pour":
        this.hiss(now, 0.2, 900, 300, 0.22);
        break;
      case "fill":
        this.tone(now, 62, 0.09, 0.2, "sine", 50);
        this.hiss(now + 0.05, 0.16, 5200, 3400, 0.12);
        break;
      case "flip":
        this.hiss(now, 0.13, 700, 2600, 0.22);
        this.tone(now + 0.11, 55, 0.08, 0.22, "square", 47, 0.3);
        break;
      case "take":
        notes([72, 79], 0.05, 0.14);
        break;
      case "burnt":
        this.tone(now, 50, 0.28, 0.16, "sawtooth", 41, 0.5);
        this.hiss(now, 0.3, 2400, 500, 0.12);
        break;
      case "hand":
        this.hiss(now, 0.09, 2600, 1600, 0.16);
        this.tone(now + 0.03, 81, 0.12, 0.12, "sine");
        break;
      case "toss":
        this.tone(now, 57, 0.12, 0.16, "sine", 45);
        break;
      case "complete":
        notes([72, 76, 79], 0.07);
        break;
      case "combo":
        notes([72, 76, 79, 84, 88], 0.06, 0.26);
        break;
      case "lose":
        notes([64, 60, 55], 0.13, 0.26, 0.18);
        break;
      case "regular": // 문에 단 종
        for (const [i, note] of [88, 84, 88].entries()) this.tone(now + i * 0.14, note, 0.5, 0.1, "sine");
        break;
      case "unlock":
        notes([67, 72, 76, 79], 0.09, 0.32);
        break;
      case "extra":
        notes([79, 84], 0.08, 0.3);
        break;
      case "nudge":
        notes([60, 60], 0.1, 0.09, 0.14);
        break;
      case "over":
        notes([72, 71, 67, 64, 60], 0.2, 0.5, 0.18);
        break;
      case "tap":
        this.tone(now, 74, 0.05, 0.09, "sine");
        break;
    }
  }

  private loop(type: BiquadFilterType, cutoff: number, volume: number): GainNode {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.out);
    source.start();
    return gain;
  }

  /** 높이가 있는 짧은 소리. glideTo가 있으면 그 음까지 미끄러진다 */
  private tone(
    at: number,
    note: number,
    length: number,
    volume: number,
    type: OscillatorType,
    glideTo?: number,
    soften = 1,
  ): void {
    const { ctx } = this;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency(note), at);
    if (glideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(frequency(glideTo), at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume * soften, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain).connect(this.out);
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }

  /** 바람 소리 같은 짧은 잡음. 높이가 from에서 to로 바뀐다 */
  private hiss(at: number, length: number, from: number, to: number, volume: number): void {
    const { ctx } = this;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain).connect(this.out);
    source.start(at, Math.random());
    source.stop(at + length + 0.02);
  }

  /** 앞으로 올 음을 조금씩 예약한다. 멈춰 있는 동안에는 시계도 멈춰 이어서 들린다 */
  private schedule(): void {
    if (this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    // 타이머가 밀렸으면 놓친 음을 한꺼번에 내지 않는다
    if (this.nextNoteAt < now) this.nextNoteAt = now + 0.1;
    while (this.nextNoteAt < now + AHEAD_SEC) {
      const at = this.nextNoteAt;
      const melody = MELODY[this.step % MELODY.length]!;
      if (melody !== null) this.tone(at, melody, 0.55, MUSIC_VOLUME * 0.55, "triangle");
      const [bass, low, high] = chordAt(this.step);
      const beat = this.step % 8;
      if (beat === 0) this.tone(at, bass!, 1.4, MUSIC_VOLUME, "sine");
      if (beat === 2 || beat === 6) this.tone(at, low!, 0.5, MUSIC_VOLUME * 0.3, "sine");
      if (beat === 4) this.tone(at, high!, 0.5, MUSIC_VOLUME * 0.3, "sine");
      this.nextNoteAt += STEP_SEC;
      this.step++;
    }
  }
}
