import './style.css';
import { loader } from './loader.js';

// La page de chargement s'affiche tout de suite ; la 3D, plus lourde, arrive derrière.
import('./main.js').catch((err) => {
  console.error(err);
  loader.fail('The page did not load. Reload it to try again.');
});
