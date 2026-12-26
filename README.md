# You left this here, V2

## Lancer
Double-clic sur `Lancer le site.command` (Node.js requis), ou :

    npm install
    npm run dev

`npm run build` crée `dist/`, le dossier à mettre en ligne (Netlify, Vercel, OVH…).

## Où modifier quoi
| Quoi | Fichier |
|---|---|
| Chiffres, sources, objets, quantités, textes des encarts | `src/data.js` |
| Textes des chapitres (anglais) | `index.html` |
| Version française | `src/fr.js` : un texte changé en anglais doit l'être ici aussi |
| Gestes de « Et maintenant ? », dans les deux langues | `src/actions.js` |
| Repère de chapitres, à droite | `src/gauge.js` |
| Dernière image, le tas au fond | `src/floor.js`, vignettes dans `public/debris.webp` |
| Sons : volumes au fil de la page, déclenchements | `src/sound.js` |
| Fabrication des sons (sauf les vagues) | `scripts/make-sounds.py` |
| Couleurs, typographie, mise en page | `src/style.css` |
| Mouvements de caméra, enchaînement des chapitres | `src/main.js` (`track(t, [[moment, valeur], …])`) |
| Vagues, écume, pétrole, reflets et couleur de l'eau | `src/ocean.js` |
| Passage sous l'eau, montée du blanc | `src/level.js` |
| Page de chargement et boutons d'entrée | `src/loader.js`, `src/boot.js` |
| Vaguelettes et petits déchets de la fin | `src/swell.js` |
| Moment où chaque texte apparaît et disparaît | `cues` dans `src/main.js` |
| Lumière du ciel, usure et brillance des objets | `src/light.js` |
| Traversée (trajet, distance), placement des objets, grille des 100, chute | `src/field.js` |
| Sac, frise des années, particules, inventaire | `src/stage.js` |

`t` est la position dans l'histoire : 0 titre, 1 tonnes, 2 grille, 3 plongée, 4 années, 5 particules, 6 inventaire.
La longueur de chaque chapitre est `--h` dans `index.html`, en pourcentage de la hauteur d'écran.

## Ajouter un objet 3D
Déposer le `.glb` avec les autres, puis :

    node scripts/optimize-models.mjs <dossier des .glb d'origine>

et ajouter une ligne dans `src/data.js`.

## Fréquentation

`src/stats.js` est prêt pour GoatCounter (gratuit, sans cookies). Il suffit de créer un compte et de mettre son code dans `CODE`. Tant que c'est vide, rien n'est envoyé.

## Changer d'adresse

L'adresse du site est écrite à un seul endroit : `og:url` (et `og:image`) dans `index.html`. La page française `/fr/`, le plan du site (`sitemap.xml`) et les liens entre les deux langues sont fabriqués à partir de là. Si `src/stats.js` est utilisé, y remplacer aussi `.github.io` par le nouveau domaine.

## Modèles allégés pour téléphone

`node scripts/lighten-models.mjs` tire les versions `mid` des versions `hi`.

## Retouches des modèles

`scripts/make-duck.py` fabrique le canard. `scripts/fix-models.mjs` a effacé les marques de la tong et de la bouteille en verre, arrondi le pneu et la canette, et allégé les objets de l'horizon. À lancer une seule fois, sur des modèles fraîchement optimisés.
