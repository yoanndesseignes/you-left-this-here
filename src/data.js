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
  iccPounds: ['Ocean Conservancy', 'Cleanup totals, via Forbes España', 'https://forbes.es/?p=1007067', 'action'],
  lebreton: ['Lebreton et al.', 'Scientific Reports, 2018', 'https://www.nature.com/articles/s41598-018-22939-w', 'items'],
  lavers: ['Lavers et al.', 'Scientific Reports, 2019', 'https://www.sciencedaily.com/releases/2019/05/190516090838.htm', 'items'],
  fws: ['US Fish & Wildlife Service', 'Oceans of Trash', 'https://www.fws.gov/story/oceans-trash', 'items'],
  florida: ['Florida DEP', 'Osborne Reef project', 'https://floridadep.gov/waste/permitting-compliance-assistance/content/osborne-reef-waste-tire-removal-project', 'items'],
  scripps: ['UC San Diego', 'Scripps Institution of Oceanography, 2021', 'https://www.universityofcalifornia.edu/news/seafloor-survey-finds-thousands-barrels-ddt-dumpsite-los-angeles-coast', 'items'],
  wsc: ['World Shipping Council', 'Containers Lost at Sea, 2026 update', 'https://www.worldshipping.org/news/world-shipping-council-releases-containers-lost-at-sea-report-2026-update', 'items'],
  ducks: ['Guinness World Records', 'Most bath toys lost at sea', 'https://www.guinnessworldrecords.com/world-records/498037-most-bath-toys-lost-at-sea', 'items'],
  tyreWear: ['IUCN', 'Primary Microplastics in the Oceans, via Statista', 'https://statista.com/chart/amp/17957/where-the-oceans-microplastics-come-from', 'items'],
  sanDiego: ['NOAA Marine Debris Program', 'San Diego Bay debris removal', 'https://marinedebris-cms.orr.noaa.gov/removal-projects/san-diego-bay-debris-removal-project', 'items'],
  treaty: ['No Plastic Today', 'UN treaty tracker, September 2026', 'https://noplastictoday.com/policy/un-global-plastics-treaty-inc-process/', 'action'],
};

/** Les thèmes de la liste de sources, dans l'ordre du récit. */
export const THEMES = {
  amount: 'How much there is',
  time: 'How long it lasts',
  items: 'What’s out there',
  action: 'What’s being done',
};

/**
 * Le champ de déchets. size : plus grande dimension, en unités de scène.
 * dip : part de l'objet sous l'eau. stand : rotation qui le met debout, de face.
 * plastic : peut entrer dans la grille des 100 (l'étude ne porte que sur le plastique).
 */
export const FIELD = [
  { model: 'plastic_bottle_1', size: 1.5, count: 138, dip: 0.3, stand: [-1.57, 0, 0], plastic: true, item: 'bottle' },
  { model: 'medium_plastic_bottle_1', size: 1.45, count: 93, dip: 0.3, lie: true, plastic: true, item: 'bottle' },
  { model: 'big_plastic_bottle_1', size: 1.6, count: 87, dip: 0.35, stand: [0, 0.5, 0], plastic: true, item: 'jerrycan' },
  { model: 'jar', size: 2.1, count: 66, dip: 0.4, plastic: true, item: 'drum' },
  { model: 'ball', size: 1.05, count: 69, dip: 0.25, plastic: true, item: 'toy' },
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
    text: 'That’s how many volunteers have picked up on beaches since 1986. In the 2025 count, bottles even beat cigarette butts to first place.', source: 'icc25',
    more: ['450 years', 'How long a plastic bottle is thought to last at sea.', 'noaaDecay'] },
  { id: 'bag', model: 'trash_bag', name: 'Bag', figure: '5 trillion',
    text: 'We may use this many plastic bags a year. It’s the UN’s highest estimate.', source: 'undp',
    more: ['20 years', 'How long a plastic bag is thought to last at sea.', 'noaaDecay'] },
  { id: 'net', model: 'net', name: 'Net', figure: '46%', tilt: 0.7,
    text: 'At least this much of the Great Pacific Garbage Patch, by weight, is old fishing net.', source: 'lebreton',
    more: ['600 years', 'How long fishing line is thought to last. Nets are made of similar plastics.', 'noaaDecay'] },
  { id: 'flipflop', model: 'flip_flop', name: 'Flip-flop', figure: '977,000', yaw: 0.9, tilt: 0.25,
    text: 'That’s roughly how many shoes are lying on the beaches of the Cocos (Keeling) Islands, way out in the Indian Ocean.', source: 'lavers',
    more: ['414 million', 'Pieces of rubbish on the same islands, more or less.', 'lavers'] },
  { id: 'lighter', model: 'lighter_1', name: 'Lighter', figure: '540', tilt: 0.25,
    text: 'Volunteers picked up this many lighters on Midway Atoll in one cleanup, in 2016.', source: 'fws',
    more: ['3 million', 'Or close to it: that’s how many seabirds nest there.', 'fws'] },
  { id: 'cup', model: 'plastic_cup', name: 'Cup', figure: '7.28 million', tilt: 0.2,
    text: 'Plastic cups and plates that volunteers picked up along the shore between 1986 and 2021.', source: 'iccTotals',
    more: ['50 years', 'How long a foam cup is thought to last at sea.', 'noaaDecay'] },
  { id: 'can', model: 'can_2', name: 'Can', figure: '200 years', tilt: 0.2,
    text: 'How long an aluminium can is thought to last at sea.', source: 'nrw' },
  { id: 'glass', model: 'glass_bottle', name: 'Glass', figure: 'Never', tilt: 0.25,
    text: 'Glass doesn’t break down at all, according to NOAA.', source: 'noaaGlass' },
  { id: 'tyre', model: 'tire', name: 'Tyre', figure: '2 million', yaw: 0.6,
    text: 'In the 1970s, up to this many tyres were dumped off Florida to make a reef. Storms scattered them, and divers are still pulling them out.', source: 'florida',
    more: ['28%', 'Of the microplastics that go straight into the sea come off our tyres as we drive.', 'tyreWear'] },
  { id: 'drum', model: 'baril_1', name: 'Drum', figure: '27,000', tilt: 0.3,
    text: 'Sonar picked up this many barrel-shaped things on the seafloor between Los Angeles and Catalina Island.', source: 'scripps' },
  { id: 'container', model: 'container', name: 'Container', figure: '1,478', yaw: 0.9, tilt: 0.25,
    text: 'Shipping containers that fell off ships in 2025.', source: 'wsc',
    more: ['576', 'The year before.', 'wsc'] },
  { id: 'toy', model: 'ball', name: 'Toy', figure: '28,800',
    text: 'One ship lost this many bath toys in January 1992. They’re still washing up, and oceanographers used them to follow the currents.', source: 'ducks' },
];

/** Objets de la mer qui n'ont pas de page dans l'inventaire, seulement un encart. */
export const EXTRA = [
  { id: 'jerrycan', name: 'Jerrycan', figure: '36%',
    text: 'Of all plastic, not counting fibres, is polyethylene. It’s the plastic we make the most of, and what jerrycans are usually made from.', source: 'geyer' },
  { id: 'battery', name: 'Car battery', figure: '50 tons',
    text: 'That’s how much junk has come out of San Diego Bay since 2008, car batteries included. So have 75 sunken boats.', source: 'sanDiego' },
];
