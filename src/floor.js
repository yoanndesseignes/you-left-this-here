import { BASE } from './i18n.js';
/** Le fond, dernière image du site : un objet s'y pose chaque fois que 50 kg de plastique de plus partent en mer. */
const CELL = 200, COLS = 10;
/** Vignettes de public/debris.webp, deux par modèle 3D, dans l'ordre : [largeur en pixels, matière (pour le son), rotation permise]. */
const KINDS = [
  [82, 'plastic', 3], [80, 'plastic', 3], [84, 'plastic', 1.6], [104, 'drum', 3], [60, 'rubber', 6],
  [68, 'soft', 3], [50, 'plastic', 6], [58, 'plastic', 6], [94, 'soft', 0.4], [112, 'soft', 1],
  [48, 'can', 6], [84, 'glass', 6], [96, 'rubber', 2], [72, 'can', 0.8], [112, 'drum', 2],
  [112, 'drum', 2], [112, 'drum', 2], [112, 'drum', 2], [112, 'drum', 2], [190, 'container', 0.5],
];
const CONTAINER = 19;
const STEP = 6; // largeur d'une colonne du tas, en pixels
export const KG = 50;

export class Floor {
  /** onland(matière, position de 0 à 1, taille) est appelé quand un objet se pose. */
  constructor(canvas, onland) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.onland = onland;
    this.pile = document.createElement('canvas'); this.pctx = this.pile.getContext('2d');
    this.sheet = new Image(); this.sheet.src = `${BASE}debris.webp`;
    this.count = 0; this.falling = []; this.deck = [];
  }

  resize(px) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    // Le tas s'arrête sous les signatures.
    const text = document.querySelector('#credits').getBoundingClientRect().bottom - this.canvas.getBoundingClientRect().top;
    this.limit = Math.max(60, Math.min(h * 0.34, h - text - 100));
    if (w === this.w && h === this.h && px === this.px) return;
    Object.assign(this, { w, h, px, k: w < 760 ? 0.66 : Math.min(1.35, Math.max(1, w / 1500)) });
    for (const c of [this.canvas, this.pile]) { c.width = w * px; c.height = h * px; }
    this.heap = new Float32Array(Math.ceil(w / STEP) + 1);
    this.falling = []; this.count = 0; // le tas est refait à la nouvelle largeur
  }

  /** On distribue comme un paquet de cartes : tous les modèles passent avant qu'un seul revienne. */
  draw1() {
    if (!this.deck.length) {
      this.deck = KINDS.map((_, i) => i);
      for (let i = this.deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]; }
    }
    return this.deck.pop();
  }

  /** Choisit l'objet suivant et l'endroit où il va se poser. */
  next() {
    let kind = this.draw1();
    if (kind === CONTAINER && (this.w < 760 || Math.random() < 0.65)) kind = this.draw1(); // il prend de la place : plus rare
    const [width, matter, free] = KINDS[kind];
    const s = width * this.k * (0.92 + Math.random() * 0.2), reach = Math.ceil((s * 0.34) / STEP);
    let best = null;
    for (let i = 0; i < 5; i++) {
      const x = Math.random() * this.w, c = Math.round(x / STEP);
      let sum = 0, n = 0;
      for (let j = Math.max(0, c - reach); j <= Math.min(this.heap.length - 1, c + reach); j++, n++) sum += this.heap[j];
      const base = sum / n, up = base - (1 - Math.abs(x / this.w - 0.62)) * 40; // le tas est un peu bombé
      if (!best || up < best.up) best = { x, c, up, base };
    }
    for (let j = -reach; j <= reach; j++) {
      const i = best.c + j;
      if (i >= 0 && i < this.heap.length) this.heap[i] = Math.max(this.heap[i], best.base + s * 0.36 * Math.sqrt(1 - (j / (reach + 1)) ** 2));
    }
    return {
      cell: kind * 2 + (Math.random() < 0.5 ? 0 : 1), s, matter, x: best.x, y: this.h - best.base - s * 0.22,
      turn: (Math.random() - 0.5) * free, flip: Math.random() < 0.5 && kind !== 13 ? -1 : 1, roll: Math.min(0.7, free * 0.3),
      speed: 130 + s * 0.45, phase: Math.random() * 6, t: 0,
    };
  }

  paint(ctx, o, x, y, turn) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(o.flip, 1);
    ctx.drawImage(this.sheet, (o.cell % COLS) * CELL, Math.floor(o.cell / COLS) * CELL, CELL, CELL, -o.s / 2, -o.s / 2, o.s, o.s);
    ctx.restore();
  }

  settle(o) { this.pctx.setTransform(this.px, 0, 0, this.px, 0, 0); this.paint(this.pctx, o, o.x, o.y, o.turn); }

  /** Quand le tas est assez haut, il s'enfonce : les couches du dessous sortent de l'image. */
  sink(most) {
    let mean = 0;
    for (const v of this.heap) mean += v;
    const by = Math.min(most, Math.floor(mean / this.heap.length - this.limit));
    if (by <= 0) return;
    this.pctx.setTransform(1, 0, 0, 1, 0, 0);
    this.pctx.globalCompositeOperation = 'copy';
    this.pctx.drawImage(this.pile, 0, Math.round(by * this.px));
    this.pctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < this.heap.length; i++) this.heap[i] -= by;
    for (const o of this.falling) o.y += by;
  }

  /** kg : ce qui est parti en mer depuis l'ouverture de la page. */
  draw(kg, dt, still) {
    if (!this.sheet.complete || !this.sheet.naturalWidth || !this.w) return;
    const due = Math.floor(kg / KG);
    // Ce qui est tombé pendant qu'on ne regardait pas est déjà posé.
    const room = Math.ceil((this.w * this.h) / (2200 * this.k ** 2));
    if (due - this.count > room) this.count = due - room;
    while (this.count < due) {
      const late = due - this.count > 3; this.count++;
      const o = this.next();
      if (late || still) { this.settle(o); this.sink(200); } else this.falling.push(o);
    }
    this.sink(1);
    const { ctx, px } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.pile, 0, 0);
    ctx.setTransform(px, 0, 0, px, 0, 0);
    this.falling = this.falling.filter((o) => {
      o.t += dt;
      const y = -o.s + o.t * o.speed, left = o.y - y;
      if (left <= 0) { this.settle(o); this.paint(ctx, o, o.x, o.y, o.turn); this.onland?.(o.matter, o.x / this.w, o.s / this.k); return false; }
      const sway = Math.min(1, left / 160); // il se balance en coulant, puis se pose
      this.paint(ctx, o, o.x + Math.sin(o.t * 1.5 + o.phase) * 26 * sway, y, o.turn + Math.sin(o.t * 1.1 + o.phase) * o.roll * sway);
      return true;
    });
  }
}
