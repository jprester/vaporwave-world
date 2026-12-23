// Decides the render resolution from how evenly frames arrive: a step down
// when many come late (another app on the GPU, a hot laptop, a slow one), a
// step back up after a long smooth stretch. No three.js or React in here;
// AdaptiveResolution.tsx feeds it.

export const DPR_STEPS = [1.5, 1.25, 1];

const WINDOW_MS = 1000;
const LATE = 1.4; // times the frame interval
const TOO_MANY_LATE = 0.12; // of a window's frames
const BAD_WINDOWS = 2; // in a row, so one hitch doesn't count
const SETTLE_MS = 1500; // after a change, or a pause: not judged
const PAUSE_MS = 250; // a gap this long is a hidden tab or a load
const RETRY_MS = 20_000; // smooth for this long before trying a step up
const MAX_RETRY_MS = 320_000;

export class ResolutionGovernor {
  private step = 0;
  private last = -1;
  private judgeFrom = 0;
  private windowStart = -1;
  private frames = 0;
  private late = 0;
  private bad = 0;
  private smoothSince = -1;
  private raisedAt = -Infinity;
  private retry = RETRY_MS;
  private readonly interval: number;

  constructor(interval: number) {
    this.interval = interval;
  }

  get dpr() {
    return DPR_STEPS[this.step];
  }

  // Call once per drawn frame, with its time in ms. True if `dpr` changed.
  frame(now: number): boolean {
    const gap = this.last < 0 ? 0 : now - this.last;
    this.last = now;
    if (gap > PAUSE_MS || this.windowStart < 0) this.settle(now);
    if (now < this.judgeFrom) return false;

    this.frames++;
    if (gap > this.interval * LATE) this.late++;
    if (now - this.windowStart < WINDOW_MS) return false;

    const isBad = this.late > this.frames * TOO_MANY_LATE;
    this.windowStart = now;
    this.frames = this.late = 0;
    if (isBad) {
      this.smoothSince = now;
      if (++this.bad >= BAD_WINDOWS && this.step < DPR_STEPS.length - 1) {
        // The last step up didn't hold: wait longer before the next.
        if (now - this.raisedAt < RETRY_MS) this.retry = Math.min(this.retry * 2, MAX_RETRY_MS);
        return this.moveTo(this.step + 1, now);
      }
      return false;
    }
    this.bad = 0;
    if (this.step > 0 && now - this.smoothSince >= this.retry) {
      this.raisedAt = now;
      return this.moveTo(this.step - 1, now);
    }
    return false;
  }

  private moveTo(step: number, now: number) {
    this.step = step;
    this.smoothSince = now;
    this.settle(now);
    return true;
  }

  private settle(now: number) {
    this.judgeFrom = now + SETTLE_MS;
    this.windowStart = this.judgeFrom;
    this.frames = this.late = this.bad = 0;
    if (this.smoothSince < 0) this.smoothSince = now;
  }
}
