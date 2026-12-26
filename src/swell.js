import { BASE } from './i18n.js';
/** La mer du chargement et celle de la fin : trois rangs de vaguelettes, et des déchets qui dérivent entre eux. */
const ROWS = [
  { color: '#8fb0ff', lift: 25, drift: 34, height: 1.0, seed: 0, current: 11, scale: 0.78 },
  { color: '#3f70ee', lift: 13, drift: -48, height: 0.9, seed: 40, current: -15, scale: 0.9 },
  { color: '#0033bb', lift: 0, drift: 62, height: 0.8, seed: 90, current: 21, scale: 1 },
];

/** Vignettes de public/floaters.webp, dans l'ordre : [rang de vague, largeur en pixels, part sous l'eau]. */
const CELL = 220;
const FLOATERS = [
  [2, 50, 0.44], // bouteille
  [1, 52, 0.40], // sac
  [2, 32, 0.46], // canette
  [0, 62, 0.44], // bidon rouge
  [1, 60, 0.46], // bidon jaune
  [2, 60, 0.46], // bidon vert
  [0, 58, 0.42], // pneu
  [2, 34, 0.36], // ballon
  [1, 38, 0.42], // gobelet
  [0, 60, 0.42], // fût bleu
  [1, 48, 0.46], // bouteille en verre
  [2, 40, 0.46], // tong
];
const GAP = 380; // distance entre deux objets d'un même rang

export class Swell {
  /** colors : une couleur par rang, du fond vers l'avant. */
  constructor(canvas, colors) {
    this.rows = colors ? ROWS.map((row, i) => ({ ...row, color: colors[i] })) : ROWS;
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.force = 0;
    this.sheet = new Image(); this.sheet.src = `${BASE}floaters.webp`;
  }

  resize(px) {
    this.w = this.canvas.clientWidth; this.h = this.canvas.clientHeight;
    this.canvas.width = this.w * px; this.canvas.height = this.h * px; this.px = px;
  }

  /** Hauteur de l'eau d'un rang à l'abscisse x. */
  level(row, x, time, size) {
    const p = x - time * row.drift + row.seed;
    // Deux ondes de longueurs voisines : les vaguelettes naissent, grossissent et s'effacent.
    const crest = Math.sin(p * 0.034) * 0.75 + Math.sin(p * 0.049 + time * 0.8 + row.seed) * 0.45;
    const swell = Math.sin(x * 0.0052 + time * 0.75 + row.seed) * 7;
    const vary = 0.65 + 0.35 * Math.sin(p * 0.0091 + row.seed);
    return this.h - 24 - row.lift + swell - crest * vary * 9 * row.height * size;
  }

  /** speed : vitesse de défilement, en pixels par seconde. */
  draw(time, speed, dt) {
    const { ctx, w, h, px } = this;
    const push = Math.min(1, Math.abs(speed) / 1400);
    this.force += (push - this.force) * (1 - Math.exp(-dt * (push > this.force ? 8 : 1.6)));
    const size = 1 + this.force * 1.1;
    const ready = this.sheet.complete && this.sheet.naturalWidth > 0, small = w < 760 ? 0.82 : 1;
    ctx.setTransform(px, 0, 0, px, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.rows.forEach((row, r) => {
      // Les objets d'un rang sont peints juste avant sa vague : elle en recouvre le bas.
      if (ready) {
        const mine = FLOATERS.map((f, i) => [...f, i]).filter((f) => f[0] === r);
        const count = Math.max(2, Math.ceil((w + 160) / GAP)), loop = count * GAP;
        for (let k = 0; k < count; k++) {
          const [, width, sunk, cell] = mine[k % mine.length];
          const x = ((((k + r * 0.36) * GAP + Math.sin(k * 7.3 + r) * 60 + time * row.current) % loop) + loop) % loop - 80;
          if (x > w + 60) continue;
          const s = width * 1.32 * row.scale * small, reach = s * 0.35;
          const left = this.level(row, x - reach, time, size), right = this.level(row, x + reach, time, size);
          const bob = Math.sin(time * 1.3 + k * 2.1 + r) * 1.6;
          ctx.save();
          ctx.translate(x, (left + right) / 2 + bob + s * (sunk - 0.58));
          ctx.rotate(Math.atan2(right - left, reach * 2) * 0.9 + Math.sin(time * 0.9 + k * 1.7) * 0.07);
          ctx.drawImage(this.sheet, cell * CELL, 0, CELL, CELL, -s / 2, -s / 2, s, s);
          ctx.restore();
        }
      }
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w + 4; x += 4) ctx.lineTo(x, this.level(row, x, time, size));
      ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = row.color; ctx.fill();
    });
  }
}
