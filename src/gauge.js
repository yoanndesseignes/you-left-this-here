/** Jauge de profondeur, dans la marge de droite : où on en est, et à combien de mètres sous la surface. */
import { number, onLang, t } from './i18n.js';

export class Gauge {
  /** stops : [nom, fonction qui donne la position de défilement du chapitre]. */
  constructor(el, stops) {
    this.el = el; this.stops = stops;
    el.innerHTML = '<ol></ol><i><b></b></i>';
    const ol = el.querySelector('ol'); this.mark = el.querySelector('i'); this.text = el.querySelector('b');
    this.links = stops.map(([name, where]) => {
      const li = document.createElement('li'), button = document.createElement('button');
      button.type = 'button'; button.append(document.createElement('span'));
      button.addEventListener('click', () => scrollTo({ top: where(), behavior: 'instant' }));
      li.append(button); ol.append(li);
      return { li, button, name, where };
    });
    const names = () => this.links.forEach((l) => { l.button.firstChild.textContent = t(l.name); });
    names(); onLang(() => { names(); this.depth = undefined; });
  }

  /** Le même sommaire, en grand, pour le menu du téléphone. */
  list(ol, close) {
    const buttons = this.stops.map(([, where]) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.addEventListener('click', () => { close(); scrollTo({ top: where(), behavior: 'instant' }); });
      li.append(b); ol.append(li); return b;
    });
    const names = () => buttons.forEach((b, i) => { b.textContent = t(this.stops[i][0]); });
    names(); onLang(names);
  }

  measure() {
    this.max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    this.links.forEach((l) => { l.at = l.where() / this.max; l.li.style.top = `${l.at * 100}%`; });
  }

  /** depth : en mètres, ou null quand la page n'est pas dans l'eau. */
  set(y, depth, dark) {
    const p = Math.min(1, y / this.max);
    this.mark.style.top = `${p * 100}%`;
    const now = this.links.findLastIndex((l) => p >= l.at - 0.004);
    if (now !== this.now) { this.now = now; this.links.forEach((l, i) => l.button.toggleAttribute('aria-current', i === now)); }
    const m = depth === null ? null : Math.round(depth / 10) * 10;
    if (m !== this.depth) { this.depth = m; this.text.textContent = m === null ? '' : `${number(m)}\u00a0m`; }
    if (dark !== this.dark) { this.dark = dark; this.el.classList.toggle('dark', dark); }
  }
}
