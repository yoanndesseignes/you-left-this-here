import * as THREE from 'three';

const FONT = "900 200px 'Mona Sans Variable', 'Helvetica Neue', Arial, sans-serif";

/** Le titre, planté dans l'eau : chaque ligne est étirée pour occuper toute la largeur. */
export class Title {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      // Il écrit la profondeur : ce qui est derrière lui reste caché. Dessiné après la mer, ses bords restent lisses.
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: true, alphaTest: 0.02, toneMapped: false, fog: false }),
    );
    this.mesh.renderOrder = -1; // avant les autres objets transparents
  }

  draw(portrait) {
    const lines = portrait ? ['YOU', 'LEFT', 'THIS', 'HERE'] : ['YOU LEFT', 'THIS HERE'];
    const W = portrait ? 1024 : 2048;
    const ctx = this.canvas.getContext('2d');
    ctx.font = FONT;
    const rows = lines.map((text) => {
      const m = ctx.measureText(text);
      const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      const k = W / width;
      return { text, k, left: m.actualBoundingBoxLeft, up: m.actualBoundingBoxAscent * k, w: width };
    });
    const gap = W * 0.022;
    const H = Math.ceil(rows.reduce((s, r) => s + r.up + gap, -gap)) + 4;
    this.canvas.width = W; this.canvas.height = H;
    ctx.fillStyle = '#fff';
    let y = 2;
    for (const r of rows) {
      y += r.up;
      ctx.setTransform(r.k, 0, 0, r.k, 0, y);
      ctx.font = FONT;
      ctx.fillText(r.text, r.left, 0);
      y += gap;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.texture.dispose();
    this.texture.needsUpdate = true;
    this.ratio = H / W;
  }
}
