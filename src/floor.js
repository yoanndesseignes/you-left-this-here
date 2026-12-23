/** Le fond, dernière image du site : un objet s'y pose chaque fois que 50 kg de plastique de plus partent en mer. */
const CELL = 220;
/** Vignettes de public/floaters.webp qui sont en plastique : [case, largeur en pixels]. */
const KINDS = [[0, 74], [1, 78], [7, 58], [8, 56], [9, 84], [11, 60]];
const STEP = 6; // largeur d'une colonne du tas, en pixels
export const KG = 50;

export class Floor {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.pile = document.createElement('canvas'); this.pctx = this.pile.getContext('2d');
    this.sheet = new Image(); this.sheet.src = `${import.meta.env.BASE_URL}floaters.webp`;
    this.count = 0; this.falling = [];
  }

  resize(px) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (w === this.w && h === this.h && px === this.px) return;
    Object.assign(this, { w, h, px, k: w < 760 ? 0.72 : 1 });
    for (const c of [this.canvas, this.pile]) { c.width = w * px; c.height = h * px; }
    this.heap = new Float32Array(Math.ceil(w / STEP) + 1);
    this.falling = []; this.count = 0; // le tas est refait à la nouvelle largeur
  }

  /** Choisit l'objet suivant et l'endroit où il va se poser. */
  next() {
    const [cell, width] = KINDS[Math.floor(Math.random() * KINDS.length)];
    const s = width * this.k * (0.9 + Math.random() * 0.25), reach = Math.ceil((s * 0.36) / STEP);
    let best = null;
    for (let i = 0; i < 4; i++) {
      const x = Math.random() * this.w, c = Math.round(x / STEP);
      let sum = 0, n = 0;
      for (let j = Math.max(0, c - reach); j <= Math.min(this.heap.length - 1, c + reach); j++, n++) sum += this.heap[j];
      const up = sum / n - (1 - Math.abs(x / this.w - 0.6)) * 26; // le tas est un peu bombé
      if (!best || up < best.up) best = { x, c, up, base: Math.min(sum / n, this.h * 0.34) };
    }
    for (let j = -reach; j <= reach; j++) {
      const i = best.c + j;
      if (i >= 0 && i < this.heap.length) this.heap[i] = Math.max(this.heap[i], best.base + s * 0.42 * Math.sqrt(1 - (j / (reach + 1)) ** 2));
    }
    return { cell, s, x: best.x, y: this.h - best.base - s * 0.24, turn: (Math.random() - 0.5) * (cell === 1 ? 0.5 : 2.4), roll: cell === 1 ? 0.25 : 0.7, // le dessous du sac est plat : couché, il aurait l'air coupé
       phase: Math.random() * 6, t: 0 };
  }

  paint(ctx, o, x, y, turn) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
    ctx.drawImage(this.sheet, o.cell * CELL, 0, CELL, CELL, -o.s / 2, -o.s / 2, o.s, o.s);
    ctx.restore();
  }

  settle(o) { this.pctx.setTransform(this.px, 0, 0, this.px, 0, 0); this.paint(this.pctx, o, o.x, o.y, o.turn); }

  /** kg : ce qui est parti en mer depuis l'ouverture de la page. */
  draw(kg, dt, still) {
    if (!this.sheet.complete || !this.sheet.naturalWidth || !this.w) return;
    const due = Math.floor(kg / KG);
    // Ce qui est tombé pendant qu'on ne regardait pas est déjà posé.
    const room = Math.ceil((this.w * this.h) / 2600);
    if (due - this.count > room) this.count = due - room;
    while (this.count < due) {
      const late = due - this.count > 3; this.count++;
      const o = this.next();
      if (late || still) this.settle(o); else this.falling.push(o);
    }
    const { ctx, px } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.pile, 0, 0);
    ctx.setTransform(px, 0, 0, px, 0, 0);
    this.falling = this.falling.filter((o) => {
      o.t += dt;
      const y = -o.s + o.t * 170, left = o.y - y;
      if (left <= 0) { this.settle(o); this.paint(ctx, o, o.x, o.y, o.turn); return false; }
      const sway = Math.min(1, left / 160); // il se balance en coulant, puis se pose
      this.paint(ctx, o, o.x + Math.sin(o.t * 1.5 + o.phase) * 26 * sway, y, o.turn + Math.sin(o.t * 1.1 + o.phase) * o.roll * sway);
      return true;
    });
  }
}
