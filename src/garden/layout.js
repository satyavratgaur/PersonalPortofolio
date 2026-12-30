// The garden's map: where the path, stalls, pond, scenery and walls are, and
// the collision rules the walker follows. Everything visual reads from here,
// so moving a stall or a rock moves its collider with it.
//
// Units are metres. +z is south, toward the gate; the visitor starts at the
// gate and walks north. Angles (theta) go round the loop from the gate
// junction (theta = 0, south), turning east first.

import config from '../portfolioContentConfig.json';

export const HALF_SIZE = 19.2; // fence line
export const WALK_LIMIT = 18.5;
export const WALKER_RADIUS = 0.35;
export const SPAWN = { x: 0, z: 17 };

// Elliptical path loop around a central pond.
export const LOOP = { rx: 11, rz: 12 };
export const loopPoint = (theta, inset = 0) => ({
  x: (LOOP.rx - inset) * Math.sin(theta),
  z: (LOOP.rz - inset) * Math.cos(theta),
});

export const POND = { x: 0, z: 0, r: 4.6 };
export const BRIDGE = { halfLength: 5.6, halfWidth: 0.75, height: 0.85 };

// Seeded random, so the garden looks the same on every visit.
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const rand = seeded(20261229);

const deg = (d) => (d * Math.PI) / 180;

// ---- path -----------------------------------------------------------------

const stones = [];
// gate path: from the torii to the loop junction
for (let z = 18.4; z > LOOP.rz + 0.6; z -= 0.95) {
  stones.push({ x: (rand() - 0.5) * 0.3, z, s: 0.42 + rand() * 0.1 });
}
// the loop itself, a stone roughly every 0.9 m
const loopLength = 2 * Math.PI * Math.sqrt((LOOP.rx ** 2 + LOOP.rz ** 2) / 2);
const loopCount = Math.round(loopLength / 0.9);
for (let i = 0; i < loopCount; i++) {
  const p = loopPoint((i / loopCount) * Math.PI * 2);
  stones.push({ x: p.x + (rand() - 0.5) * 0.3, z: p.z + (rand() - 0.5) * 0.3, s: 0.45 + rand() * 0.12 });
}
// cross path: from the west side of the loop over the bridge to the east side
for (const side of [-1, 1]) {
  for (let x = LOOP.rx - 0.9; x > BRIDGE.halfLength + 0.3; x -= 0.95) {
    stones.push({ x: side * x, z: (rand() - 0.5) * 0.3, s: 0.4 + rand() * 0.1 });
  }
}
// (side paths to the two far corners are added below, with the corners)
export const PATH_STONES = stones;

// ---- stalls ---------------------------------------------------------------

// One stall per project, newest first (the order of portfolioContentConfig),
// spread round the loop so the first one is right where the gate path meets it.
const projects = config.mainContent.projects;
const STALL_SETBACK = 3.3;
export const STALL_RADIUS = 1.7;
// The spot straight across from the gate belongs to the soccer goal, so the
// three stalls to its left stand a little further round than even spacing
// would put them.
const NUDGE = { CreditCard: 20, handigit: 5, homomorphicEncryption: 2 }; // degrees
export const STALLS = projects.map((project, i) => {
  // spread from 36° to 324°, leaving the area by the gate for the socials board
  const theta = deg(36) + (i * deg(288)) / Math.max(1, projects.length - 1) + deg(NUDGE[project.id] || 0);
  const pathPoint = loopPoint(theta);
  const x = (LOOP.rx + STALL_SETBACK) * Math.sin(theta);
  const z = (LOOP.rz + STALL_SETBACK) * Math.cos(theta);
  const facing = Math.atan2(pathPoint.x - x, pathPoint.z - z);
  return {
    id: project.id,
    theta,
    title: project.headline,
    technologies: project.technologies.map((t) => t.stack),
    link: project.projectDescription && project.projectDescription.Link,
    // what the project is: its write-up, and its picture when it has its own
    // (Logo.png is the site logo, standing in for the newer projects)
    paragraphs: ((project.projectDescription && project.projectDescription.content) || []).map((c) => c.para),
    image:
      project.projectDescription && project.projectDescription.imageURL !== 'Logo.png'
        ? project.projectDescription.imageURL
        : null,
    x,
    z,
    facing,
    // where a click on the stall sends the walker: on the path, in front of it
    approach: { x: pathPoint.x + (x - pathPoint.x) * 0.25, z: pathPoint.z + (z - pathPoint.z) * 0.25 },
  };
});

