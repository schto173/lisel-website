// Starting content for a fresh database, curated from the old lisel.lu.
// Image names refer to files in seed/media. Everything here is editable in /admin.

export const settings = {
  site: {
    name: 'LISEL',
    longName: "Lieu d'initiatives et de services des étudiants au Luxembourg",
    headline: 'Students from everywhere, at home in Luxembourg.',
    intro: 'LISEL is a meeting place for students in Luxembourg City. Every Friday evening we cook, play and talk. At the weekends we hike and explore. Everyone is welcome, wherever you come from.',
    heroImage: 'moment-hiking-and-swimming-in-insenborn-2.jpg',
    address: '5, Avenue Marie-Thérèse\nL-2132 Luxembourg',
    mapUrl: 'https://www.openstreetmap.org/search?query=5%20Avenue%20Marie-Th%C3%A9r%C3%A8se%2C%20Luxembourg',
    email: 'info@lisel.lu',
    phones: ['+352 26 44 01 01', '+352 621 300 339', '+352 621 57 57 07'],
    hours: [
      { day: 'Tuesday', time: '12:00 – 15:00' },
      { day: 'Wednesday', time: '12:00 – 15:00' },
      { day: 'Friday', time: '17:00 – 22:00' },
    ],
    instagram: 'https://www.instagram.com/students_in_luxembourg/',
    facebook: 'https://www.facebook.com/share/178bh74SRP/',
    linkedin: 'https://www.linkedin.com/company/99145035/',
    whatsapp: '',
  },
  weekly: {
    title: 'Friday evenings at LISEL',
    when: 'Every Friday · 19:00 – 22:00',
    note: 'The office opens at 17:00.',
    text: 'Dinner together, board games from all over the world, music, a country presentation or a good discussion. No sign-up, no plans needed: just come as you are and bring a friend.',
  },
  pillars: [
    { kind: 'friday', title: 'Friday evenings', text: 'We cook dishes from everyone’s home country, play games, sing karaoke and watch films. Students present their countries, and there is always time to talk.' },
    { kind: 'hike', title: 'Hikes in Luxembourg', text: 'Most weekends we take the train or bus out of the city and walk: Müllerthal, the Ardennes, the Moselle vineyards. Easy pace, packed lunch, good company.' },
    { kind: 'trip', title: 'Trips and visits', text: 'City trips to Nancy, Liège, Koblenz or Rome, and visits behind the scenes: the Parliament, RTL, Luxlait, Air Rescue, the National Library.' },
    { kind: 'talk', title: 'Lisel Talks', text: 'Guests from organisations like Médecins du Monde, Amnesty or ACAT share their work over a bowl of soup, and we discuss together.' },
    { kind: 'special', title: 'Volunteering', text: 'Want to help, here or abroad, for an hour a week or a whole year? We help you find a voluntary service project that fits you.' },
  ],
  about: {
    lead: 'LISEL stands for Lieu d’initiatives et de services des étudiants au Luxembourg: a place of initiatives and services for students.',
    body: `We bring together students' needs and talents, supported by a small professional team, volunteers from the European Solidarity Corps (ESC) and local volunteers.

LISEL is a place where everyone is welcome, respected in their differences and challenged to grow together in humanity. We care for the well-being of students whatever their origin, age, nationality, philosophy or religion.

We draw our inspiration from the values of the Gospel, the social teaching of the Church and the Universal Declaration of Human Rights. Together with Amnesty International we have run a human rights campaign.

LISEL asbl is a non-profit association under the law of 21 April 1928, active since June 2006. Its aim is to give students a framework for social, cultural and spiritual activities.`,
  },
  help: {
    volunteer: `Not a student any more? You can still be part of LISEL:

- Lead a hike or suggest a place to discover
- Cook, present your country or run a workshop on a Friday evening
- Share your talents in sport, art or communication
- Offer a language tandem or a discussion group
- Join a team that looks after the student communities in the LISEL houses
- Take students along to events, exhibitions and concerts`,
    donate: 'Your donation goes directly into activities with students: meals on Friday evenings, trips and hikes.',
    iban: 'LU91 1111 2503 0040 0000',
    bic: 'CCPLLULL',
    qr: 'donate-qr.jpg',
  },
  orgs: [
    { name: 'Archevêché de Luxembourg', text: 'Public institution under the law of 30 April 1981', url: 'https://www.cathol.lu' },
    { name: 'Association Saint François Xavier', text: 'The Jesuit community in Luxembourg', url: 'https://www.reseau-jeunesse-ignatien.org' },
    { name: 'Communauté de Vie Chrétienne', text: 'International lay association (CVX)', url: 'https://www.cvx.lu' },
    { name: 'Caritas Luxembourg', text: 'Confédération Caritas Luxembourg asbl', url: 'https://www.caritas.lu' },
    { name: 'Foyer de l’ALUC', text: 'Student residence association', url: 'https://www.aluc.lu' },
  ],
  partners: [
    { name: 'European Solidarity Corps', url: 'https://youth.europa.eu/solidarity_en' },
    { name: 'Anefore', url: 'https://www.anefore.lu' },
    { name: 'Service National de la Jeunesse', url: 'https://www.snj.lu' },
  ],
};

