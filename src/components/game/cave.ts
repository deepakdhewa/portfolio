// Cave Swing: the rules. No drawing and no DOM in here, just the cave and the miner in it.
// Hold to hook the ceiling and swing, let go to fly. Lava, spikes and an empty lantern end the run.
// Units are "pixels" of the pixel art; the view is always H of them tall.

export const H = 120;
export const LAVA = 110; // y of the lava surface
export const BLOCK = 8; // the ceiling is made of blocks this size
export const START_X = 40;
export const LEDGE = { right: 54, y: 94 }; // the rock you jump from

const GRAVITY = 285;
const MAX_SPEED = 205;
const STEP = 1 / 120;
const BODY = 5; // half the miner's size

export type End = "lava" | "spike" | "dark";
export type Event = "hook" | "release" | "crystal" | "bat" | "over";

export type Crystal = { x: number; y: number; kind: number; taken: boolean };
export type Spike = { x: number; w: number; h: number };
export type Bat = { x: number; y: number; baseY: number; t: number; hit: boolean };
export type Rope = { x: number; y: number; len: number; t: number };

export const CRYSTALS = [
  { points: 5, light: 0.07 }, // emerald
  { points: 10, light: 0.12 }, // diamond
  { points: 25, light: 0.45 }, // amethyst
];

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export class Cave {
  x = START_X;
  y = LEDGE.y - 7;
  vx = 0;
  vy = 0;
  t = 0;
  light = 1; // how full the lantern is, 0 to 1
  rope: Rope | null = null;
  swings = 0;
  points = 0;
  farthest = START_X;
  end: End | null = null;
  blocks: number[] = []; // ceiling thickness per column
  crystals: Crystal[] = [];
  spikes: Spike[] = [];
  bats: Bat[] = [];

  private left = 0; // time not yet simulated
  private nextPattern = 150;
  private nextSpike = 820;
  private nextBat = 2200;

  private emit: (e: Event, x: number, y: number, kind: number) => void;

  constructor(emit: (e: Event, x: number, y: number, kind: number) => void = () => {}) {
    this.emit = emit;
    this.grow(1000);
  }

  get metres() {
    return Math.floor((this.farthest - START_X) / 10);
  }

  get score() {
    return this.metres + this.points;
  }

  private rand(a: number, b: number) {
    return a + Math.random() * (b - a);
  }

  ceiling(x: number) {
    return (this.blocks[Math.max(0, Math.floor(x / BLOCK))] ?? 1) * BLOCK;
  }

  /** Jump off the ledge. */
  start() {
    this.vx = 100;
    this.vy = -170;
  }

  /** Where the hook would land right now: up and ahead, farther when you are lower. */
  aim() {
    const room = this.y - this.ceiling(this.x);
    const x = this.x + clamp(room * 0.8, 28, 58);
    return { x, y: this.ceiling(x) };
  }

  /** Build the cave up to x. */
  grow(to: number) {
    while (this.blocks.length * BLOCK < to) {
      const last = this.blocks[this.blocks.length - 1] ?? 2;
      const next = clamp(last + Math.round(this.rand(-1.4, 1.4)), 1, 3);
      for (let n = Math.floor(this.rand(2, 6)); n > 0; n--) this.blocks.push(next);
    }
    while (this.nextSpike < to) {
      const hard = clamp((this.nextSpike - 800) / 7000, 0, 1);
      const h = Math.round(this.rand(13 + hard * 8, 20 + hard * 24));
      this.spikes.push({ x: Math.round(this.nextSpike), w: 12 + Math.round(h / 4) * 2, h });
      this.nextSpike += this.rand(190 - hard * 50, 420 - hard * 170);
    }
    while (this.nextPattern < to) {
      // crystals hang along the path of a swing (sagging) or of a flight (arching)
      const n = Math.floor(this.rand(3, 6));
      const sag = Math.random() < 0.5;
      const y = sag ? this.rand(58, 68) : this.rand(50, 62);
      const rare = Math.random() < 0.13;
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
        const bend = (1 - u * u) * 13;
        const mid = i === Math.floor(n / 2);
        const kind = rare && mid ? 2 : Math.random() < 0.25 ? 1 : 0;
        this.crystals.push({ x: this.nextPattern + i * 14, y: y + (sag ? bend : -bend), kind, taken: false });
      }
      this.nextPattern += n * 14 + this.rand(90, 190);
    }
    while (this.nextBat < to) {
      const baseY = this.rand(42, 76);
      this.bats.push({ x: this.nextBat, y: baseY, baseY, t: this.rand(0, 6), hit: false });
      this.nextBat += this.rand(450, 1000);
    }
  }

  private hook() {
    const a = this.aim();
    const dx = this.x - a.x;
    const dy = this.y - a.y;
    const len = Math.hypot(dx, dy);
    this.rope = { x: a.x, y: a.y, len, t: 0 };
    this.swings++;
    // turn the fall into swing instead of stopping dead at the end of the rope
    const tx = dy / len;
    const ty = -dx / len;
    const along = this.vx * tx + this.vy * ty;
    const speed = Math.hypot(this.vx, this.vy);
    const keep = this.vx > -20 ? Math.max(along, speed * 0.85) : along;
    this.vx = tx * keep;
    this.vy = ty * keep;
    this.emit("hook", a.x, a.y, 0);
  }

  private letGo() {
    this.rope = null;
    if (this.vx > 0) {
      this.vx *= 1.06;
      this.vy = this.vy * 1.06 - 14;
    }
    this.emit("release", this.x, this.y, 0);
  }

  private finish(end: End) {
    this.end = end;
    this.rope = null;
    this.emit("over", this.x, this.y, 0);
  }

  update(dt: number, held: boolean) {
    this.left += dt;
    while (this.left >= STEP && !this.end) {
      this.left -= STEP;
      this.step(STEP, held);
    }
  }

  private step(dt: number, held: boolean) {
    this.t += dt;
    this.grow(this.x + 1000);

    // the hop off the ledge comes first, then the hook can fly
    if (held && !this.rope && this.t > 0.3) this.hook();
    else if (!held && this.rope) this.letGo();

    this.vy += GRAVITY * dt;
    const r = this.rope;
    if (r) {
      r.t += dt;
      // the rope reels itself to a length that clears the lava
      const want = clamp(r.len, 36, LAVA - 19 - r.y);
      const was = r.len;
      r.len += clamp(want - r.len, -95 * dt, 60 * dt);

      let dx = this.x - r.x;
      let dy = this.y - r.y;
      let d = Math.hypot(dx, dy) || 1;
      let tx = dy / d;
      let ty = -dx / d;
      let v = (this.vx * tx + this.vy * ty) * (was / r.len);
      if (v > 0 && v < 135) v += 40 * dt; // a little push keeps a good swing going
      this.x += tx * v * dt;
      this.y += ty * v * dt;
      dx = this.x - r.x;
      dy = this.y - r.y;
      d = Math.hypot(dx, dy) || 1;
      this.x = r.x + (dx / d) * r.len;
      this.y = r.y + (dy / d) * r.len;
      tx = dy / d;
      ty = -dx / d;
      this.vx = tx * v;
      this.vy = ty * v;
    } else {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > MAX_SPEED) {
      this.vx *= MAX_SPEED / speed;
      this.vy *= MAX_SPEED / speed;
    }

    // bump the ceiling and the wall behind the start
    const top = this.ceiling(this.x) + BODY + 2;
    if (this.y < top) {
      this.y = top;
      if (this.vy < 0) this.vy = 0;
    }
    if (this.x < 12) {
      this.x = 12;
      this.vx = Math.abs(this.vx) * 0.5;
    }
    // the ledge is solid, but only from above
    if (this.x < LEDGE.right && this.y > LEDGE.y - 7 && this.vy > 0) {
      this.y = LEDGE.y - 7;
      this.vy = -150;
      this.vx = 100;
      this.rope = null;
    }
    this.farthest = Math.max(this.farthest, this.x);

    for (const c of this.crystals) {
      if (c.taken || Math.abs(c.x - this.x) > 11 || Math.abs(c.y - this.y) > 12) continue;
      c.taken = true;
      this.points += CRYSTALS[c.kind].points;
      this.light = Math.min(1, this.light + CRYSTALS[c.kind].light);
      this.emit("crystal", c.x, c.y, c.kind);
    }

    for (const b of this.bats) {
      if (Math.abs(b.x - this.x) > 600) continue;
      b.t += dt;
      b.x -= 26 * dt;
      b.y = b.baseY + Math.sin(b.t * 2.6) * 11;
      if (b.hit || Math.abs(b.x - this.x) > 9 || Math.abs(b.y - this.y) > 9) continue;
      b.hit = true;
      this.light -= 0.22;
      this.emit("bat", b.x, b.y, 0);
    }

    // the flame burns down, a bit faster the deeper you are
    this.light -= dt / Math.max(11, 27 - this.farthest / 700);
    if (this.light <= 0) {
      this.light = 0;
      return this.finish("dark");
    }

    for (const s of this.spikes) {
      const off = Math.abs(s.x - this.x);
      const height = this.y + BODY - (LAVA - s.h); // how far below the tip the boots are
      // spikes widen towards the bottom; the hit area is a little thinner than the drawing
      if (height > 2 && off < 2 + (s.w / 2) * Math.min(1, height / s.h)) return this.finish("spike");
    }
    if (this.y > LAVA - 3) this.finish("lava");
  }
}