// ---- socials board --------------------------------------------------------

// An ema board (the wooden plaque board found at shrines) straight ahead
// through the gate, where the gate path meets the loop: the first thing a
// visitor sees and walks up to, with one plaque per social profile.
const SOCIAL_ORDER = ['Linkedin', 'Github', 'Twitter', 'Substack', 'Facebook'];
export const SOCIALS_BOARD = {
  id: 'socials',
  x: 0,
  z: 9.4,
  facing: 0, // faces the gate
  front: { x: 0, z: 10.3 },
  approach: { x: 0, z: 10.9 },
  scale: 1.25,
  // ordered for founders and hiring managers: professional profiles first
  profiles: [...config.sideBar.social]
    .sort((a, b) => SOCIAL_ORDER.indexOf(a.icon) - SOCIAL_ORDER.indexOf(b.icon))
    .map((s) => ({
      name: { Twitter: 'X (Twitter)', Linkedin: 'LinkedIn', Github: 'GitHub' }[s.icon] || s.icon,
      icon: s.icon,
      handle: s.text,
      link: s.link,
      color: s.socialMediabg,
    })),
};

// ---- the far corners: zen lawn and digital twin -------------------------------

// A round lawn of green grass in the far north-west corner with one bonsai,
// a meditation cushion facing it, and two lanterns. Sitting here plays music
// and opens the chants.
export const ZEN = {
  id: 'zen',
  x: -14.6,
  z: -14.4,
  r: 4.1, // lawn radius
  grassEdge: 4.6, // where the last of the grass fades into the sand
  bonsai: { x: -15.9, z: -15.7 },
  bonsaiRadius: 0.72,
  // the cushion sits between the bonsai and the garden, facing the bonsai
  cushion: { x: -14.0, z: -13.8 },
  lanterns: [
    { x: -17.8, z: -12.0 },
    { x: -12.2, z: -17.8 },
  ],
};

// A lantern-lit hexagonal pavilion in the far north-east corner, mirroring the
// zen lawn, with a glowing core: "Meet my digital twin".
export const TWIN = {
  id: 'twin',
  x: 14.8,
  z: -14.6,
  r: 2.5, // pavilion radius, posts sit on this circle
  front: { x: 12.5, z: -12.3 }, // where you stand to talk, toward the loop
  lanterns: [
    { x: 17.6, z: -11.6 },
    { x: 11.8, z: -17.6 },
  ],
};
TWIN.facing = Math.atan2(TWIN.front.x - TWIN.x, TWIN.front.z - TWIN.z);

// stepping stones from the loop to each corner (their own random sequence, so
// the trees and rocks below keep the shapes they had before these existed)
const sideRand = seeded(1229);
// The walkway runs dead centre between the two stalls either side of it: on
// the line from the corner through the midpoint of the gap, starting where
// that line meets the loop.
const throughGap = (corner, a, b) => {
  const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  const ux = mid.x - corner.x;
  const uz = mid.z - corner.z;
  const inside = (t) => (corner.x + ux * t) ** 2 / LOOP.rx ** 2 + (corner.z + uz * t) ** 2 / LOOP.rz ** 2 < 1;
  let lo = 1; // at the gap: outside the loop
  let hi = 4; // far past it: inside
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (inside(m)) hi = m;
    else lo = m;
  }
  return { x: corner.x + ux * lo, z: corner.z + uz * lo };
};
const sidePath = (from, to, stop) => {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz) - stop;
  for (let d = 0.9; d < length; d += 0.9) {
    const t = d / Math.hypot(dx, dz);
    stones.push({
      x: from.x + dx * t + (sideRand() - 0.5) * 0.25,
      z: from.z + dz * t + (sideRand() - 0.5) * 0.25,
      s: 0.4 + sideRand() * 0.1,
    });
  }
};
// the zen lawn sits behind the gap between the 6th and 7th stalls, the twin
// behind the gap between the 3rd and 4th
sidePath(throughGap(ZEN, STALLS[5], STALLS[6]), ZEN, ZEN.r - 0.2);
sidePath(throughGap(TWIN, STALLS[2], STALLS[3]), TWIN, TWIN.r + 0.6);

// ---- scenery --------------------------------------------------------------

