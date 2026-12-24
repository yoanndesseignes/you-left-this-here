/**
 * « Et maintenant ? » : neuf gestes, dans les deux langues.
 * cell : vignette dans public/debris.webp. src : sources (clés de data.js).
 * link : [texte, adresse]. copy : [texte du bouton, message à copier]. share : ouvre le partage du site.
 */
export const GROUPS = [
  {
    en: 'Today', fr: 'Dès aujourd’hui', actions: [
      {
        id: 'bottle', cell: 0,
        en: { title: 'Fill your own bottle', text: 'A million plastic bottles are sold every minute around the world. Keep one bottle in your bag and fill it at home, at work or at a café.', src: ['undp'] },
        fr: { title: 'Remplissez une gourde', text: 'Un million de bouteilles en plastique sont vendues chaque minute dans le monde. Gardez une gourde dans votre sac. En France, les grands lieux publics (gares, musées, centres commerciaux) doivent avoir une fontaine à eau gratuite.', src: ['undp', 'fountains'] },
      },
      {
        id: 'cup', cell: 14,
        en: { title: 'Bring your own cup and lunch box', text: 'Keep a clean set at work or in your bag, and ask for your takeaway in it. Some cafés even take a little off the price.', src: [] },
        fr: { title: 'Apportez votre tasse et votre boîte', text: 'En France, les commerçants doivent accepter votre contenant s’il est propre et adapté. Et une boisson à emporter doit coûter moins cher si vous venez avec votre tasse.', src: ['agec'] },
      },
      {
        id: 'street', cell: 12,
        en: { title: 'Keep litter off the street', text: 'Rain washes what lies on the pavement into the drains, and often on to the sea. One cigarette butt can pollute 500 litres of water. If you smoke, carry a pocket ashtray.', src: ['ademe'] },
        fr: { title: 'Ne laissez rien dans la rue', text: 'La pluie emporte dans les égouts ce qui traîne sur le trottoir, et une bonne partie finit en mer. Un seul mégot peut polluer 500 litres d’eau. Si vous fumez, ayez un cendrier de poche sur vous.', src: ['ademe'] },
      },
    ],
  },
  {
    en: 'This month', fr: 'Ce mois-ci', actions: [
      {
        id: 'wash', cell: 18,
        en: { title: 'Wash cooler and shorter', text: 'Synthetic clothes shed plastic fibres in every wash. Researchers found that 30 minutes at 25°C releases fewer of them than 85 minutes at 40°C. Wait until you have a full load.', src: ['leeds'] },
        fr: { title: 'Lavez moins chaud et moins longtemps', text: 'Les vêtements synthétiques perdent des fibres de plastique à chaque lavage. Selon des chercheurs, un cycle de 30 minutes à 25 °C en libère moins qu’un cycle de 85 minutes à 40 °C. Attendez aussi d’avoir une machine pleine.', src: ['leeds'] },
      },
      {
        id: 'tyre', cell: 24,
        en: { title: 'Check your tyre pressure', text: 'Tyres lose a little air every month. When they’re too soft, they wear faster and shed more microplastics. Two minutes at the petrol station is enough.', src: ['pml'] },
        fr: { title: 'Vérifiez la pression de vos pneus', text: 'Un pneu se dégonfle un peu chaque mois. S’il n’est pas assez gonflé, il s’use plus vite et perd davantage de microplastiques. Deux minutes à la station-service suffisent.', src: ['pml'] },
      },
      {
        id: 'cleanup', cell: 16,
        en: { title: 'Join a cleanup', text: 'All you need is gloves and an hour. Since 1986, more than 19 million volunteers have cleared over 180,000 tonnes of rubbish from beaches and waterways.', src: ['iccPounds'], link: ['Find a cleanup near you', 'https://retrace.surfrider.eu/en/interactive-map/'] },
        fr: { title: 'Participez à un ramassage', text: 'Il suffit d’une paire de gants et d’une heure de libre. Depuis 1986, plus de 19 millions de bénévoles ont retiré plus de 180 000 tonnes de déchets des plages et des cours d’eau.', src: ['iccPounds'], link: ['Trouver une collecte près de chez vous', 'https://retrace.surfrider.eu/carte-interactive/'] },
      },
    ],
  },
  {
    en: 'With other people', fr: 'Avec les autres', actions: [
      {
        id: 'shop', cell: 4,
        en: { title: 'Write to your supermarket', text: 'Shops pay attention to what their customers ask for. Here’s a short message you can send through their website or hand in at the front desk.', src: [], copy: ['Copy the message', 'Hello, I shop with you regularly and I’d like to buy less plastic. Could you offer more loose fruit and vegetables, more refills and bottles that can be returned? I’d be glad to know what you have planned. Thank you.'] },
        fr: { title: 'Écrivez à votre supermarché', text: 'Un magasin écoute ce que ses clients lui demandent. Voici un court message à envoyer depuis son site ou à déposer à l’accueil.', src: [], copy: ['Copier le message', 'Bonjour, je fais régulièrement mes courses chez vous et j’aimerais acheter moins de plastique. Pourriez-vous proposer davantage de fruits et légumes sans emballage, de produits en vrac et de bouteilles consignées ? J’aimerais savoir ce que vous prévoyez. Merci d’avance.'] },
      },
      {
        id: 'elected', cell: 28,
        en: { title: 'Write to your representative', text: 'The countries of the UN have been negotiating a treaty on plastic pollution since 2022. Ask the person who represents you what they are doing about it.', src: ['treaty'], copy: ['Copy the message', 'Hello, I live in your constituency. The countries of the UN have been negotiating a treaty on plastic pollution since 2022. What is your position on it, and what are you doing to help it succeed? Thank you for your reply.'] },
        fr: { title: 'Écrivez à votre député', text: 'Les pays de l’ONU négocient depuis 2022 un traité contre la pollution plastique. Demandez à la personne qui vous représente ce qu’elle fait pour qu’il aboutisse.', src: ['treaty'], link: ['Trouver votre député', 'https://www.assemblee-nationale.fr/dyn/vos-deputes'], copy: ['Copier le message', 'Bonjour, j’habite dans votre circonscription. Les pays de l’ONU négocient depuis 2022 un traité contre la pollution plastique. Quelle est votre position sur ce traité, et que faites-vous pour qu’il aboutisse ? Merci d’avance pour votre réponse.'] },
      },
      {
        id: 'friend', cell: 8,
        en: { title: 'Do it with someone', text: 'Habits stick better when there are two of you. Send this page to a friend and pick one thing to do together.', src: [], share: 'Send this page' },
        fr: { title: 'Faites-le à deux', text: 'On tient mieux une habitude quand on n’est pas seul. Envoyez cette page à un proche et choisissez ensemble un geste à adopter.', src: [], share: 'Envoyer cette page' },
      },
    ],
  },
];
