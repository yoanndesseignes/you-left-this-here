import { t } from './i18n.js';
import { Swell } from './swell.js';

/**
 * Page de chargement : la mer monte avec le pourcentage et s'arrête à la hauteur
 * de l'horizon de la première scène. On choisit d'entrer avec ou sans le son,
 * puis la scène prend sa place sans coupure.
 */
const HORIZON = 0.336; // hauteur de l'horizon au début, en part de l'écran depuis le bas
const root = document.documentElement;
const el = document.querySelector('#loader');
const tide = el.querySelector('#tide'), count = el.querySelector('#count'), digits = count.querySelector('b');
const enter = el.querySelector('#enter'), page = document.querySelectorAll('header, main, footer');
// Sous « with sound », la ligne est une corde qui vibre, plus fort au survol. Sous « without sound », elle est plate.
const lines = [...enter.querySelectorAll('button')].map((button) => {
  button.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><path/></svg>');
  return { button, path: button.querySelector('path'), loud: button.dataset.sound === 'on', force: 0 };
});
function drawLines(dt) {
  for (const line of lines) {
    const w = line.button.offsetWidth, goal = !line.loud ? 0 : line.button.matches(':hover, :focus-visible') ? 1 : 0.22;
    line.force += (goal - line.force) * (1 - Math.exp(-dt * 5));
    let d = '';
    for (let x = 0; x <= w; x += 2) {
      const ends = Math.sin((x / w) * Math.PI) ** 1.5; // les extrémités restent fixes
      const wave = Math.sin(x * 0.16 - time * 5) * 0.6 + Math.sin(x * 0.29 + time * 7.3) * 0.4;
      d += `${x ? 'L' : 'M'}${x} ${(8 + wave * ends * line.force * 6).toFixed(2)}`;
    }
    line.path.setAttribute('d', d);
  }
}
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const swell = new Swell(el.querySelector('canvas'), ['#0a3192', '#062065', '#031545']);

let target = 0, shown = 0, sink = 0, time = 12, prev = performance.now(), finish = null, full = null, entered = false, running = true;
for (const part of page) part.inert = true; // rien d'atteignable au clavier derrière le chargement

const fit = () => swell.resize(Math.min(devicePixelRatio, 2));
addEventListener('resize', fit);
fit();

function tick(now) {
  if (!running) return;
  const dt = Math.min((now - prev) / 1000, 0.05); prev = now;
  time += dt * (still ? 0.3 : 1);
  shown += (target - shown) * (1 - Math.exp(-dt * 6));
  if (target === 1 && shown > 0.992) shown = 1;
  if (shown === 1 && full) { full(); full = null; }
  if (entered) sink = Math.min(1, sink + dt / 0.55);
  if (sink === 1 && finish) { finish(); finish = null; }

  const H = innerHeight, surface = H * (0.1 + (HORIZON - 0.1) * shown) + 62 * (1 - shown);
  tide.style.transform = `translateY(${-surface + 49}px)`;
  const size = count.offsetHeight, bob = Math.sin(time * 1.1) * 5, tilt = Math.sin(time * 0.8) * 1.4;
  // Le chiffre flotte, un quart sous l'eau, puis coule quand on entre.
  count.style.transform = `translate(-50%, ${H - surface - size * 0.74 + bob + sink * sink * size * 1.1}px) rotate(${tilt * (1 - sink)}deg)`;
  digits.textContent = Math.round(shown * 100);
  count.setAttribute('aria-valuenow', Math.round(shown * 100));
  swell.draw(time, (target - shown) * 1200, dt);
  if (shown === 1) drawLines(dt);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

const back = { get() { try { const v = JSON.parse(sessionStorage.getItem('reprise')); sessionStorage.removeItem('reprise'); return v; } catch { return null; } } };

export const loader = {
  /** À appeler avant un rechargement forcé : on reviendra au même endroit, sans repasser par les boutons. */
  resume(y) { try { sessionStorage.setItem('reprise', JSON.stringify({ y })); } catch { /* navigation privée */ } },

  /** p : de 0 à 1, suit le chargement réel. */
  progress(p) { target = Math.max(target, Math.min(1, p)); },

  /**
   * Attend que la mer soit montée, propose d'entrer avec ou sans le son, puis laisse voir la scène.
   * onChoice est appelé pendant le clic : c'est la condition des navigateurs pour jouer du son.
   */
  async done(onChoice) {
    target = 1;
    await new Promise((resolve) => { full = resolve; });
    const last = back.get();
    if (last) {
      this.reveal(); scrollTo({ top: last.y, behavior: 'instant' });
      setTimeout(() => this.remove(), 800);
      return;
    }
    el.classList.add('choose');
    enter.focus({ preventScroll: true });
    await new Promise((resolve) => {
      enter.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button || entered) return;
        entered = true;
        el.classList.remove('choose');
        onChoice(button.dataset.sound === 'on');
        finish = resolve;
      });
    });
    this.reveal();
    setTimeout(() => this.remove(), 800);
  },

  reveal() { for (const part of page) part.inert = false; root.classList.add('ready'); },

  remove() { running = false; removeEventListener('resize', fit); el.remove(); this.reveal(); },

  fail(message) {
    count.hidden = true;
    el.querySelector('#loader-text').textContent = t(message);
    root.classList.add('failed');
  },
};