// Cherry trees between the stalls and in the corners, all outside the loop:
// inside it they'd sit between the camera and the stall you're facing.
const trees = [];
for (let i = 0; i < STALLS.length - 1; i++) {
  const theta = (STALLS[i].theta + STALLS[i + 1].theta) / 2;
  trees.push({
    x: (LOOP.rx + 4.6) * Math.sin(theta),
    z: (LOOP.rz + 4.6) * Math.cos(theta),
    s: 0.9 + rand() * 0.35,
  });
}
// The two trees in front of the zen lawn and the twin pavilion blocked the
// view walking up to them: they stand behind each, in the far corner, instead.
const BEHIND = { [-1]: { x: -18.1, z: -18.0 }, [1]: { x: 18.1, z: -18.0 } };
trees.forEach((t) => {
  if (t.z < -5 && Math.abs(t.x) > 10) Object.assign(t, BEHIND[Math.sign(t.x)]);
});
// The tree between the Car Lanes arcade and the Credit Card stall would crowd
// the soccer goal: it stands midway between the goal and the arcade.
trees.forEach((t) => {
  if (Math.abs(t.x) < 4 && t.z < -15) Object.assign(t, { x: 4.8, z: -15.8 });
});
// the two near corners keep a tree each
[[-16.5, 16.2], [16.5, 16.2]].forEach(([x, z]) => trees.push({ x, z, s: 1.15 }));
export const TREES = trees;

// Rock groups in the raked sand between the loop and the pond, each with
// rings raked around it.
export const ROCK_GROUPS = [deg(45), deg(135), deg(225), deg(315)].map((theta) => {
  const cx = 7.2 * Math.sin(theta);
  const cz = 7.6 * Math.cos(theta);
  const rocks = [0, 1, 2].map((k) => ({
    x: cx + (k === 0 ? 0 : (rand() - 0.5) * 1.6),
    z: cz + (k === 0 ? 0 : (rand() - 0.5) * 1.6),
    s: k === 0 ? 0.75 + rand() * 0.2 : 0.3 + rand() * 0.2,
    r: rand() * Math.PI,
  }));
  return { x: cx, z: cz, rocks };
});

// ---- experience: one rock group each --------------------------------------

// Each rock group in the sand tells part of my story, with a balloon that
// rises over it as you come near. From the gate: MGM on the near left,
// Arizona State University on the near right, Select Portfolio Servicing far
// right, Thapar Institute far left. Roles come from portfolioContentConfig; the
// degrees from the classic portfolio's sidebar.
const rolesAt = (org) =>
  config.mainContent.experience
    .filter((e) => e.headline.includes(org))
    .map((e) => ({
      title: e.headline.replace(new RegExp(`(,| at) ${org}.*$`), ''),
      duration: e.duration,
      description: e.description,
      link: e.link || null,
    }));
const yearsOf = (durations) => {
  const years = durations.join(' ').match(/\d{4}/g) || [];
  const start = Math.min(...years);
  const end = durations.some((d) => /present/i.test(d)) ? 'now' : Math.max(...years);
  return start === end ? `${start}` : `${start} \u2013 ${end}`;
};
const EXPERIENCE_AT = {
  [deg(315)]: {
    id: 'exp-mgm', kind: 'Experience', name: 'MGM Resorts International', short: ['MGM Resorts', 'International'],
    colors: { balloon: '#d4a943', board: '#1b1712', ink: '#e2bf62' }, emblem: 'lion',
    roles: rolesAt('MGM Resorts International'),
  },
  [deg(45)]: {
    id: 'exp-asu', kind: 'Studies', name: 'Arizona State University', short: ['Arizona State', 'University'],
    colors: { balloon: '#8c1d40', board: '#fdf6e3', ink: '#8c1d40' }, emblem: 'asu', topper: 'pitchfork',
    degree: 'MS in IT, 2020', roles: rolesAt('Arizona State University'),
  },
  [deg(135)]: {
    id: 'exp-sps', kind: 'Experience', name: 'Select Portfolio Servicing', short: ['Select Portfolio', 'Servicing'],
    colors: { balloon: '#2f6fd0', board: '#f6f7fb', ink: '#1f3f7a' }, emblem: 'sps',
    roles: rolesAt('Select Portfolio Servicing'),
  },
  [deg(225)]: {
    id: 'exp-thapar', kind: 'Studies', name: 'Thapar Institute', short: ['Thapar', 'Institute'],
    colors: { balloon: '#ffffff', glow: 0.5, board: '#f6f7fb', ink: '#9e1f17' }, emblem: 'ti',
    degree: 'BS in ECE, 2013 \u2013 2017', years: '2013 \u2013 2017', roles: [],
  },
};
ROCK_GROUPS.forEach((g) => {
  const theta = Math.atan2(g.x / 7.2, g.z / 7.6);
  const key = Object.keys(EXPERIENCE_AT).find((k) => Math.abs(Math.atan2(Math.sin(k - theta), Math.cos(k - theta))) < 0.1);
  const e = EXPERIENCE_AT[key];
  const out = { x: Math.sin(theta), z: Math.cos(theta) };
  Object.assign(g, e, {
    years: e.years || yearsOf(e.roles.map((r) => r.duration)),
    front: { x: g.x + out.x * 2.5, z: g.z + out.z * 2.5 },
  });
});
export const EXPERIENCE = ROCK_GROUPS;

