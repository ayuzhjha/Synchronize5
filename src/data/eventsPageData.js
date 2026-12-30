/**
 * Official Synchronize 5.0 Events catalogue across all 7 festival categories.
 */

export const EVENT_CATEGORIES = [
  { slug: 'technical', label: 'Technical' },
  { slug: 'robotics', label: 'Robotics' },
  { slug: 'cultural', label: 'Cultural' },
  { slug: 'esports', label: 'Esports' },
  { slug: 'non-technical', label: 'Non-Technical' },
  { slug: 'sports', label: 'Sports' },
  { slug: 'entrepreneurship', label: 'Entrepreneurship & Academic' },
]

export const EVENT_CATEGORY_LABELS = Object.fromEntries(
  EVENT_CATEGORIES.map((cat) => [cat.slug, cat.label]),
)

/** Legacy route aliases that resolve seamlessly to the current Synchronize 5.0 tracks. */
export const LEGACY_CATEGORY_ALIASES = {
  tech: 'technical',
  cybersecurity: 'technical',
  gaming: 'esports',
  'media-design': 'cultural',
  innovation: 'entrepreneurship',
  'entrepreneurship-academic': 'entrepreneurship',
  nontech: 'non-technical',
}

export const EVENTS_PAGE_LIST = [
  {
    id: '24-hour-hackathon',
    name: 'Upside Down Hackathon',
    category: 'technical',
    tagline:
      'Flagship hybrid-mode event (online or on campus) — 24 hours of planning, building, and fine-tuning a working solution to real-world problems.',
    days: [1, 2],
    dayLabel: 'Flagship · 24H Hybrid',
    venue: 'Main Auditorium & Online',
    prizePool: 'TBA',
    prizeValue: 12,
    teamSize: 'Team (Online / On Campus)',
    img: '/images/events/cards/hackathon-24h.jpg',
  },
  {
    id: 'dsa-coding-competition',
    name: "Vecna's Algorithm",
    category: 'technical',
    tagline:
      'Timed contest built around data structures and algorithms requiring clear logic, efficient code, and quick problem-solving.',
    days: [1],
    dayLabel: 'Day 1',
    venue: 'Computing Center',
    prizePool: 'TBA',
    prizeValue: 11,
    teamSize: 'Individual',
    img: '/images/events/cards/dsa-coding.jpg',
  },
  {
    id: 'robo-sumo-war',
    name: 'Demogorgon Showdown',
    category: 'robotics',
    tagline:
      'Manually controlled robots face off in a ring to push each other out — judged on build strength, control, strategy, and strict safety.',
    days: [2],
    dayLabel: 'Day 2',
    venue: 'Robotics Arena',
    prizePool: 'TBA',
    prizeValue: 10,
    teamSize: 'Team',
    img: '/images/events/cards/robo-sumo.jpg',
  },
  {
    id: 'robo-line-follower',
    name: "Eleven's Trail",
    category: 'robotics',
    tagline:
      'Autonomous sensor robots detect a marked track and follow it as accurately and quickly as possible using automation and embedded systems.',
    days: [2],
    dayLabel: 'Day 2',
    venue: 'Robotics Track Zone',
    prizePool: 'TBA',
    prizeValue: 9,
    teamSize: 'Team / Individual',
    img: '/images/events/cards/robo-line-follower.jpg',
  },
  {
    id: 'robo-soccer',
    name: 'Hawkins Robo Cup',
    category: 'robotics',
    tagline:
      'Team robotics match where participants steer their bots in a game of soccer built on coordination, mechanical design, and fast decisions.',
    days: [2],
    dayLabel: 'Day 2',
    venue: 'Robotics Turf Ring',
    prizePool: 'TBA',
    prizeValue: 8,
    teamSize: 'Team',
    img: '/images/events/cards/robo-soccer.jpg',
  },
  {
    id: 'singing',
    name: 'The NeverEnding Mixtape',
    category: 'cultural',
    tagline:
      'A live stage to perform songs from any genre — encouraging self-expression, confidence, and celebrating university musical talent.',
    days: [2],
    dayLabel: 'Day 2',
    venue: 'XIM Amphitheatre',
    prizePool: 'TBA',
    prizeValue: 7,
    teamSize: 'Solo / Duet',
    img: '/images/events/cards/singing.jpg',
  },
  {
    id: 'dancing',
    name: 'Hawkins Groove',
    category: 'cultural',
    tagline:
      'Showcase creativity across diverse dance styles, highlighting stage presence, cultural variety, and vibrant festival energy.',
    days: [3],
    dayLabel: 'Day 3',
    venue: 'Main Stage Lawn',
    prizePool: 'TBA',
    prizeValue: 6,
    teamSize: 'Solo / Crew',
    img: '/images/events/cards/dancing.jpg',
  },
  {
    id: 'bgmi-tournament',
    name: 'Battle of Hawkins',
    category: 'esports',
    tagline:
      'Competitive esports tournament testing squads on strategy, teamwork, situational awareness, and fair play.',
    days: [1, 2],
    dayLabel: 'Day 1–2',
    venue: 'Esports Arena',
    prizePool: 'TBA',
    prizeValue: 5,
    teamSize: 'Squad (4 Players)',
    img: '/images/events/cards/bgmi-tournament.jpg',
  },
  {
    id: 'free-fire-tournament',
    name: 'Demogorgon Dropzone',
    category: 'esports',
    tagline:
      'Competitive battle-royale esports event testing squads on quick decisions, teamwork, survival tactics, and sportsmanship.',
    days: [2],
    dayLabel: 'Day 2',
    venue: 'Esports Arena',
    prizePool: 'TBA',
    prizeValue: 4,
    teamSize: 'Squad (4 Players)',
    img: '/images/events/cards/free-fire-tournament.jpg',
  },
  {
    id: 'escape-room',
    name: 'Escape the Upside Down',
    category: 'non-technical',
    tagline:
      'Team-based, theme-driven challenge where participants are locked into a story setting and must solve puzzles and clues before time runs out.',
    days: [1, 2, 3],
    dayLabel: 'Day 1–3',
    venue: 'Campus Quest Wing',
    prizePool: 'TBA',
    prizeValue: 3,
    teamSize: 'Team',
    img: '/images/events/cards/escape-room.jpg',
  },
  {
    id: 'futsal-tournament',
    name: 'Hawkins Kickoff',
    category: 'sports',
    tagline:
      'Quick, high-energy football matches played on a small court supporting fitness, teamwork, discipline, and fair play.',
    days: [1, 2],
    dayLabel: 'Day 1–2',
    venue: 'XIM Floodlit Turf',
    prizePool: 'TBA',
    prizeValue: 2,
    teamSize: 'Team',
    img: '/images/events/cards/futsal-tournament.jpg',
  },
  {
    id: 'ideathon',
    name: 'Hawkins Think Tank',
    category: 'entrepreneurship',
    tagline:
      'Entrepreneurship-focused event where participants pitch startup or technical ideas to judges, building presentation and innovative thinking.',
    days: [3],
    dayLabel: 'Day 3',
    venue: 'Seminar & Pitch Hall',
    prizePool: 'TBA',
    prizeValue: 1,
    teamSize: 'Team',
    img: '/images/events/cards/ideathon.jpg',
  },
]

export const EVENT_VENUES = [
  ...new Set(EVENTS_PAGE_LIST.map((event) => event.venue)),
].sort()
