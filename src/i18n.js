// Affiche le site dans la langue du visiteur. Les traductions sont dans fr.js.
import { FR, key } from './fr.js';

const memory = { get() { try { return localStorage.getItem('lang'); } catch { return null; } }, set(v) { try { localStorage.setItem('lang', v); } catch { /* navigation privée */ } } };
const root = document.documentElement;
const wanted = new URLSearchParams(location.search).get('lang') ?? (root.lang === 'fr' ? 'fr' : null) ?? memory.get() ?? navigator.language.slice(0, 2);
export let lang = wanted === 'fr' ? 'fr' : 'en';

const TITLE = 'You left this here: plastic in the ocean';
/** Dossier du site, en adresse complète : la page /fr/ est un cran plus bas. */
export const BASE = new URL(root.dataset.base ?? import.meta.env.BASE_URL, location.href).href;
/** L'adresse suit la langue : /fr/ en français. Seulement sur le vrai site. */
function address() {
  const home = document.querySelector('meta[property="og:url"]')?.content.replace(/fr\/$/, '');
  if (!home || BASE !== home || root.dataset.pages === undefined) return;
  history.replaceState(history.state, '', `${home}${lang === 'fr' ? 'fr/' : ''}${location.hash}`);
}

const items = [], seen = new WeakSet(), listeners = [];


/** Traduit un texte écrit par le code. */
export const t = (s) => (lang === 'fr' ? FR[key(s)] ?? s : s);
export const number = (n) => n.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US');
/** fn est appelé à chaque changement de langue. */
export const onLang = (fn) => listeners.push(fn);

const put = (i) => {
  const text = lang === 'fr' ? i.en.replace(i.en.trim(), () => FR[key(i.en)]) : i.en;
  if (i.node.nodeType === 3) i.node.data = text; else i.node.setAttribute('aria-label', text);
};

// La page /fr/ arrive déjà traduite : on retrouve l'anglais à partir du français.
const baked = root.lang === 'fr';
const EN = Object.fromEntries(Object.entries(FR).map(([en, fr]) => [key(fr), en]).reverse());
const source = (s) => (baked && !Object.hasOwn(FR, key(s)) && Object.hasOwn(EN, key(s)) ? s.replace(s.trim(), () => EN[key(s)]) : s);
/** Repère les textes de la page qui ont une traduction. À rappeler quand on en ajoute. */
export function scan() {
  const add = (node, now) => { const en = source(now); if (!seen.has(node) && Object.hasOwn(FR, key(en))) { seen.add(node); const i = { node, en }; items.push(i); put(i); } };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) add(walk.currentNode, walk.currentNode.data);
  for (const el of document.querySelectorAll('[aria-label]')) add(el, el.getAttribute('aria-label'));
}

function apply() {
  root.lang = lang;
  document.title = t(TITLE);
  address();
  items.forEach(put);
  for (const b of document.querySelectorAll('.lang')) {
    b.textContent = lang === 'fr' ? 'EN' : 'FR';
    b.lang = lang === 'fr' ? 'en' : 'fr';
    b.setAttribute('aria-label', lang === 'fr' ? 'English version' : 'Version française');
  }
  listeners.forEach((fn) => fn());
}
addEventListener('click', (e) => {
  if (!e.target.closest('.lang')) return;
  lang = lang === 'fr' ? 'en' : 'fr';
  memory.set(lang);
  apply();
});
scan(); apply();