// Stone rim round the pond.
export const POND_RIM = Array.from({ length: 34 }, (_, i) => {
  const a = (i / 34) * Math.PI * 2;
  return { x: Math.sin(a) * (POND.r + 0.15), z: Math.cos(a) * (POND.r + 0.15), s: 0.22 + rand() * 0.12, r: rand() * Math.PI };
}).filter((p) => Math.abs(p.z) > BRIDGE.halfWidth + 0.2); // leave the bridge ends open

// A soccer goal straight across the pond from the gate, its mouth turned to
// the garden.
export const GOAL = { x: 0, z: -15.0, width: 2.6, depth: 1.0, height: 1.25 };
GOAL.facing = Math.atan2(-GOAL.x, -GOAL.z); // toward the pond
// local (across, out of the mouth) to world; out < 0 is inside the net
GOAL.toWorld = (across, out) => ({
  x: GOAL.x + Math.cos(GOAL.facing) * across + Math.sin(GOAL.facing) * out,
  z: GOAL.z - Math.sin(GOAL.facing) * across + Math.cos(GOAL.facing) * out,
});
GOAL.toLocal = (x, z) => {
  const dx = x - GOAL.x;
  const dz = z - GOAL.z;
  return {
    across: dx * Math.cos(GOAL.facing) - dz * Math.sin(GOAL.facing),
    out: dx * Math.sin(GOAL.facing) + dz * Math.cos(GOAL.facing),
  };
};
GOAL.spot = GOAL.toWorld(0, 3.2); // where the ball comes back to after a goal

// Stone lanterns lining the inside of the loop and the gate path. None at the
// far end (168° and 192°): they would stand in front of the goal.
export const LANTERNS = [
  ...[12, 52, 128, 232, 308, 348].map((d) => loopPoint(deg(d), 1.3)),
  ...[-1, 1].map((side) => ({ x: side * 1.4, z: 14.6 })),
  ...ZEN.lanterns,
  ...TWIN.lanterns,
];

// ---- collisions -----------------------------------------------------------

const circles = [
  ...STALLS.map((s) => ({ x: s.x, z: s.z, r: STALL_RADIUS })),
  ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.35 })),
  ...ROCK_GROUPS.flatMap((g) => g.rocks.map((r) => ({ x: r.x, z: r.z, r: r.s * 0.95 }))),
  ...LANTERNS.map((l) => ({ x: l.x, z: l.z, r: 0.3 })),
  // the socials board: a row of circles along its whole width
  ...[-1.2, -0.6, 0, 0.6, 1.2].map((k) => ({
    x: SOCIALS_BOARD.x + Math.cos(SOCIALS_BOARD.facing) * k,
    z: SOCIALS_BOARD.z - Math.sin(SOCIALS_BOARD.facing) * k,
    r: 0.3,
  })),
  // the bonsai on its stand, and the twin pavilion's six posts and core
  { x: ZEN.bonsai.x, z: ZEN.bonsai.z, r: ZEN.bonsaiRadius },
  ...Array.from({ length: 6 }, (_, i) => {
    const a = TWIN.facing + Math.PI / 6 + (i * Math.PI) / 3;
    return { x: TWIN.x + Math.sin(a) * TWIN.r, z: TWIN.z + Math.cos(a) * TWIN.r, r: 0.18 };
  }),
  { x: TWIN.x, z: TWIN.z, r: 0.7 },
  // the goal: posts, and the net's back and sides as a chain of small circles
  ...[-1, 1].map((side) => ({ ...GOAL.toWorld((side * GOAL.width) / 2, 0), r: 0.08 })),
  ...Array.from({ length: 13 }, (_, i) => ({ ...GOAL.toWorld(-GOAL.width / 2 + (i * GOAL.width) / 12, -GOAL.depth), r: 0.1, soft: true })),
  ...[-1, 1].flatMap((side) =>
    Array.from({ length: 4 }, (_, i) => ({ ...GOAL.toWorld((side * GOAL.width) / 2, -((i + 1) * GOAL.depth) / 5), r: 0.1, soft: true }))
  ),
  // torii pillars
  { x: -2.1, z: 18.6, r: 0.3 },
  { x: 2.1, z: 18.6, r: 0.3 },
];

