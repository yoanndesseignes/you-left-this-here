// Tout le contenu chiffré du site est ici. Chaque chiffre pointe vers sa source.

export const TONNES_PER_YEAR = 1_700_000;
export const START_YEAR = new Date().getFullYear();

/** Une source : [auteur, titre, lien, thème]. Les numéros suivent l'ordre d'apparition sur le site. */
export const SOURCES = {
  geyer: ['Geyer, Jambeck & Law', 'Science Advances, 2017', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5517107/', 'amount'],
  owidInput: ['Our World in Data', 'How much plastic waste ends up in the ocean?', 'https://ourworldindata.org/how-much-plastic-waste-ends-up-in-the-ocean', 'amount'],
  owid: ['Our World in Data', 'Where does our plastic accumulate in the ocean?', 'https://ourworldindata.org/where-does-plastic-accumulate', 'amount'],
  eriksen: ['Eriksen et al.', 'PLOS ONE, 2023', 'https://pubmed.ncbi.nlm.nih.gov/36888681/', 'amount'],
  noaaDecay: ['NOAA and Woods Hole Sea Grant', 'Estimates, via World Economic Forum', 'https://www.weforum.org/stories/nature-and-biodiversity/chart-of-the-day-this-is-how-long-everyday-plastic-items-last-in-the-ocean/', 'time'],
  nrw: ['Natural Resources Wales', 'Litter timeline', 'https://www.naturalresourceswales.gov.uk/media/687268/eng-waste-timeline-table.pdf', 'time'],
  noaaGlass: ['NOAA Ocean Service', 'How long does it take for debris to degrade?', 'https://oceanservice.noaa.gov/facts/degrade.html', 'time'],
  noaaMystery: ['NOAA Marine Debris Program', 'The mystery of how long until it’s gone', 'https://blog.marinedebris.noaa.gov/node/372', 'time'],
  undp: ['UNDP', 'World Environment Day, 2018', 'https://www.undp.org/arab-states/speeches/world-environment-day-5-june-2018', 'items'],
  undpTrench: ['UNDP', 'World Environment Day statement, 2018', 'https://www.undp.org/node/61351', 'amount'],
  icc25: ['Ocean Conservancy', 'Cleanup report 2025, via Resource Recycling', 'https://resource-recycling.com/?p=61401', 'items'],
  iccTotals: ['Ocean Conservancy', 'Cleanup totals 1986–2021', 'https://oceanconservancy.org/news/plastic-free-july-plastic-free-beaches/', 'items'],
  iccPounds: ['Ocean Conservancy', 'International Coastal Cleanup', 'https://oceanconservancy.org/about/partnership/international-coastal-cleanup', 'action'],
  lebreton: ['Lebreton et al.', 'Scientific Reports, 2018', 'https://www.nature.com/articles/s41598-018-22939-w', 'items'],
  lavers: ['Lavers et al.', 'Scientific Reports, 2019', 'https://www.sciencedaily.com/releases/2019/05/190516090838.htm', 'items'],
  fws: ['US Fish & Wildlife Service', 'Oceans of Trash', 'https://www.fws.gov/story/oceans-trash', 'items'],
  florida: ['Florida DEP', 'Osborne Reef project', 'https://floridadep.gov/waste/permitting-compliance-assistance/content/osborne-reef-waste-tire-removal-project', 'items'],
  scripps: ['UC San Diego', 'Scripps Institution of Oceanography, 2021', 'https://www.universityofcalifornia.edu/news/seafloor-survey-finds-thousands-barrels-ddt-dumpsite-los-angeles-coast', 'items'],
  wsc: ['World Shipping Council', 'Containers Lost at Sea, 2026 update', 'https://www.worldshipping.org/news/world-shipping-council-releases-containers-lost-at-sea-report-2026-update', 'items'],
  ducks: ['Guinness World Records', 'Most bath toys lost at sea', 'https://www.guinnessworldrecords.com/world-records/498037-most-bath-toys-lost-at-sea', 'items'],
  tyreWear: ['IUCN', 'Primary Microplastics in the Oceans, via Statista', 'https://statista.com/chart/amp/17957/where-the-oceans-microplastics-come-from', 'items'],
  sanDiego: ['NOAA Marine Debris Program', 'San Diego Bay debris removal', 'https://marinedebris-cms.orr.noaa.gov/removal-projects/san-diego-bay-debris-removal-project', 'items'],
  fountains: ['Ministère de la Transition écologique', 'Fontaines à eau : quelles obligations ?', 'https://www.ecologie.gouv.fr/actualites/fontaines-eau-quelles-obligations-etablissements-recevant-du-public', 'action'],
  agec: ['Ministère de la Transition écologique', 'Loi anti-gaspillage', 'https://www.ecologie.gouv.fr/politiques-publiques/loi-anti-gaspillage-economie-circulaire', 'action'],
  ademe: ['ADEME', 'Stop aux mégots jetés dans l’espace public', 'https://agirpourlatransition.ademe.fr/particuliers/maison/dechets/stop-megots-jetes-lespace-public', 'action'],
  leeds: ['University of Leeds', 'Quicker and cooler is best for clothes, 2020', 'https://www.leeds.ac.uk/news/article/4524/quicker_and_cooler_is_best_for_clothes', 'action'],
  pml: ['Plymouth Marine Laboratory', 'Tyre wear and microplastics, via World Economic Forum', 'https://www.weforum.org/stories/nature-and-biodiversity/tyre-wear-microplastics-pollution/', 'action'],
  treaty: ['UN Environment Programme', 'Negotiating committee on plastic pollution', 'https://www.unep.org/inc-plastic-pollution', 'action'],
};

/** Les thèmes de la liste de sources, dans l'ordre du récit. */
export const THEMES = {
  amount: 'How much there is',
  time: 'How long it lasts',
  items: 'What’s in the sea',
  action: 'What’s being done',
};

/**
 * Le champ de déchets. size : plus grande dimension, en unités de scène.
 * dip : part de l'objet sous l'eau. stand : rotation qui le met debout, de face.
 * late : posé après les autres, dans les places qui restent.
 * plastic : peut entrer dans la grille des 100 (l'étude ne porte que sur le plastique).
 */
export const FIELD = [
  { model: 'plastic_bottle_1', size: 1.5, count: 138, dip: 0.3, stand: [-1.57, 0, 0], plastic: true, item: 'bottle' },
  { model: 'medium_plastic_bottle_1', size: 1.45, count: 93, dip: 0.3, lie: true, plastic: true, item: 'bottle' },
  { model: 'big_plastic_bottle_1', size: 1.6, count: 87, dip: 0.35, stand: [0, 0.5, 0], plastic: true, item: 'jerrycan' },
  { model: 'jar', size: 2.1, count: 66, dip: 0.4, plastic: true, item: 'drum' },
  { model: 'ball', size: 1.05, count: 69, dip: 0.25, plastic: true, item: 'ball' },
  { model: 'flip_flop', size: 1.25, count: 99, dip: 0.2, lie: true, stand: [0, 0.9, 0], plastic: true, item: 'flipflop' },
  { model: 'lighter_1', size: 1.0, count: 99, dip: 0.2, lie: true, stand: [0, 0.3, 0], plastic: true, item: 'lighter' },
  { model: 'plastic_cup', size: 1.05, count: 111, dip: 0.3, lie: true, plastic: true, item: 'cup' },
  { model: 'trash_bag', size: 1.8, count: 78, dip: 0.3, plastic: true, item: 'bag' },
  { model: 'net', size: 3.4, count: 10, dip: 0.12, item: 'net' },
  { model: 'can_2', size: 0.95, count: 105, dip: 0.3, lie: true, item: 'can' },
  { model: 'glass_bottle', size: 1.4, count: 69, dip: 0.4, lie: true, item: 'glass' },
  { model: 'tire', size: 1.9, count: 69, dip: 0.35, tip: true, item: 'tyre' },
  { model: 'battery', size: 1.1, count: 36, dip: 0.45, item: 'battery' },
  { model: 'baril_1', size: 2.3, count: 45, dip: 0.42, item: 'drum' },
  { model: 'baril_2', size: 2.3, count: 39, dip: 0.42, item: 'drum' },
  { model: 'baril_3', size: 2.3, count: 51, dip: 0.4, item: 'drum' },
  { model: 'baril_4', size: 2.3, count: 36, dip: 0.42, item: 'drum' },
  { model: 'baril_5', size: 2.3, count: 42, dip: 0.42, item: 'drum' },
  { model: 'container', size: 11, count: 8, dip: 0.5, item: 'container' },
  { model: 'duck', size: 1.05, count: 46, dip: 0.22, stand: [0, -0.6, 0], plastic: true, item: 'toy', late: true },
];

/** Combien de temps ça dure. years: Infinity = ne se dégrade pas. */
export const DECAY = [
  { model: 'trash_bag', name: 'Plastic bag', years: 20 },
  { model: 'plastic_cup', name: 'Foam cup', years: 50 },
  { model: 'can_2', name: 'Drink can', years: 200 },
  { model: 'plastic_bottle_1', name: 'Plastic bottle', years: 450, stand: [-1.57, 0, 0] },
  { model: 'net', name: 'Fishing line', years: 600, tilt: 0.9 },
  { model: 'glass_bottle', name: 'Glass bottle', years: Infinity },
];

export const ITEMS = [
  { id: 'bottle', model: 'plastic_bottle_1', name: 'Bottle', figure: '26.97 million', stand: [-1.57, 0, 0], tilt: 0.35,
    text: 'plastic bottles picked up on beaches by volunteers since 1986. It was the item they found most in 2025.', source: 'icc25',
    more: ['450 years', 'for a plastic bottle to break down at sea.', 'noaaDecay'] },
  { id: 'bag', model: 'trash_bag', name: 'Bag', figure: 'Up to 5 trillion',
    text: 'plastic bags are used around the world every year.', source: 'undp',
    more: ['20 years', 'for a plastic bag to break down at sea.', 'noaaDecay'] },
  { id: 'net', model: 'net', name: 'Net', figure: 'At least 46%', tilt: 0.7,
    text: 'of the weight of the Great Pacific Garbage Patch is fishing nets.', source: 'lebreton',
    more: ['600 years', 'for fishing line, made of a similar plastic, to break down at sea.', 'noaaDecay'] },
  { id: 'flipflop', model: 'flip_flop', name: 'Flip-flop', figure: '977,000', yaw: 0.9, tilt: 0.25,
    text: 'shoes washed up on the Cocos (Keeling) Islands, a remote group in the Indian Ocean.', source: 'lavers',
    more: ['414 million', 'pieces of rubbish in all on those same beaches.', 'lavers'] },
  { id: 'lighter', model: 'lighter_1', name: 'Lighter', figure: '540', tilt: 0.25,
    text: 'lighters picked up in a single cleanup on Midway Atoll, in the middle of the Pacific.', source: 'fws',
    more: ['Nearly 3 million', 'seabirds nest there.', 'fws'] },
  { id: 'cup', model: 'plastic_cup', name: 'Cup', figure: '7.28 million', tilt: 0.2,
    text: 'plastic cups and plates picked up along the shore by volunteers between 1986 and 2021.', source: 'iccTotals',
    more: ['50 years', 'for a foam cup to break down at sea.', 'noaaDecay'] },
  { id: 'can', model: 'can_2', name: 'Can', figure: '200 years', tilt: 0.2,
    text: 'for an aluminium can to break down at sea.', source: 'nrw' },
  { id: 'glass', model: 'glass_bottle', name: 'Glass', figure: 'Never', tilt: 0.25,
    text: 'Glass doesn’t break down. A bottle that sinks today will stay on the seabed.', source: 'noaaGlass' },
  { id: 'tyre', model: 'tire', name: 'Tyre', figure: 'Up to 2 million', yaw: 0.6,
    text: 'tyres were dropped off Florida in the 1970s to build an artificial reef. Storms scattered them, and divers are still bringing them up.', source: 'florida',
    more: ['28%', 'of the microplastics released straight into the ocean come from tyre wear.', 'tyreWear'] },
  { id: 'drum', model: 'baril_1', name: 'Drum', figure: '27,000', tilt: 0.3,
    text: 'barrel-shaped objects spotted by sonar on the seabed between Los Angeles and Catalina Island.', source: 'scripps' },
  { id: 'container', model: 'container', name: 'Container', figure: '1,478', yaw: 0.9, tilt: 0.25,
    text: 'containers lost at sea in 2025.', source: 'wsc',
    more: ['576', 'the year before.', 'wsc'] },
  { id: 'toy', model: 'duck', name: 'Rubber duck', figure: '28,800', yaw: -0.55, tilt: 0.08,
    text: 'bath toys, ducks among them, fell off a single cargo ship in January 1992. They still wash up today, and they helped oceanographers follow the currents.', source: 'ducks' },
];

/** Objets de la mer qui n'ont pas de page dans l'inventaire, seulement un encart. */
export const EXTRA = [
  { id: 'jerrycan', name: 'Jerrycan', figure: '36%',
    text: 'of all plastic, textiles aside, is polyethylene. It’s the most common plastic in the world, and most jerrycans are made of it.', source: 'geyer' },
  { id: 'ball', name: 'Football', figure: '12%',
    text: 'of all plastic, textiles aside, is PVC. It’s often what the outside of a cheap football is made of.', source: 'geyer' },
  { id: 'battery', name: 'Car battery', figure: '50 tons',
    text: 'of rubbish, car batteries included, pulled out of San Diego Bay since 2008, along with 75 sunken boats.', source: 'sanDiego' },
];
