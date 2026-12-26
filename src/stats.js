/**
 * Fréquentation, sans cookies ni données personnelles (GoatCounter).
 * Les chiffres se lisent sur https://yoanndsgns.goatcounter.com. CODE vide : rien n'est chargé ni envoyé.
 */
const CODE = 'yoanndsgns';
const seen = new Set(), waiting = []; // ce qui arrive avant que le compteur soit chargé
const active = CODE && location.hostname.endsWith('.github.io');
if (active) {
  window.goatcounter = { no_onload: false };
  const s = document.createElement('script');
  s.async = true; s.dataset.goatcounter = `https://${CODE}.goatcounter.com/count`; s.src = 'https://gc.zgo.at/count.js';
  s.onload = () => waiting.splice(0).forEach(send);
  document.head.append(s);
}
function send(name) { window.goatcounter.count({ path: name, title: name, event: true }); }
/** Compte une étape (un chapitre atteint, un partage…), une seule fois par visite. */
export function track(name) {
  if (!active || seen.has(name)) return;
  seen.add(name);
  if (window.goatcounter.count) send(name); else waiting.push(name);
}