// every round obstacle, for things that bounce off them (the soccer ball)
export const COLLIDERS = circles;

export const onBridge = (x, z) => Math.abs(x) <= BRIDGE.halfLength && Math.abs(z) <= BRIDGE.halfWidth;

// Height of the walking surface: the bridge arches over the pond.
export const groundHeight = (x, z) => {
  if (!onBridge(x, z)) return 0;
  const t = x / BRIDGE.halfLength;
  return BRIDGE.height * (1 - t * t);
};

export const isBlocked = (x, z) => {
  if (Math.abs(x) > WALK_LIMIT || Math.abs(z) > WALK_LIMIT) return true;
  if (!onBridge(x, z) && Math.hypot(x - POND.x, z - POND.z) < POND.r + WALKER_RADIUS) return true;
  for (const c of circles) {
    const dx = x - c.x;
    const dz = z - c.z;
    const r = c.r + WALKER_RADIUS;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
};

// Everything the walker can walk up to, measured from its front (where the
// path is). The page shows a card for whichever is nearest within reach. The
// rocks are measured from their middle instead, past the raked rings to the
// edge of the path, so any side of them works: a `zone`, which wins over
// anything else while the walker is inside it.
export const POINTS_OF_INTEREST = [
  ...STALLS.map((st) => ({ id: st.id, x: st.x + Math.sin(st.facing) * 1.45, z: st.z + Math.cos(st.facing) * 1.45 })),
  // shorter reach, so its card doesn't cover the walking hint at the start
  { id: SOCIALS_BOARD.id, x: SOCIALS_BOARD.front.x, z: SOCIALS_BOARD.front.z, reach: 2.4 },
  // the whole lawn and a step around it, so you can sit from any side of the grass
  { id: ZEN.id, x: ZEN.x, z: ZEN.z, reach: ZEN.grassEdge + 0.7, zone: true },
  { id: TWIN.id, x: TWIN.front.x, z: TWIN.front.z, reach: 3.0 },
  ...ROCK_GROUPS.map((g) => ({ id: g.id, x: g.x, z: g.z, reach: 3.6, zone: true })),
];

// Where to walk first when the bonsai stands between the walker and the
// cushion: a spot beside the tree, on the walker's side. Null if the way is clear.
export const wayRoundBonsai = (from) => {
  const { bonsai, cushion } = ZEN;
  const clear = ZEN.bonsaiRadius + WALKER_RADIUS + 0.05;
  const dx = cushion.x - from.x;
  const dz = cushion.z - from.z;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return null;
  const t = Math.max(0, Math.min(1, ((bonsai.x - from.x) * dx + (bonsai.z - from.z) * dz) / lenSq));
  if (Math.hypot(from.x + dx * t - bonsai.x, from.z + dz * t - bonsai.z) >= clear) return null;
  // sideways from the line between tree and cushion
  const d = Math.hypot(cushion.x - bonsai.x, cushion.z - bonsai.z);
  const sx = (cushion.z - bonsai.z) / d;
  const sz = -(cushion.x - bonsai.x) / d;
  const side = (from.x - bonsai.x) * sx + (from.z - bonsai.z) * sz >= 0 ? 1 : -1;
  return { x: bonsai.x + sx * side * 1.4, z: bonsai.z + sz * side * 1.4 };
};

// The Car Lanes stall holds a playable cabinet instead of a counter.
export const ARCADE_STALL_ID = 'carLanes';