export const people = [
  { group: 'team', name: 'Werner Michels', role: 'President', photo: 'team-1.jpg' },
  { group: 'team', name: 'Edith Weber-Sinner', role: 'Coordinator, the head, heart and soul of LISEL', photo: 'team-2.jpg' },
  { group: 'team', name: 'Giorgi Khakhutaishvili', role: 'ESC volunteer from Georgia', photo: 'team-3.jpg' },
  { group: 'team', name: 'Yanis Lounas', role: 'ESC volunteer from Algeria', photo: 'team-4.jpg' },
  { group: 'team', name: 'Fabiane de Carvalho de Oliveira', role: 'Local volunteer', photo: 'team-5.jpg' },
  { group: 'board', name: 'Margaret Ries', role: 'Representative of CVX', photo: 'team-6.jpg' },
  { group: 'board', name: 'Simone Goerens-Oestreicher', role: 'Representative of ALUC. Studied economics in Luxembourg, Nancy and Strasbourg.', photo: 'team-7.jpg' },
  { group: 'board', name: 'Jacques Weisshaupt', role: 'Jesuit and retired university professor, doctor in linguistics (UCL Leuven)', photo: 'team-8.jpg' },
];

const OFFICE = 'LISEL, 5 Avenue Marie-Thérèse, Luxembourg';
const HIKE_BRING = 'Comfortable shoes, weather-appropriate clothes, water and a packed lunch.';

