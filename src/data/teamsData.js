/**
 * Core Team directory sourced from Synchronize Season 5 Core Team roster.
 * Each group defines a distinct 3D chamber along the Upside Down traversal curve.
 */

function computeSeed(rollNo, teamIdx, memberIdx) {
  let hash = (teamIdx + 1) * 131 + (memberIdx + 1) * 37
  for (let i = 0; i < rollNo.length; i += 1) {
    hash = (hash * 31 + rollNo.charCodeAt(i)) >>> 0
  }
  return hash || teamIdx * 100 + memberIdx * 13 + 5
}

function deriveCohortInfo(rollNo) {
  const match = rollNo.match(/^UCSE(\d{2})/i)
  const admitShort = match ? Number(match[1]) : 24
  const startYear = 2000 + admitShort
  const gradYear = startYear + 4
  const yearNum = Math.max(1, Math.min(4, 2027 - startYear))
  const ordinals = ['', '1st Year', '2nd Year', '3rd Year', '4th Year']
  return {
    batch: `${startYear}–${gradYear}`,
    yearLabel: ordinals[yearNum] || `${yearNum}th Year`,
    department: 'SCSE · B.Tech CSE',
    university: 'XIM University',
  }
}

const RAW_TEAM_ZONES = [
  {
    id: 'coordinators',
    name: 'Coordinators',
    color: 0xff2a2a,
    cameraDistance: 21,
    tag: 'The command chamber where every thread converges.',
    blurb: 'Leads overall operations, timeline execution, and coordination across every team of Synchronize Season 5.',
    focusArea: 'Festival Command & Operations',
    deskLabel: 'Central Command Desk',
    reachOutFor: 'Overall fest queries, cross-team escalations & scheduling',
    members: [
      { name: 'Srimad Snehasis', rollNo: 'UCSE24061', role: 'Coordinator' },
      { name: 'Sadhna Routray', rollNo: 'UCSE24049', role: 'Coordinator' },
      { name: 'Jestin Jason', rollNo: 'UCSE24026', role: 'Deputy Coordinator' },
      { name: 'Arinwesh Krishologos Lakra', rollNo: 'UCSE25014', role: 'Deputy Coordinator' },
      { name: 'Sana Dutta', rollNo: 'UCSE25037', role: 'Deputy Coordinator' },
    ],
  },
  {
    id: 'treasury',
    name: 'Treasury',
    color: 0xff9a30,
    cameraDistance: 19,
    tag: 'Monuments of stewardship, lit from below.',
    blurb: 'Safeguards the budget, reimbursements, and financial pulse powering Synchronize Season 5.',
    focusArea: 'Budgeting & Reimbursements',
    deskLabel: 'Finance & Treasury Cell',
    reachOutFor: 'Invoices, vendor settlements & prize disbursements',
    members: [
      { name: 'Prashant Kumar', rollNo: 'UCSE24042', role: 'Treasurer' },
      { name: 'Hemangini Behera', rollNo: 'UCSE24025', role: 'Treasurer' },
    ],
  },
  {
    id: 'events',
    name: 'Events Team',
    color: 0xffc83a,
    cameraDistance: 21,
    tag: 'The stage is set, the lights are swinging.',
    blurb: 'Orchestrates the competitions, showcases, and live stage flow across the festival.',
    focusArea: 'Competitions & Stage Flow',
    deskLabel: 'Events Operations Desk',
    reachOutFor: 'Rulebooks, event schedules, slots & judging',
    members: [
      { name: 'Aditya Raj Mishra', rollNo: 'UCSE24005', role: 'Events Lead' },
      { name: 'Akanshya Nayak', rollNo: 'UCSE24007', role: 'Events Lead' },
      { name: 'Anusha Mutyalwar', rollNo: 'UCSE25010', role: 'Deputy Events Lead' },
      { name: 'Anushka Mandal', rollNo: 'UCSE25011', role: 'Deputy Events Lead' },
    ],
  },
  {
    id: 'decor',
    name: 'Decor',
    color: 0xb84dff,
    cameraDistance: 18,
    tag: 'Sculpting the void into an atmospheric world.',
    blurb: 'Transforms campus spaces into immersive portals, installations, and visual set pieces.',
    focusArea: 'Campus Installations & Ambience',
    deskLabel: 'Spatial & Decor Studio',
    reachOutFor: 'Stage props, arena themes & installation setups',
    members: [
      { name: 'Amisha Sahu', rollNo: 'UCSE25008', role: 'Decor Lead' },
    ],
  },
  {
    id: 'hospitality',
    name: 'Hospitality Team',
    color: 0x34e89e,
    cameraDistance: 21,
    tag: 'Lanterns for every guest who crosses over.',
    blurb: 'Guides visiting contingents, speakers, and teams with warmth from arrival to departure.',
    focusArea: 'Guest Relations & Accommodation',
    deskLabel: 'Hospitality & Help Desk',
    reachOutFor: 'Registration desks, campus check-in & guest stay',
    members: [
      { name: 'Ashmit Pradhan', rollNo: 'UCSE24014', role: 'Hospitality Lead' },
      { name: 'Sipra Supriya Samanta', rollNo: 'UCSE24057', role: 'Hospitality Lead' },
      { name: 'Mrinal Priyadarshini', rollNo: 'UCSE24035', role: 'Hospitality Lead' },
      { name: 'Yuvraj Gosain', rollNo: 'UCSE25061', role: 'Deputy Hospitality Lead' },
      { name: 'Rupsha Nayak', rollNo: 'UCSE25032', role: 'Deputy Hospitality Lead' },
    ],
  },
  {
    id: 'volunteers',
    name: 'Volunteer Leads',
    color: 0x2ee6c5,
    cameraDistance: 19,
    tag: 'Frontline beacons guiding the festival floor.',
    blurb: 'Mobilizes and coordinates the volunteer force keeping every arena running on time.',
    focusArea: 'Floor Force & Crowd Coordination',
    deskLabel: 'Volunteer Command Desk',
    reachOutFor: 'Volunteer shifts, arena support & on-ground guidance',
    members: [
      { name: 'Hiya Taunk', rollNo: 'UCSE25024', role: 'Volunteer Lead' },
      { name: 'Soumyaranjan Tripathy', rollNo: 'UCSE25048', role: 'Volunteer Lead' },
    ],
  },
  {
    id: 'media-pr',
    name: 'Media & PR',
    color: 0xff3ad0,
    cameraDistance: 19,
    tag: 'Broadcasting from billboards of another world.',
    blurb: 'Amplifies every transmission, announcement, and story beyond the Hawkins perimeter.',
    focusArea: 'Publicity, Outreach & Coverage',
    deskLabel: 'Media & PR Studio',
    reachOutFor: 'Press inquiries, campus outreach & fest coverage',
    members: [
      { name: 'Mrunmay Devendra Yadav', rollNo: 'UCSE24037', role: 'Media & PR' },
    ],
  },
  {
    id: 'design-gd',
    name: 'Design & GD',
    color: 0x64b5ff,
    cameraDistance: 19,
    tag: 'Floating forms unified by one visual signal.',
    blurb: 'Crafts the graphic identity, motion visuals, and aesthetic language of Synchronize Season 5.',
    focusArea: 'Visual Identity & Motion Graphics',
    deskLabel: 'Design & GD Studio',
    reachOutFor: 'Posters, branding assets, passes & stage visuals',
    members: [
      { name: 'Marian Ekka', rollNo: 'UCSE24031', role: 'Design & GD' },
      { name: 'Devansh Mishra', rollNo: 'UCSE25021', role: 'Deputy Design & GD' },
      { name: 'Akriti Anmol Raj', rollNo: 'UCSE25003', role: 'Deputy Design & GD' },
    ],
  },
  {
    id: 'tech',
    name: 'Tech Team',
    color: 0x2ad4ff,
    cameraDistance: 16,
    tag: 'A control room that never sleeps.',
    blurb: 'Engineers the digital portal, interactive systems, and live technical infrastructure.',
    focusArea: 'Web Platform & Systems Infra',
    deskLabel: 'Tech Control Room',
    reachOutFor: 'Website portal, registrations & technical support',
    members: [
      { name: 'Ayush Jha', rollNo: 'UCSE24017', role: 'Tech Lead' },
      { name: 'Mohit Singh', rollNo: 'UCSE24033', role: 'Tech Lead' },
      { name: 'Satwik Roy', rollNo: 'UCSE25040', role: 'Deputy Tech Lead' },
    ],
  },
  {
    id: 'sponsorship',
    name: 'Sponsorship Team',
    color: 0xffb23a,
    cameraDistance: 20,
    tag: 'Dimensional rings that bind partners to the gate.',
    blurb: 'Builds strategic alliances and industry partnerships that fuel Synchronize Season 5.',
    focusArea: 'Corporate & Brand Alliances',
    deskLabel: 'Partnerships & Sponsorship Cell',
    reachOutFor: 'Title sponsorships, stalls, swag & partner decks',
    members: [
      { name: 'Pritisha Sarangi', rollNo: 'UCSE24045', role: 'Sponsorship Lead' },
      { name: 'Sandra D\'Mello', rollNo: 'UCSE25039', role: 'Sponsorship Lead' },
    ],
  },
  {
    id: 'logistics',
    name: 'Logistics Team',
    color: 0x8ab4ff,
    cameraDistance: 20,
    tag: 'Bridges and cargo crossing the void.',
    blurb: 'Moves equipment, stage rigs, and supplies seamlessly between every venue and sector.',
    focusArea: 'Venue Rigs & Supply Chain',
    deskLabel: 'Logistics & Ops Hub',
    reachOutFor: 'Audio-visual rigs, equipment & venue setup',
    members: [
      { name: 'Swostik Sai Darshan', rollNo: 'UCSE25055', role: 'Logistics Lead' },
      { name: 'Roni Thomas', rollNo: 'UCSE25029', role: 'Logistics Lead' },
    ],
  },
  {
    id: 'hackathon',
    name: 'Hackathon',
    color: 0xff4d4d,
    cameraDistance: 19,
    tag: 'Where sleepless prototypes break through the rift.',
    blurb: 'Directs the flagship hackathon challenges, judging cadence, and nocturnal build sprints.',
    focusArea: 'Flagship Build Tracks & Mentoring',
    deskLabel: 'Hackathon Ops Arena',
    reachOutFor: 'Problem statements, team rules & mentor checkpoints',
    members: [
      { name: 'Manish Ghatuary', rollNo: 'UCSE24065', role: 'Hackathon Lead' },
      { name: 'Mario Jude Noronha', rollNo: 'UCSE24032', role: 'Hackathon Lead' },
    ],
  },
  {
    id: 'dsa',
    name: 'DSA',
    color: 0x98f542,
    cameraDistance: 22,
    tag: 'Every path converges at the final node.',
    blurb: 'Commands algorithmic duels, competitive coding brackets, and the final horizon.',
    focusArea: 'Competitive Coding & Algorithms',
    deskLabel: 'Algorithmic Arena Desk',
    reachOutFor: 'Contest brackets, problem sets & coding guidelines',
    members: [
      { name: 'Shreshta Dash', rollNo: 'UCSE25044', role: 'DSA Lead' },
      { name: 'Soumya Arpan Barwa', rollNo: 'UCSE25047', role: 'DSA Lead' },
    ],
  },
]

export const TEAM_ZONES = RAW_TEAM_ZONES.map((zone, teamIdx) => ({
  ...zone,
  hex: `#${zone.color.toString(16).padStart(6, '0')}`,
  members: zone.members.map((member, memberIdx) => {
    const cohort = deriveCohortInfo(member.rollNo)
    return {
      ...member,
      ...cohort,
      id: `${zone.id}-${member.rollNo.toLowerCase()}`,
      photo: `/images/teams/${member.rollNo}.jpg`,
      email: `${member.rollNo.toLowerCase()}@stu.xim.edu.in`,
      seed: computeSeed(member.rollNo, teamIdx, memberIdx),
      teamIndex: teamIdx,
      memberIndex: memberIdx,
    }
  }),
}))

export const TOTAL_TEAM_MEMBERS = TEAM_ZONES.reduce(
  (sum, zone) => sum + zone.members.length,
  0,
)
