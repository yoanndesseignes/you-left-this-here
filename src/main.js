import * as THREE from 'three';
import { DECAY, EXTRA, ITEMS, SOURCES, START_YEAR, THEMES, TONNES_PER_YEAR } from './data.js';
import { clamp01, ease, range, track } from './math.js';
import { END, Field, pathX, START } from './field.js';
import { CONTACT, Ocean, waveHeight } from './ocean.js';
import { Level } from './level.js';
import { skyLight } from './light.js';
import { Stage } from './stage.js';
import { loader } from './loader.js';
import { Swell } from './swell.js';
import { track as count } from './stats.js';
import { Title } from './title.js';
import { Floor } from './floor.js';
import { Gauge } from './gauge.js';
import { lang, number, onLang, scan, t as tr } from './i18n.js';
import { GROUPS } from './actions.js';
import { chosen as chime, hit, land, mix, toggleSound, touch, vanish } from './sound.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 760px), (max-height: 500px)').matches;
const narrow = matchMedia('(max-width: 760px)');

/* ---------- Contenu ---------- */

const order = [];
const refs = (keys) => keys.map((k) => {
  if (!order.includes(k)) order.push(k);
  const n = order.indexOf(k) + 1;
  return `<a href="${SOURCES[k][2]}" target="_blank" rel="noopener" aria-label="Source ${n}: ${SOURCES[k][0]}, ${SOURCES[k][1]}">${n}</a>`;
}).join('');
const fill = (el) => { const s = document.createElement('span'); s.className = 'ref'; s.innerHTML = refs(el.dataset.src.split(' ')); el.replaceWith(s); };
$$('main .ref').forEach(fill);
const INFO = [...ITEMS, ...EXTRA];
INFO.forEach((i) => refs([i.source, ...(i.more ? [i.more[2]] : [])]));
GROUPS.forEach((g) => g.actions.forEach((a) => refs([...a.en.src, ...a.fr.src])));
$$('footer .ref').forEach(fill);
$('#source-list').innerHTML = Object.entries(THEMES).map(([theme, name]) => `<details><summary><h3>${name}</h3><span>${order.filter((k) => SOURCES[k][3] === theme).length} sources</span></summary><ol>${
  order.map((k, i) => [SOURCES[k], i + 1]).filter(([s]) => s[3] === theme)
    .map(([[who, what, url], n]) => `<li value="${n}"><a href="${url}" target="_blank" rel="noopener"><i>${n}</i><b>${who}</b><span>${what}</span></a></li>`).join('')
}</ol></details>`).join('');
$('#decay').innerHTML = DECAY.map((d) => `<li>${d.name}<span>${Number.isFinite(d.years) ? `${d.years} years` : 'Never'}</span></li>`).join('');
$('#inv-list').innerHTML = ITEMS.map((i, n) => `<li><button type="button" data-n="${n}">${i.name}</button></li>`).join('');

scan();

/* ---------- Et maintenant ? ---------- */

const kept = { read() { try { return JSON.parse(localStorage.getItem('gestes')) ?? []; } catch { return []; } }, write(v) { try { localStorage.setItem('gestes', JSON.stringify(v)); } catch { /* navigation privée */ } } };
const doing = new Set(kept.read());
const copy = async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { prompt('', text); return false; } };
function tally() {
  const n = doing.size, text = n ? tr(n === 1 ? 'You picked 1 thing to do.' : 'You picked {n} things to do.').replace('{n}', n) : '';
  $('#tally').textContent = text; $('#tally-end').textContent = text;
}
const open = new Set([GROUPS[0].actions[0].id]); // sur téléphone, les gestes sont repliés sauf le premier
function actions() {
  const fold = narrow.matches;
  $('#actions').innerHTML = GROUPS.map((g) => `<section><h3>${g[lang]}</h3><ul>${g.actions.map((a) => {
    const c = a[lang], on = doing.has(a.id), shown = !fold || open.has(a.id);
    return `<li data-id="${a.id}" class="${on ? 'on' : ''}"><span class="thing" aria-hidden="true"><i style="background-position:${(a.cell % 10) / 9 * 100}% ${Math.floor(a.cell / 10) / 3 * 100}%"></i><svg viewBox="0 0 40 40"><path d="M9 21.5l7.5 7.5L31 12"/></svg></span><h4>${fold ? `<button type="button" class="fold" aria-expanded="${shown}">${c.title}</button>` : c.title}</h4><div class="more"${shown ? '' : ' hidden'}><p>${c.text}${c.src.length ? `<span class="ref">${refs(c.src)}</span>` : ''}</p><div class="do"><button type="button" class="pick" aria-pressed="${on}">${tr(on ? 'I’m doing it' : 'I’ll do it')}</button>${
      c.link ? `<a href="${c.link[1]}" target="_blank" rel="noopener">${c.link[0]}</a>` : ''}${c.copy ? `<button type="button" class="copy">${c.copy[0]}</button>` : ''}${c.share ? `<button type="button" class="send">${c.share}</button>` : ''}</div></div></li>`;
  }).join('')}</ul></section>`).join('');
  tally();
}
actions(); onLang(actions); narrow.addEventListener('change', actions);
$('#actions').addEventListener('click', async (e) => {
  const button = e.target.closest('button'), li = e.target.closest('li');
  if (!button) return;
  const id = li.dataset.id, c = GROUPS.flatMap((g) => g.actions).find((a) => a.id === id)[lang];
  if (button.matches('.fold')) {
    const show = !open.has(id);
    if (show) open.add(id); else open.delete(id);
    button.setAttribute('aria-expanded', show); li.querySelector('.more').hidden = !show;
  } else if (button.matches('.pick')) {
    const on = !doing.has(id);
    if (on) { doing.add(id); chime(doing.size); } else doing.delete(id);
    li.classList.toggle('on', on); button.setAttribute('aria-pressed', on); button.textContent = tr(on ? 'I’m doing it' : 'I’ll do it');
    kept.write([...doing]); tally(); if (on) count(`geste-${id}`);
  } else if (button.matches('.copy')) {
    if (await copy(c.copy[1])) { button.textContent = tr('Message copied'); setTimeout(() => { button.textContent = c.copy[0]; }, 2600); }
  } else $('#share').click();
});