export const events = [
  {
    title: 'Last Friday evening of the year: Christmas quiz',
    kind: 'friday', start: '2026-12-18T19:00', end: '2026-12-18T22:00', place: OFFICE,
    body: 'Before we say goodbye to 2026, one more cozy evening with friends, with a funny Christmas quiz. Snacks and sweets to share are very welcome!',
    image: 'flyer-it-s-time-for-our-last-friday-event-of-the-year-0.jpg',
  },
  {
    title: 'New Year with Taizé: European Youth Meeting in Łódź',
    kind: 'trip', start: '2026-12-27T00:00', end: '2027-01-02T23:59', place: 'Łódź, Poland',
    meeting: 'Travel by minibus directly from Luxembourg\nRegistration closed on 30 November',
    body: 'Celebrate New Year with thousands of young people from all over Europe: a week of community, culture and new friendships. Questions? Write to info@lisel.lu or call +352 621 30 03 39.',
    image: 'flyer-join-us-for-the-european-youth-meeting-in-odz-poland-with-ta-13.jpg',
    link: 'https://www.taize.fr/en/lodz-2026-27', linkLabel: 'Meeting details on taize.fr',
  },
  {
    title: 'Christmas market in Liège',
    kind: 'trip', start: '2026-12-12T09:00', end: '2026-12-12T19:00', place: 'Liège, Belgium',
    meeting: 'Meet in front of Luxembourg station at 09:00\nTrain at 09:16 to Liège Saint-Lambert\nReturn train at 17:51',
    bring: 'Buy your own train ticket in advance (CFL or SNCB). Dress warmly, bring water and lunch, or eat at the market.',
    body: 'A festive day trip to Liège and its famous Christmas market: stalls, decorations and a walk through the city.',
    image: 'flyer-christmas-market-in-liege-with-lisel-2.jpg',
  },
  {
    title: 'Honey cake evening',
    kind: 'friday', start: '2026-12-11T19:00', end: '2026-12-11T22:00', place: OFFICE,
    body: 'The New Year is around the corner, so we celebrate a little early with something sweet. Bring your good mood and your sweet tooth!',
    image: 'flyer-early-new-year-honey-cake-evening-at-lisel-1.jpg',
  },
  {
    title: 'Discover Algeria',
    kind: 'friday', start: '2026-12-04T19:00', end: '2026-12-04T22:00', place: OFFICE,
    body: 'A cultural evening about Algeria, presented by someone from Algeria: culture, traditions, history and landscapes. Bring your curiosity and your questions.',
    image: 'flyer-discover-algeria-with-lisel-3.jpg',
  },
  {
    title: 'Friday evening at LISEL',
    kind: 'friday', start: '2026-11-20T19:00', end: '2026-11-20T22:00', place: OFFICE,
    body: 'Kick off the weekend together: a relaxed evening with friends, old and new.',
    image: 'flyer-friday-evening-at-lisel-6.jpg',
  },
  {
    title: 'Discover Georgia',
    kind: 'friday', start: '2026-11-06T19:00', end: '2026-11-06T22:00', place: OFFICE,
    body: 'Georgian food, surprising facts about Georgia, a few words of Georgian and a quiz with Georgian souvenirs to win.',
    image: 'flyer-discover-georgia-with-lisel-12.jpg',
  },
  {
    title: 'Halloween Friday',
    kind: 'friday', start: '2026-10-30T19:00', end: '2026-10-30T23:00', place: OFFICE,
    body: 'Games, music, dinner together and a little spooky spirit.',
    image: 'flyer-friday-evening-halloween-vibes-good-times-14.jpg',
  },
  {
    title: 'Larochette: hike and castle tour',
    kind: 'hike', start: '2026-10-24T10:00', place: 'Larochette',
    body: 'Autumn landscapes and a tour of the medieval castle ruins.',
    bring: HIKE_BRING,
    image: 'flyer-larochette-hiking-castle-tour-19.jpg',
  },
  {
    title: 'Bread around the world',
    kind: 'friday', start: '2026-10-23T19:00', end: '2026-10-23T22:00', place: OFFICE,
    body: 'Stories about the bread we eat every day in our cultures, a little about how bread is made, local bread to share and warm soup.',
    image: 'flyer-friday-evening-23-october-18.jpg',
  },
  {
    title: 'The future of LISEL',
    kind: 'special', start: '2026-10-14T18:30', end: '2026-10-14T21:00', place: OFFICE,
    body: 'An open conversation about what comes next for LISEL asbl. Share your ideas and wishes and help shape our community. Sandwiches and drinks provided.',
    image: 'flyer-the-future-of-lisel-24.jpg',
  },
  {
    title: 'Vianden nut market',
    kind: 'trip', start: '2026-10-11T10:00', place: 'Vianden',
    body: 'An autumn day trip to the famous Nüssmaart: local products, treats and the castle above the town.',
    image: 'flyer-vianden-nut-market-sunday-october-11th-26.jpg',
  },
  {
    title: 'Beckerich hike',
    kind: 'hike', start: '2026-10-03T10:00', place: 'Beckerich',
    body: 'The “Wild West” of Luxembourg: forests, fields and rocky trails, about three hours of walking.',
    bring: HIKE_BRING,
    image: 'flyer-beckerich-hiking-trip-saturday-october-3-29.jpg',
  },
  {
    title: 'Day trip to Schengen',
    kind: 'trip', start: '2026-09-26T10:00', place: 'Schengen',
    body: 'Three countries in one day: Luxembourg, Germany and France meet in the Moselle vineyards.',
    image: 'flyer-join-us-for-a-fun-day-trip-to-schengen-32.jpg',
  },
];

// Old WordPress photo posts. kind follows the post's category.
const KIND = { 'Hiking in Luxembourg': 'hike', 'City Trips': 'trip', 'City Events': 'visit', 'Social Events': 'friday', LiselTalk: 'talk', News: 'visit' };
const GUESS = [[/hik|walk|autop|climb/i, 'hike'], [/talk/i, 'talk'], [/trip/i, 'trip']];
export function momentKind(category, title) {
  return KIND[category] || GUESS.find(([re]) => re.test(title))?.[1] || 'visit';
}
// A few post titles had typos on the old site.
export const titleFixes = { 'Remich Hikee': 'Remich hike', 'Lisel Talk with Recpect.lu': 'Lisel Talk with Respect.lu', 'Seniter des passeurs in Troisvierges': 'Sentier des passeurs in Troisvierges', 'Bourscheid- Visiting the Castle and Hiking': 'Bourscheid: castle visit and hike', 'Beaufort Hike Auto-Pédestre': 'Beaufort hike (auto-pédestre)', 'Lisel Talk & Presentation of Médecins du Monde': 'Lisel Talk with Médecins du Monde' };
