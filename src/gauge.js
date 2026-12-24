/** Repère dans la marge de droite : les chapitres du site, et où on en est. */
import { onLang, t } from './i18n.js';

export class Gauge {
  /** stops : [nom, fonction qui donne la position de défilement du chapitre]. */
  constructor(el, stops) {
    this.el = el; this.stops = stops;
    el.innerHTML = '<ol></ol><i></i>';
    const ol = el.querySelector('ol'); this.mark = el.querySelector('i');
    this.links = stops.map(([name, where]) => {
      const li = document.createElement('li'), button = document.createElement('button');
      button.type = 'button'; button.append(document.createElement('span'));
      button.addEventListener('click', () => scrollTo({ top: where(), behavior: 'instant' }));
      li.append(button); ol.append(li);
      return { li, button, name, where };
    });
    const names = () => this.links.forEach((l) => { l.button.firstChild.textContent = t(l.name); });
    names(); onLang(names);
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

  /** dark : trait bleu, sur la page blanche. */
  set(y, dark) {
    const p = Math.min(1, y / this.max);
    this.mark.style.top = `${p * 100}%`;
    const now = this.links.findLastIndex((l) => p >= l.at - 0.004);
    if (now !== this.now) { this.now = now; this.links.forEach((l, i) => l.button.toggleAttribute('aria-current', i === now)); }
    if (dark !== this.dark) { this.dark = dark; this.el.classList.toggle('dark', dark); }
  }
}