/* ---------- Rendu ---------- */

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' });
} catch {
  root.classList.add('no-gl');
  loader.remove();
}
if (renderer) start();
else {
  $('#inv-name').textContent = tr('Inventory');
  $('#inv-figure').remove();
  $('#inv-text').innerHTML = ITEMS.map((i) => `<b>${tr(i.name)}.</b> ${tr(i.figure)} ${tr(i.text)}`).join('<br><br>');
}

function start() {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 460);
  scene.environment = skyLight(renderer);
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog(0, 40, 190);
  const sun = new THREE.DirectionalLight('#fff4e0', 2.6);
  const rim = new THREE.DirectionalLight('#5f8dff', 0);
  scene.add(sun, sun.target, rim, rim.target);

  const ocean = new Ocean(small ? 130 : 200);
  const title = new Title();
  const field = new Field(small ? 0.62 : 1, innerWidth < innerHeight);
  const stage = new Stage({ points: small ? 16000 : 42000, detail: small ? 'mid' : 'hi' });
  const level = new Level(), swell = new Swell($('#swell')), floor = new Floor($('#floor canvas'), land);
  scene.add(level.mesh, ocean.mesh, title.mesh, field.group, stage.group);
  ocean.uniforms.uText.value = title.texture; ocean.uniforms.uCenter.value = END;

  /* Encart : cliquer sur un déchet donne ses chiffres, sans quitter la mer. */
  const ray = new THREE.Raycaster();
  const coarse = matchMedia('(pointer: coarse)').matches;
  const info = (o) => INFO.find((i) => i.id === o.spec.item);
  const cite = (key) => `<span class="ref">${refs([key])}</span>`;
  const card = {
    el: $('#card'), lead: $('#lead'), object: null, point: new THREE.Vector3(),
    open(o) {
      const i = info(o);
      $('#card-name').textContent = tr(i.name);
      $('#card-figure').textContent = tr(i.figure);
      $('#card-text').innerHTML = tr(i.text) + cite(i.source);
      $('#card-more').innerHTML = i.more ? `<b>${tr(i.more[0])}</b> ${tr(i.more[1])}${cite(i.more[2])}` : '';
      this.object = o; this.from = scrollY;
      this.el.hidden = false; this.lead.hidden = false;
      // À côté de l'objet, du côté où il y a de la place. Sur mobile, le CSS le pose en bas.
      const p = this.locate(), w = this.el.offsetWidth, h = this.el.offsetHeight, gap = 90;
      const left = p.x + gap + w < W - 20 ? p.x + gap : p.x - gap - w > 20 ? p.x - gap - w : W - w - 20;
      this.x = left; this.y = Math.max(H < 500 ? 12 : 64, Math.min(H - h - (H < 500 ? 12 : 20), p.y - h * 0.6));
      this.el.style.setProperty('--x', `${left}px`); this.el.style.setProperty('--y', `${this.y}px`);
      this.w = w; this.h = h;
    },
    close() {
      if (!this.object) return;
      const inside = this.el.contains(document.activeElement);
      this.object = null; this.el.hidden = true; this.lead.hidden = true;
      if (inside && !browse.hidden) browse.focus({ preventScroll: true }); // au clavier, on retrouve sa place
    },
    locate(o = this.object) {
      const p = this.point.copy(o.pos); p.y += o.size * 0.2; p.project(camera);
      return { x: (p.x + 1) * W / 2, y: (1 - p.y) * H / 2, behind: p.z > 1 };
    },
    /** Le trait suit l'objet qui flotte ; l'encart se ferme quand on reprend la route. */
    follow(allowed) {
      if (!this.object) return;
      const p = this.locate();
      if (!allowed || p.behind || Math.abs(scrollY - this.from) > H * 0.35 || p.x < -40 || p.x > W + 40) { this.close(); return; }
      const tx = p.x < this.x ? this.x : this.x + this.w, ty = Math.max(this.y, Math.min(this.y + this.h, p.y));
      const dx = tx - p.x, dy = ty - p.y;
      this.lead.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${Math.atan2(dy, dx)}rad)`;
      this.lead.style.width = `${Math.hypot(dx, dy)}px`;
    },
  };
  /* Au clavier : Tab mène aux objets de la mer, les flèches passent de l'un à l'autre, Entrée ouvre l'encart. */
  const browse = $('#browse');
  let aim = null, lastAim = null;
  /** Les objets qu'on voit vraiment, de gauche à droite. */
  const inSight = () => {
    const seen = [], at = new THREE.Vector2();
    for (const o of field.objects) {
      if (!o.shown || o.scale < 0.1) continue;
      const p = card.locate(o);
      if (p.behind || p.x < W * 0.04 || p.x > W * 0.96 || p.y < 60 || p.y > H * 0.94) continue;
      const far1 = o.pos.distanceTo(camera.position);
      if (far1 > 34) continue;
      ray.setFromCamera(at.set((p.x / W) * 2 - 1, 1 - (p.y / H) * 2), camera);
      if (field.pick(ray.ray, far) === o) seen.push({ o, x: p.x, far: far1 });
    }
    return seen.sort((a, b) => a.far - b.far).slice(0, 14).sort((a, b) => a.x - b.x).map((s) => s.o);
  };
  function point(step) {
    const list = inSight();
    if (!list.length) { aim = null; browse.firstChild.textContent = tr('Objects in the sea'); return; }
    const x = aim ? card.locate(aim).x : W / 2, now = list.indexOf(aim);
    if (!step) aim = now >= 0 ? aim : list.reduce((a, b) => (Math.abs(card.locate(b).x - x) < Math.abs(card.locate(a).x - x) ? b : a));
    else if (now >= 0) aim = list[(now + step + list.length) % list.length];
    else aim = (step > 0 ? list.find((o) => card.locate(o).x > x) : list.findLast((o) => card.locate(o).x < x)) ?? list[step > 0 ? 0 : list.length - 1];
    lastAim = aim;
    const name = tr(info(aim).name);
    browse.firstChild.textContent = tag.textContent = $('#browse-say').textContent = name;
    if (step) hit('tick', { gain: 0.22, echo: 0.05, gap: 0.09 });
  }
  browse.addEventListener('focus', () => { if (lastAim?.shown) aim = lastAim; point(0); });
  browse.addEventListener('blur', () => { aim = null; tag.classList.remove('on'); });
  browse.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault(); card.close(); point(e.key === 'ArrowRight' ? 1 : -1);
  });
  browse.addEventListener('click', () => {
    if (!aim || !aim.shown) point(0);
    if (!aim) return;
    const o = aim;
    card.open(o); touch(o.spec.item);
    $('#card button').focus({ preventScroll: true });
  });

  $('#card button').addEventListener('click', () => card.close());
  addEventListener('keydown', (e) => { if (e.key === 'Escape') card.close(); });

  /* Taille et cadrage */
  const acts = $$('.act');
  let away; // distance entre la caméra et le titre
  let y = scrollY; // position amortie, voir frame()
  let W, H, portrait, tops = [], heights = [];
  const maxRatio = Math.min(devicePixelRatio, small ? 1.6 : 1.75);
  let ratio = maxRatio;
  const into = (i, p) => () => tops[i] + heights[i] * p;
  const reach = (s) => () => Math.min($(s).getBoundingClientRect().top + scrollY, document.documentElement.scrollHeight - innerHeight);
  const gauge = new Gauge($('#gauge'), [
    ['Surface', () => 0], ['Every year', into(1, 0.2)], ['100 objects', into(2, 0.13)], ['The dive', into(3, 0.24)], ['Time', into(4, 0.1)],
    ['Pieces', into(5, 0.06)], ['Inventory', into(6, 0.12)], ['What now?', reach('#moves')], ['Sources', reach('#sources')], ['The bottom', reach('#floor')],
  ]);
  function measure() {
    acts.forEach((a, i) => { tops[i] = a.offsetTop; heights[i] = a.offsetHeight; });
    gauge.measure();
  }
  /* Garder sa place quand l'écran tourne ou change de taille : on retient la scène et l'avancée dans la scène. */
  const parts = [...acts, $('#moves'), $('#sources'), $('#floor')];
  const CHAPTERS = ['1 Surface', '2 Chaque année', '3 100 objets', '4 La plongée', '5 Le temps', '6 Les morceaux', '7 Inventaire']; // noms dans les statistiques
  let place = { part: 0, at: 0 }, settling = 0;
  const topOf = (el) => el.getBoundingClientRect().top + scrollY;
  function remember() {
    const from = parts.map(topOf), i = Math.max(0, from.findLastIndex((top) => scrollY >= top - 1));
    place = { part: i, at: (scrollY - from[i]) / parts[i].offsetHeight };
  }
  function restore() { scrollTo({ top: topOf(parts[place.part]) + place.at * parts[place.part].offsetHeight, behavior: 'instant' }); y = scrollY; }
  let grid0 = { height: 26, shift: 0 }, foot = 0;
  /** Les textes d'abord : on mesure la place qu'ils laissent, et les objets 3D s'y rangent. */
  function layout() {
    const short = H < 500 && !portrait;
    // Les 100 objets : entre le menu et le titre en portrait, à droite du texte sinon.
    const top = portrait ? (W > 760 ? 104 : 60) : short ? 56 : 0, bottom = portrait ? $('#hundred .step').offsetTop - 18 : short ? H - 14 : H;
    const side = portrait ? Math.min(bottom - top, W * 0.8) : Math.min(short ? bottom - top : H - 116, W * 0.452);
    grid0 = { height: 21.2 * H / side, shift: (top + bottom) / H - 1 };
    // Les années : sous le grand chiffre, au-dessus de la note, chaque nom juste sous son objet.
    yearEl.textContent ||= START_YEAR; // vide, il n'aurait pas de hauteur
    const year = yearEl, from = year.offsetTop + year.offsetHeight + 6, to = $('#years-note').offsetTop - 10;
    // Téléphone couché : on laisse la place de l'encoche.
    const side0 = short ? Math.max(0, parseFloat(getComputedStyle($('header')).paddingLeft) - 20) : 0;
    const cols = portrait ? 3 : 6, rows = DECAY.length / cols, cell = (W - 2 * side0) / cols, row = (to - from) / rows;
    decayEls.forEach((li) => { li.style.width = `${cell - 8}px`; });
    const label = Math.max(...decayEls.map((li) => li.offsetHeight)) + 8;
    const size = Math.max(24, Math.min(cell * 0.8, row - label - 6));
    stage.slots = decayEls.map((li, i) => {
      const x = side0 + ((i % cols) + 0.5) * cell, y = from + Math.floor(i / cols) * row + (row - label) / 2;
      li.style.left = `${x}px`; li.style.top = `${y + size / 2 + 8}px`;
      return stage.place({ x, y, size }, W, H);
    });
    // Sous l'eau, en portrait, les objets s'effacent avant d'arriver derrière le texte.
    foot = portrait ? H - Math.min(...$$('#dive .step').map((s) => s.offsetTop)) : 0;
    showroom();
  }
  /** L'inventaire : entre le nom de l'objet et son chiffre, dont la hauteur change avec le texte. */
  function showroom() {
    const name = $('#inv-name'), fact = $('#inv-fact'), short = H < 500 && !portrait;
    const { tall, broad } = stage.shape ?? { tall: 1.1, broad: 1.1 }; // la place que prend vraiment l'objet, penché, quand il tourne
    if (portrait) {
      const a = name.offsetTop + name.offsetHeight + 8, b = fact.offsetTop - 14;
      stage.room = stage.place({ x: W / 2, y: (a + b) / 2, size: Math.max(90, Math.min(W * 0.72, (W * 0.94) / broad, (b - a) / tall)) }, W, H);
    } else if (short) {
      const a = 46, b = $('#inv-list').offsetTop - 4;
      stage.room = stage.place({ x: W * 0.7, y: (a + b) / 2, size: Math.min((b - a) / tall, (W * 0.44) / broad) }, W, H);
    } else stage.room = stage.place({ x: W * 0.59, y: H * 0.53, size: Math.min(H * 0.68, W * 0.42, (H - 100) / tall) }, W, H);
  }
  function resize() {
    // Sur mobile, la barre d'adresse va et vient : on se cale sur la toile, dont la hauteur ne bouge pas.
    const w = innerWidth, h = coarse ? renderer.domElement.clientHeight : innerHeight;
    if (w === W && h === H) { measure(); return; }
    const turned = W !== undefined && (w !== W || !coarse);
    if (turned) settling = performance.now() + 700; // le temps que le téléphone finisse de tourner
    W = w; H = h; portrait = W / H < 1;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    camera.aspect = W / H;
    title.draw(W / H);
    away = 400;
    const viewH = 2 * away * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tw = Math.min(viewH * camera.aspect * 0.94, (viewH * (portrait ? (W / H > 0.6 ? 0.56 : 0.54) : 0.545)) / title.ratio);
    title.mesh.scale.set(tw, tw * title.ratio, 1);
    ocean.uniforms.uRect.value.set(0, 0, tw, tw * title.ratio);
    swell.resize(Math.min(devicePixelRatio, 2)); floor.resize(Math.min(devicePixelRatio, 2));
    card.close();
    stage.fit(camera, portrait);
    measure(); layout();
    if (turned) restore();
  }

  /* Défilement : natif, seulement amorti. Indépendant du nombre d'images par seconde. */
  const timeline = (py) => {
    const i = Math.max(0, tops.findLastIndex((top) => py >= top));
    return i + clamp01((py - tops[i]) / heights[i]);
  };

  /* Couleurs du fond, acte par acte */
  const C = (h) => new THREE.Color(h);
  const SKY = C('#0b46f0'), HAZE = C('#031545'), BLUE = C('#0033bb'), BELOW = C('#001c80'), ABYSS = C('#000a2e'), WHITE = C('#ffffff');
  const under = new THREE.Color();

  /* Textes : chacun a son moment. Il émerge d'une ligne, puis s'en va par le haut. */
  const cues = [
    ['#tonnes .low', 0.97, 1.74],
    ...[2.02, 2.24, 2.48, 2.7, 2.95].flatMap((a, i, all) => (i < 4 ? [[`#hundred .step:nth-child(${i + 1})`, a, all[i + 1]]] : [])),
    ['#dive .step:nth-child(1)', 3.19, 3.4], ['#dive .step:nth-child(2)', 3.4, 3.64], ['#dive .step:nth-child(3)', 3.64, 3.93],
    ['#year', 4.02, 4.88], ['#decay', 4.075, 4.88], ['#years-note', 4.075, 4.88],
    ['#pieces .step:nth-child(1)', 5.02, 5.3], ['#pieces .step:nth-child(2)', 5.3, 5.765],
    ...['#drag', '#inv-name', '#inv-fact', '#inv-list'].map((s) => [s, 5.95, 99]),
  ].map(([s, from, to]) => {
    const el = $(s);
    el.classList.add('cue');
    for (const part of el.matches('.step, .low') ? el.children : [el]) part.classList.add(part.matches('h2, #year') ? 'rise' : 'fade');
    return { el, from, to, now: '' };
  });
  const play = (t) => cues.forEach((c) => {
    const now = t < c.from ? 'before' : t < c.to ? 'on' : 'after';
    if (now !== c.now) c.el.dataset.cue = c.now = now;
  });
  const decayEls = $$('#decay li');
  const status = $('#status');
  const live = $('#live'), yearEl = $('#year'), tag = $('#tag');
  const opened = performance.now(), total = $('#total');
  const kg = (now) => ((now - opened) / 1000) * (TONNES_PER_YEAR * 1000 / 31_556_952); // parti en mer depuis l'ouverture
  const lastYears = Math.max(...DECAY.map((d) => d.years).filter(Number.isFinite));
  let far = 60, canPick = true;
  let act = -1, time = 40, prev = performance.now(), hover = null, mouse = null, text = {};
  const count1 = (el, key, value) => { if (text[key] !== value) { text[key] = value; el.innerHTML = value.replace(/\d/g, '<span class="digit">$&</span>'); } };
  const write = (el, key, value) => { if (text[key] !== value) { text[key] = value; el.textContent = value; } };

  function frame(now) {
    const dt = Math.min((now - prev) / 1000, 0.1); prev = now;
    govern(dt);
    time += dt * (still ? 0.3 : 1);
    const before = y;
    y += (scrollY - y) * (still ? 1 : 1 - Math.exp(-dt * 7));
    if (Math.abs(scrollY - y) < 0.3) y = scrollY;
    if (now > settling && innerWidth === W) remember();

    const next = Math.floor(timeline(scrollY + H * 0.3));
    if (next !== act) { act = next; document.body.dataset.act = act; if (act > 0 && CHAPTERS[act]) count(CHAPTERS[act]); }
    if (y + H > topOf(parts[9]) + H * 0.4) count('9 Le fond'); else if (y > topOf(parts[7]) - H * 0.5) count('8 Et maintenant');

    const end = tops.at(-1) + heights.at(-1);
    document.body.classList.toggle('light', timeline(y) > 5.9 && scrollY < end - 40);
    document.body.classList.toggle('end', scrollY > end + 40); // le menu ne passe pas sur les textes de la fin
    const last = floor.canvas.parentElement.getBoundingClientRect();
    if (last.top < H && last.bottom > 0) { floor.draw(kg(now), dt, still); count1(total, 'total', number(Math.floor(kg(now)))); }
    const at = timeline(y), under0 = y > end - H * 0.45; // le pied de page a recouvert la jauge
    gauge.set(y, at > 5.9 && !under0);
    mix(at, (y - before) / Math.max(dt, 0.001), dt, under0 ? range(y, end, gauge.max) : null);
    if (scrollY > end + 40 && y > end + 40) return; // Le pied de page couvre tout : on ne dessine plus rien.
    const t = timeline(y);

    /* Caméra : hauteur, recul, inclinaison, décentrage de l'objectif */
    // Un seul mouvement d'un bout à l'autre : on avance, on s'élève, puis on ne fait plus que descendre.
    const gridH = grid0.height;
    // D'abord on avance entre les déchets, le titre recule d'autant ; ensuite seulement on s'élève.
    const sail = range(t, 0.03, 0.74);
    const sailZ = START + (END - START) * sail;
    camera.position.set(
      pathX(sailZ, portrait) * (1 - ease(range(t, 0.72, 1))),
      track(t, [[0, 2.3], [0.72, 2.3], [1, 24], [1.7, 40], [2.12, gridH], [2.93, gridH], [3.2, -4], [3.62, -52], [9, -52]]),
      sail < 1 ? sailZ : track(t, [[0.74, END], [1, END + 2], [1.7, END - 8], [2.12, END], [9, END]]),
    );
    if (t < 1) camera.position.y += waveHeight(camera.position.x, camera.position.z, time, 1) * 0.35 * (1 - range(t, 0.72, 1));
    camera.rotation.x = track(t, [[0, 0.125], [0.2, 0.1], [0.72, 0.1], [1, -0.72], [1.7, -1.25], [2.12, -Math.PI / 2], [2.93, -Math.PI / 2], [3.14, 0], [9, 0]]);
    camera.updateProjectionMatrix();
    const shift = track(t, [[1.7, 0], [2.12, 1], [2.93, 1], [3.14, 0]]);
    camera.projectionMatrix.elements[8] = portrait ? 0 : -0.42 * shift;
    camera.projectionMatrix.elements[9] = grid0.shift * shift;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();

    /* Ambiance */
    const bg = scene.background;
    const dive = ease(range(t, 2.95, 3.17)), pile = range(t, 5.72, 5.95);
    under.copy(BELOW).lerp(ABYSS, ease(range(t, 3.2, 3.58)));
    bg.copy(SKY).lerp(BLUE, range(t, 1.5, 1.9));
    if (dive === 1) bg.copy(under);
    if (pile === 1) bg.copy(WHITE);
    // La surface traverse l'écran à la plongée ; à la fin, les fragments blancs s'entassent.
    if (t < 4) level.set(dive, 0, under, time, camera.aspect, ratio); else level.set(pile, 1, WHITE, time, camera.aspect, ratio);
    // La brume de mer est plus sombre que le ciel : l'horizon reste une ligne nette.
    scene.fog.color.copy(HAZE).lerp(bg, range(t, 1.7, 2.1)).lerp(under, dive);
    scene.fog.near = track(t, [[2.9, 70], [3.2, 6], [3.6, 5]]);
    scene.fog.far = track(t, [[2.9, 320], [3.2, 46], [3.6, 30]]);
    const depthDim = track(t, [[3.1, 1], [3.55, 0.42], [3.95, 0.42], [4.05, 1.15], [5.84, 1.15], [5.98, 1]]);
    scene.environmentIntensity = 0.75 * depthDim;
    sun.intensity = 2.8 * depthDim;
    rim.intensity = 3.4 * track(t, [[3.1, 0], [3.4, 1], [5.8, 1], [5.95, 0]]);
    sun.target.position.copy(camera.position); rim.target.position.copy(camera.position);
    sun.position.copy(camera.position).add(t < 3 ? new THREE.Vector3(-6, 12, 7) : new THREE.Vector3(-5, 9, 8));
    rim.position.copy(camera.position).add(new THREE.Vector3(9, 2, -14));

    /* Mer et déchets */
    const amp = 1 - ease(range(t, 1.7, 2.1));
    const u = ocean.uniforms;
    u.uTime.value = time; u.uAmp.value = amp; u.uSky.value.copy(bg);
    const grid = range(t, 1.66, 2.12), front = grid > 0 ? grid ** 1.5 * 88 - 4 : -10;
    u.uFront.value = front; u.uFlatColor.value.copy(bg); u.uHaze.value.copy(scene.fog.color);
    ocean.mesh.visible = grid < 1;
    ocean.mesh.position.set(0, 0, t < 2 ? camera.position.z - 40 : END);
    CONTACT.z.value = camera.position.z - 46;
    // Le titre est dans le ciel, juste derrière le bord de la mer (390 unités) : l'horizon en cache le pied. Il se couche quand la caméra monte.
    const skyline = -title.mesh.scale.y * 0.025 - ease(range(t, 0.71, 0.82)) * (title.mesh.scale.y + 2);
    title.mesh.position.set(camera.position.x, skyline, sailZ - away);
    u.uTextZ.value = sailZ - away;
    u.uRect.value.x = camera.position.x - title.mesh.scale.x / 2; u.uRect.value.y = skyline;
    title.mesh.visible = t < 0.82;
    write(status, 'status', t < 0.04 ? tr('Scroll') : t < 0.74 ? tr(coarse ? 'Tap any object' : 'Click on any object') : '');
    field.group.visible = t < 3.99;
    if (field.group.visible && field.objects.length) {
      far = t < 0.8 ? 60 : 110;
      canPick = t < 1.7 || (t > 3.24 && t < 3.56);
      if (mouse && canPick) {
        ray.setFromCamera(mouse, camera);
        const found = field.pick(ray.ray, far);
        if (found !== hover) {
          hover = found;
          if (found) { tag.textContent = tr(info(found).name); hit('tick', { gain: 0.22, pan: mouse.x * 0.7, echo: 0.05, gap: 0.09 }); }
          document.body.style.cursor = found ? 'pointer' : '';
        }
        if (!aim) tag.classList.toggle('on', !!found && found !== card.object);
      } else if (hover) { hover = null; tag.classList.remove('on'); document.body.style.cursor = ''; }
      const floating = field.update({
        time, amp, camera, hover: card.object ?? aim ?? hover,
        grid, front, step: track(t, [[2.2, 0], [2.32, 1], [2.45, 1], [2.55, 2], [2.66, 2], [2.76, 3]]),
        deep: range(t, 2.95, 3.17), lift: Math.max(0, camera.position.y + 4), top: 2, bottom: -78, fade: ease(range(t, 3.52, 3.66)), tall: portrait, foot: foot * ratio,
      });
      if (floating) { u.uContact.value = field.contact.target.texture; field.contact.render(renderer); }
    }
    card.follow(canPick);
    // L'objet choisi au clavier : son étiquette le suit ; s'il sort de l'image, on passe au plus proche.
    const reachable = canPick && field.group.visible;
    if (browse.hidden === reachable) browse.hidden = !reachable;
    if (aim) {
      const p = aim.shown && reachable ? card.locate(aim) : null;
      if (!p || p.behind || p.x < 0 || p.x > W || p.y < 0 || p.y > H) { if (reachable) point(0); else { aim = null; tag.classList.remove('on'); } } else {
        const flip = p.x > W - 200;
        tag.classList.add('on');
        tag.style.transform = `translate(${p.x + (flip ? -14 : 14)}px, ${p.y - 34}px)${flip ? ' translateX(-100%)' : ''}`;
      }
    }
    stage.update(t, time, dt, camera, ratio, still);

    if (y > end - H - 200) swell.draw(time, (y - before) / Math.max(dt, 0.001), dt);

    /* Textes */
    play(t);
    count1(live, 'live', number(Math.floor(kg(now))));
    if (t > 3.8 && t < 5.1) {
      const past = range(t, 4.08, 4.78) * (lastYears + 60);
      write(yearEl, 'year', String(START_YEAR + Math.round(past)));
      stage.decay.forEach((d, i) => {
        if (d) d.gone.value = Number.isFinite(d.years) ? clamp01((past - d.years) / Math.min(48, d.years * 0.9) + 1) : 0;
        const gone = past >= DECAY[i].years;
        if (gone && !decayEls[i].classList.contains('gone') && t < 4.8) vanish(i);
        decayEls[i].classList.toggle('gone', gone);
      });
      decayEls.at(-1).classList.toggle('last', past >= lastYears);
    }
    renderer.render(scene, camera);
  }

  /* Baisse la résolution si l'appareil peine, la remonte s'il respire. */
  let slow = 0, fast = 0, thin = false;
  function govern(dt) {
    if (dt >= 0.1) return;
    slow = dt > 1 / 45 ? slow + 1 : Math.max(0, slow - 2);
    fast = dt < 1 / 56 ? fast + 1 : 0;
    const next = slow > 40 ? Math.max(0.8, ratio - 0.25) : fast > 600 ? Math.min(maxRatio, ratio + 0.25) : ratio;
    if (slow > 40) {
      slow = 0;
      if (ratio <= 0.8 && !thin) { thin = true; field.horizon.thin(0.45); } // la netteté ne suffit pas : moins d'objets au loin
    }
    if (fast > 600) fast = -3000;
    if (next !== ratio) { ratio = next; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); }
  }

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    (mouse ??= new THREE.Vector2()).set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2);
    const flip = e.clientX > W - 170;
    tag.style.transform = `translate(${e.clientX + (flip ? -14 : 14)}px, ${e.clientY + 16}px)${flip ? ' translateX(-100%)' : ''}`;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse = null; });
  addEventListener('click', (e) => {
    if (e.target.closest('a, button, #card, footer, dialog')) return;
    const at = new THREE.Vector2((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2);
    ray.setFromCamera(at, camera);
    const found = canPick ? field.pick(ray.ray, far) ?? (coarse ? field.pick(ray.ray, far, 0.7) : null) : null;
    if (found && found !== card.object) { card.open(found); touch(found.spec.item, at.x * 0.7); } else { if (card.object) hit('button', { gain: 0.35, rate: 0.8 }); card.close(); }
  });
  const goInventory = () => scrollTo({ top: tops[6] + heights[6] * 0.12, behavior: 'instant' });
  $('a[href="#inventory"]').addEventListener('click', (e) => { e.preventDefault(); goInventory(); });

  $('header a[href="#moves"]').addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: $('#moves').getBoundingClientRect().top + scrollY - 24, behavior: 'instant' }); });
  const panel = $('#panel');
  gauge.list(panel.querySelector('ol'), () => panel.close());
  $('#menu').addEventListener('click', () => panel.showModal());
  $('#panel-close').addEventListener('click', () => panel.close());

  /* Inventaire */
  const buttons = $$('#inv-list button');
  let chosen = 0;
  function describe() {
    const i = ITEMS[chosen];
    $('#inv-name').textContent = tr(i.name);
    $('#inv-figure').textContent = tr(i.figure);
    $('#inv-text').innerHTML = `${tr(i.text)}<span class="ref">${refs([i.source])}</span>`;
    if (H) showroom();
  }
  function select(n) {
    n = chosen = (n + ITEMS.length) % ITEMS.length;
    describe();
    buttons.forEach((b, k) => b.setAttribute('aria-current', k === n));
    if (act === 6 && $('#inv-list').scrollWidth > W) buttons[n].scrollIntoView({ inline: 'center', block: 'nearest' });
    return stage.show(n).then(() => { if (H) showroom(); });
  }
  $('#inv-list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { select(+b.dataset.n); touch(ITEMS[chosen].id, 0, true); } });
  addEventListener('keydown', (e) => {
    if (act !== 6 || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault(); select(stage.item + (e.key === 'ArrowRight' ? 1 : -1)); touch(ITEMS[chosen].id, 0, true);
  });
  const drag = $('#drag');
  drag.addEventListener('pointerdown', (e) => { stage.held = { x: e.clientX, y: e.clientY }; drag.setPointerCapture(e.pointerId); });
  drag.addEventListener('pointermove', (e) => {
    if (!stage.held) return;
    const dx = e.clientX - stage.held.x;
    stage.spin += dx * 0.009; stage.spinV = dx * 0.25;
    stage.pitch = Math.max(-0.9, Math.min(0.9, stage.pitch + (e.clientY - stage.held.y) * 0.006));
    stage.held = { x: e.clientX, y: e.clientY };
  });
  for (const ev of ['pointerup', 'pointercancel']) drag.addEventListener(ev, () => { stage.held = null; });

  /* Son */
  const sound = $('#sound');
  const setSound = (on) => {
    const show = (state) => { sound.setAttribute('aria-pressed', state); sound.textContent = tr(state ? 'Sound on' : 'Sound off'); };
    show(on);
    toggleSound(on).catch(() => show(false));
  };
  sound.addEventListener('click', () => setSound(sound.getAttribute('aria-pressed') !== 'true'));

  addEventListener('click', (e) => { if (e.target.closest('a, button, summary') && !e.target.closest('#inv-list, #sound, .pick, .send, .fold, #browse')) hit('button', { gain: 0.4 }); });

  /* Partir : partager, ou remonter */
  const share = $('#share');
  let copied = 0;
  share.addEventListener('click', async () => {
    const text = tr('{kg} kg of plastic ended up in the ocean while I was on this site.').replace('{kg}', number(Math.floor(kg(performance.now()))));
    const url = $('meta[property="og:url"]').content.replace(/fr\/$/, '') + (lang === 'fr' ? 'fr/' : ''); // la page /fr/ donne un aperçu en français
    count('partage');
    if (coarse && navigator.share) { navigator.share({ title: document.title, text, url }).catch(() => {}); return; }
    if (!await copy(`${text} ${url}`)) return;
    const send = $('.send'), was = send.textContent;
    share.textContent = send.textContent = tr('Text copied');
    setTimeout(() => { send.textContent = was; }, 2600);
    clearTimeout(copied); copied = setTimeout(() => { share.textContent = tr('Share this'); }, 2600);
  });
  $('#leave a').addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: 'instant' }); });

  onLang(() => {
    card.close(); describe(); share.textContent = tr('Share this');
    sound.textContent = tr(sound.getAttribute('aria-pressed') === 'true' ? 'Sound on' : 'Sound off');
  });

  /* La 3D peut s'arrêter : un téléphone qui manque de mémoire la coupe, souvent au retour d'une autre application. */
  const lost = $('#lost');
  let wait = 0;
  const notice = () => { clearTimeout(wait); wait = setTimeout(() => { if (renderer.getContext().isContextLost()) { lost.hidden = false; $('#lost button').focus({ preventScroll: true }); } }, 1200); };
  renderer.domElement.addEventListener('webglcontextlost', notice);
  renderer.domElement.addEventListener('webglcontextrestored', () => { clearTimeout(wait); scene.environment = skyLight(renderer); lost.hidden = true; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) notice(); });
  $('#lost button').addEventListener('click', () => { loader.resume(scrollY); location.reload(); });

  /* Démarrage */
  Promise.all([
    document.fonts.load("900 200px 'Mona Sans Variable'", 'YOU LEFT THIS HERE').catch(() => {}),
    field.load((p) => loader.progress(0.05 + p * 0.85)),
  ]).then(async () => {
    resize();
    addEventListener('resize', resize);
    onLang(layout);
    new ResizeObserver(() => { measure(); if (performance.now() < settling) restore(); }).observe(document.body);
    await renderer.compileAsync(scene, camera);
    frame(performance.now());
    // Rien ne tourne derrière la page de chargement : sa fin reste fluide, même sur une machine lente.
    // Les modèles détaillés arrivent pendant qu'on choisit d'entrer avec ou sans le son.
    const late = Promise.all([stage.loadLate(), select(0)]);
    late.catch(() => {});
    await loader.done((on) => { count(on ? 'avec-son' : 'sans-son'); if (on) setSound(true); });
    renderer.setAnimationLoop(() => frame(performance.now()));
    await late;
    await renderer.compileAsync(scene, camera);
  }).catch((err) => {
    console.error(err);
    if (!root.classList.contains('ready')) loader.fail('The 3D models didn’t load. Reload the page to try again.');
  });
}
