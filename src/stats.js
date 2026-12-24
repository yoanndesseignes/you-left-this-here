/**
 * Fréquentation, sans cookies ni données personnelles (GoatCounter).
 * Pour l'activer : créer un compte gratuit sur goatcounter.com et mettre son code ci-dessous.
 * Tant que CODE est vide, rien n'est chargé et rien n'est envoyé.
 */
const CODE = '';
const seen = new Set();
const active = CODE && location.hostname.endsWith('.github.io');
if (active) {
  window.goatcounter = { no_onload: false };
  const s = document.createElement('script');
  s.async = true; s.dataset.goatcounter = `https://${CODE}.goatcounter.com/count`; s.src = 'https://gc.zgo.at/count.js';
  document.head.append(s);
}
/** Compte une étape (un chapitre atteint, un partage…), une seule fois par visite. */
export function track(name) {
  if (!active || seen.has(name)) return;
  seen.add(name);
  window.goatcounter?.count?.({ path: name, title: name, event: true });
}
