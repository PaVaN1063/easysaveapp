export const RATE = 48000;
export type Sound = { left: Float32Array; right: Float32Array; rate: number; /** Seconds from the start of the clip. */ time: number };
type Emit = (left: Float32Array, right: Float32Array, firstFrame: number) => Promise<void>;

/**
 * Lays the sound of every clip on one 48 kHz stereo track. Phones and apps record at different rates,
 * and some clips are silent, so each clip is converted and any gap is filled with silence.
 */
export class AudioJoiner {
  private left = new Float32Array(RATE);
  private right = new Float32Array(RATE);
  private filled = 0;
  private sent = 0;
  private clipEnd = 0;
  private clipStart = 0;
  private last: { left: number; right: number; frame: number } | null = null;

  private emit: Emit;
  constructor(emit: Emit) { this.emit = emit; }
  private get now() { return this.sent + this.filled; }

  /** Starts the next clip. Times are in seconds on the finished video. */
  async startClip(start: number, end: number) {
    await this.silenceUntil(Math.round(start * RATE));
    this.clipStart = this.now;
    this.clipEnd = Math.round(end * RATE);
    this.last = null;
  }

  async add({ left, right, rate, time }: Sound) {
    const step = rate / RATE;
    // Line up with the previous piece, so rounding never leaves a click between them.
    let first = Math.round(time * rate);
    if (this.last && Math.abs(first - this.last.frame - 1) <= 2) first = this.last.frame + 1;
    else this.last = null;
    const joins = this.last;
    await this.silenceUntil(Math.min(this.clipEnd, this.clipStart + Math.ceil((joins ? joins.frame : first) / step)));
    while (this.now < this.clipEnd) {
      const at = (this.now - this.clipStart) * step - first;
      const low = Math.floor(at), mix = at - low;
      if (low >= left.length || (low === left.length - 1 && mix > 0)) break;
      const pick = (data: Float32Array, i: number, before: number) => (i < 0 ? before : data[i]);
      const high = mix > 0 ? low + 1 : low;
      await this.push(
        pick(left, low, joins?.left ?? 0) * (1 - mix) + pick(left, high, 0) * mix,
        pick(right, low, joins?.right ?? 0) * (1 - mix) + pick(right, high, 0) * mix,
      );
    }
    if (left.length) this.last = { left: left[left.length - 1], right: right[right.length - 1], frame: first + left.length - 1 };
  }

  /** Fills the rest of the clip, so the next one starts exactly with its picture. */
  endClip() { return this.silenceUntil(this.clipEnd); }
  async finish() { if (this.filled) await this.flush(); }

  private async silenceUntil(frame: number) { while (this.now < frame) await this.push(0, 0); }
  private push(l: number, r: number): Promise<void> | void {
    this.left[this.filled] = l;
    this.right[this.filled] = r;
    if (++this.filled === RATE) return this.flush();
  }
  private async flush() {
    const at = this.sent, n = this.filled;
    this.sent += n;
    this.filled = 0;
    await this.emit(this.left.slice(0, n), this.right.slice(0, n), at);
  }
}

/** The finished video takes the shape of the first clip. 4K is brought down to 1080p so phones can handle it. */
export function frameSize(width: number, height: number) {
  const scale = Math.min(1, 1920 / Math.max(width, height), 1080 / Math.min(width, height));
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(width), height: even(height) };
}
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
