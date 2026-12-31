export type TeamId = 'doomsday' | 'antman' | 'f4' | 'xmen';

export type HeroId =
  | 'doom'
  | 'thor'
  | 'cap'
  | 'spidey'
  | 'loki'
  | 'antman'
  | 'reed'
  | 'sue'
  | 'torch'
  | 'thing'
  | 'wolverine'
  | 'cyclops'
  | 'storm'
  | 'magneto';

export interface SkillDef {
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  name: string;
  desc: string;
  duration: number;
  impactTime?: number;
  shakePower: number;
  flashAlpha: number;
  sound: 'bolt' | 'shield' | 'slam' | 'flurry' | 'vortex' | 'ult' | 'shrink' | 'beam' | 'web' | 'flame' | 'metal' | 'storm';
}

export interface GearToggleDef {
  key: GearKey;
  label: string;
  defaultOn: boolean;
}

export type GearKey = 'stormbreaker' | 'shield' | 'mjolnir' | 'claws' | 'wingHelmet' | 'giantMode';

export interface HeroPalette {
  skyTop: string;
  skyHorizon: string;
  fog: string;
  floorTint: string;
  floorLine: string;
  fxCore: string;
  fxMain: string;
  fxDeep: string;
  fxAccent: string;
  rimLight: string;
  particleStyle: 'rune' | 'storm' | 'kinetic' | 'web' | 'timeline' | 'quantum' | 'elastic' | 'psionic' | 'flame' | 'stone' | 'claw' | 'optic' | 'tempest' | 'magnetic';
}

export interface HeroDef {
  id: HeroId;
  name: string;
  shortName: string;
  subtitle: string;
  team: TeamId;
  teamLabel: string;
  scaleBase: number;
  bulk: number; // width multiplier for R15 torso/limbs
  gear: GearToggleDef[];
  palette: HeroPalette;
  skills: [SkillDef, SkillDef, SkillDef, SkillDef, SkillDef, SkillDef];
}

export const TEAM_META: Record<TeamId | 'all', { label: string; accent: string }> = {
  all: { label: 'All Heroes (14)', accent: '#e2e8f0' },
  doomsday: { label: 'Doomsday', accent: '#38bdf8' },
  antman: { label: 'Ant-Man', accent: '#ef4444' },
  f4: { label: 'Fantastic Four', accent: '#60a5fa' },
  xmen: { label: 'X-Men', accent: '#facc15' },
};

export const HEROES: HeroDef[] = [
  {
    id: 'doom',
    name: 'Doctor Doom',
    shortName: 'Doom',
    subtitle: 'Lord of Latveria',
    team: 'doomsday',
    teamLabel: 'Doomsday',
    scaleBase: 1.0,
    bulk: 1.04,
    gear: [],
    palette: {
      skyTop: '#040a08',
      skyHorizon: '#0b2218',
      fog: '#081812',
      floorTint: '#0b1411',
      floorLine: '#16c970',
      fxCore: '#d8ffe8',
      fxMain: '#14ff86',
      fxDeep: '#006b3a',
      fxAccent: '#7affcb',
      rimLight: '#28ff9a',
      particleStyle: 'rune',
    },
    skills: [
      { tier: 1, label: 'T1 · Bolt', name: 'Latverian Bolt', desc: 'Snap-cast plasma spear with spiral lightning trail.', duration: 2.3, impactTime: 1.15, shakePower: 0.35, flashAlpha: 0.14, sound: 'bolt' },
      { tier: 2, label: 'T2 · Aegis', name: 'Mystic Hex Dome', desc: 'Geodesic Fresnel hex barrier & rotating floor sigil.', duration: 3.3, shakePower: 0.2, flashAlpha: 0.1, sound: 'shield' },
      { tier: 3, label: 'T3 · Dive', name: 'Footdive Judgment', desc: 'Mach reentry cone, shockwave fissures & rubble.', duration: 3.2, impactTime: 1.12, shakePower: 0.9, flashAlpha: 0.28, sound: 'slam' },
      { tier: 4, label: 'T4 · Cage', name: 'Sovereign Spearfall', desc: '6 sky-forged emerald spears form a rune prison.', duration: 3.3, impactTime: 0.65, shakePower: 0.55, flashAlpha: 0.18, sound: 'flurry' },
      { tier: 5, label: 'T5 · Storm', name: 'World Maelstrom', desc: '3-shell plasma hurricane, 8 bolts & flying rock.', duration: 4.5, shakePower: 0.35, flashAlpha: 0.12, sound: 'vortex' },
      { tier: 6, label: 'T6 · Ult', name: 'DOOMSDAY: Collapse', desc: 'Dark-core singularity erupts into 8 sky pillars.', duration: 5.6, impactTime: 2.2, shakePower: 1.25, flashAlpha: 0.38, sound: 'ult' },
    ],
  },
  {
    id: 'thor',
    name: 'Thor',
    shortName: 'Thor',
    subtitle: 'God of Thunder',
    team: 'doomsday',
    teamLabel: 'Doomsday',
    scaleBase: 1.04,
    bulk: 1.08,
    gear: [
      { key: 'stormbreaker', label: 'Stormbreaker', defaultOn: true },
      { key: 'wingHelmet', label: 'Winged Helm', defaultOn: true },
    ],
    palette: {
      skyTop: '#040914',
      skyHorizon: '#0d233d',
      fog: '#09182c',
      floorTint: '#0b121c',
      floorLine: '#38bdf8',
      fxCore: '#f0faff',
      fxMain: '#38bdf8',
      fxDeep: '#0369a1',
      fxAccent: '#fde047',
      rimLight: '#7dd3fc',
      particleStyle: 'storm',
    },
    skills: [
      { tier: 1, label: 'T1 · Arc', name: 'Odinforce Arc', desc: '3-forked sky-blue thunder jolt from Stormbreaker.', duration: 2.2, impactTime: 0.72, shakePower: 0.42, flashAlpha: 0.18, sound: 'storm' },
      { tier: 2, label: 'T2 · Ward', name: 'Stormguard Aegis', desc: 'Orbiting Stormbreaker rings & electric vortex dome.', duration: 3.2, shakePower: 0.25, flashAlpha: 0.12, sound: 'shield' },
      { tier: 3, label: 'T3 · Dive', name: 'Bifrost Dive Slam', desc: 'Rainbow Bifrost descent crashing into thunder shock.', duration: 3.2, impactTime: 1.12, shakePower: 0.95, flashAlpha: 0.32, sound: 'slam' },
      { tier: 4, label: 'T4 · Throw', name: 'Stormbreaker Throw', desc: 'Flings spinning axe with plasma comet trail & return.', duration: 3.1, impactTime: 1.2, shakePower: 0.52, flashAlpha: 0.18, sound: 'flurry' },
      { tier: 5, label: 'T5 · Ascent', name: 'Tempest Ascent', desc: 'Levitates wearing lightning crown inside twin cyclone.', duration: 4.4, shakePower: 0.4, flashAlpha: 0.16, sound: 'storm' },
      { tier: 6, label: 'T6 · Ult', name: 'BIFROST: Cataclysm', desc: 'Colossal prism sky pillar & golden-blue storm dome.', duration: 5.5, impactTime: 2.2, shakePower: 1.3, flashAlpha: 0.42, sound: 'ult' },
    ],
  },
  {
    id: 'cap',
    name: 'Captain America',
    shortName: 'Cap',
    subtitle: 'Worthy Sentinel',
    team: 'doomsday',
    teamLabel: 'Doomsday',
    scaleBase: 1.0,
    bulk: 1.02,
    gear: [
      { key: 'shield', label: 'Shield', defaultOn: true },
      { key: 'mjolnir', label: 'Mjolnir', defaultOn: false },
    ],
    palette: {
      skyTop: '#060a16',
      skyHorizon: '#102040',
      fog: '#0a1428',
      floorTint: '#0c111a',
      floorLine: '#60a5fa',
      fxCore: '#f8fbff',
      fxMain: '#60a5fa',
      fxDeep: '#1d4ed8',
      fxAccent: '#ef4444',
      rimLight: '#93c5fd',
      particleStyle: 'kinetic',
    },
    skills: [
      { tier: 1, label: 'T1 · Throw', name: 'Ricochet Throw', desc: 'Hurls Vibranium shield in curving triple-bounce arc.', duration: 2.4, impactTime: 1.0, shakePower: 0.32, flashAlpha: 0.1, sound: 'metal' },
      { tier: 2, label: 'T2 · Guard', name: 'Unbreakable Guard', desc: 'Braced kneeling stance with kinetic ripple barrier.', duration: 3.1, shakePower: 0.2, flashAlpha: 0.08, sound: 'shield' },
      { tier: 3, label: 'T3 · Slam', name: 'Heroic Shield Slam', desc: 'Aerial somersault crashing shield-edge into crater.', duration: 3.1, impactTime: 1.12, shakePower: 0.85, flashAlpha: 0.25, sound: 'slam' },
      { tier: 4, label: 'T4 · Combo', name: 'Star-Spangled Combo', desc: 'Twin red-white-blue kinetic bash arcs & spark spray.', duration: 3.0, impactTime: 0.9, shakePower: 0.45, flashAlpha: 0.15, sound: 'flurry' },
      { tier: 5, label: 'T5 · Rally', name: 'Avengers Rally', desc: 'Beacon command pillar & pulsing star shock rings.', duration: 4.2, shakePower: 0.28, flashAlpha: 0.14, sound: 'vortex' },
      { tier: 6, label: 'T6 · Ult', name: 'WORTHY: Mjolnir Call', desc: 'Summons Mjolnir lightning strike & dual shockwave.', duration: 5.5, impactTime: 2.2, shakePower: 1.25, flashAlpha: 0.4, sound: 'ult' },
    ],
  },
  {
    id: 'spidey',
    name: 'Spider-Man',
    shortName: 'Spidey',
    subtitle: 'Advanced Iron-Spider',
    team: 'doomsday',
    teamLabel: 'Doomsday',
    scaleBase: 0.96,
    bulk: 0.88,
    gear: [],
    palette: {
      skyTop: '#0d060b',
      skyHorizon: '#2a0f1f',
      fog: '#180912',
      floorTint: '#140c10',
      floorLine: '#f43f5e',
      fxCore: '#fff8ee',
      fxMain: '#f43f5e',
      fxDeep: '#881337',
      fxAccent: '#38bdf8',
      rimLight: '#fb7185',
      particleStyle: 'web',
    },
    skills: [
      { tier: 1, label: 'T1 · Thwip', name: 'Twin Web Shot', desc: 'Fires braided bio-web cables into splat burst.', duration: 2.1, impactTime: 0.85, shakePower: 0.22, flashAlpha: 0.08, sound: 'web' },
      { tier: 2, label: 'T2 · Sense', name: 'Spider-Sense Ring', desc: 'Crouched reflex pose with pulsing zigzag radar rings.', duration: 3.0, shakePower: 0.12, flashAlpha: 0.06, sound: 'shield' },
      { tier: 3, label: 'T3 · Dive', name: 'Slingshot Dive', desc: 'Dual web-anchored slingshot crash into web crater.', duration: 3.0, impactTime: 1.12, shakePower: 0.78, flashAlpha: 0.22, sound: 'slam' },
      { tier: 4, label: 'T4 · Waldo', name: 'Iron-Spider Flurry', desc: '4 articulated gold waldo legs slash crossing arcs.', duration: 3.2, impactTime: 1.0, shakePower: 0.5, flashAlpha: 0.16, sound: 'flurry' },
      { tier: 5, label: 'T5 · Spin', name: 'Web-Zip Cyclone', desc: 'Acrobatic spin throwing 8 radial web-energy cables.', duration: 4.1, shakePower: 0.3, flashAlpha: 0.12, sound: 'web' },
      { tier: 6, label: 'T6 · Ult', name: 'MAXIMUM SPIDER', desc: 'Hyper-speed crimson/cyan ricochet dash blitz.', duration: 5.2, impactTime: 2.2, shakePower: 1.1, flashAlpha: 0.34, sound: 'ult' },
    ],
  },
  {
    id: 'loki',
    name: 'Loki',
    shortName: 'Loki',
    subtitle: 'God of Stories',
    team: 'doomsday',
    teamLabel: 'Doomsday',
    scaleBase: 1.0,
    bulk: 0.94,
    gear: [],
    palette: {
      skyTop: '#050c07',
      skyHorizon: '#102916',
      fog: '#091a0f',
      floorTint: '#0b140e',
      floorLine: '#eab308',
      fxCore: '#fff9d6',
      fxMain: '#34d399',
      fxDeep: '#065f46',
      fxAccent: '#facc15',
      rimLight: '#fde047',
      particleStyle: 'timeline',
    },
    skills: [
      { tier: 1, label: 'T1 · Blade', name: 'Timeline Daggers', desc: 'Conjures 3 emerald-gold rune blades with slip trails.', duration: 2.3, impactTime: 0.9, shakePower: 0.25, flashAlpha: 0.12, sound: 'bolt' },
      { tier: 2, label: 'T2 · Clone', name: 'Mirror Illusion', desc: 'Spawns shimmering decoy silhouettes & clockwork sigil.', duration: 3.4, shakePower: 0.15, flashAlpha: 0.1, sound: 'shield' },
      { tier: 3, label: 'T3 · Slip', name: 'Temporal Drop', desc: 'TVA time-slip plunge expanding a golden clock dial.', duration: 3.1, impactTime: 1.12, shakePower: 0.72, flashAlpha: 0.22, sound: 'slam' },
      { tier: 4, label: 'T4 · Lash', name: 'Yggdrasil Lash', desc: '6 braided gold-emerald timeline ribbons whip outward.', duration: 3.2, impactTime: 0.8, shakePower: 0.42, flashAlpha: 0.14, sound: 'flurry' },
      { tier: 5, label: 'T5 · Weave', name: 'Weave of Realities', desc: 'Levitates braiding 12 luminous multiverse strands.', duration: 4.5, shakePower: 0.3, flashAlpha: 0.14, sound: 'vortex' },
      { tier: 6, label: 'T6 · Ult', name: 'GLORIOUS PURPOSE', desc: 'Temporal throne halo & towering Yggdrasil World-Tree.', duration: 5.7, impactTime: 2.2, shakePower: 1.15, flashAlpha: 0.36, sound: 'ult' },
    ],
  },
  // ---------- ANT-MAN ----------
  {
    id: 'antman',
    name: 'Ant-Man',
    shortName: 'Ant-Man',
    subtitle: 'Quantum Size-Shifter',
    team: 'antman',
    teamLabel: 'Ant-Man',
    scaleBase: 0.98,
    bulk: 0.96,
    gear: [{ key: 'giantMode', label: 'Giant Form', defaultOn: false }],
    palette: {
      skyTop: '#0e0508',
      skyHorizon: '#2a0f18',
      fog: '#16080d',
      floorTint: '#140b0e',
      floorLine: '#ef4444',
      fxCore: '#fff1f2',
      fxMain: '#ef4444',
      fxDeep: '#7f1d1d',
      fxAccent: '#38bdf8',
      rimLight: '#f87171',
      particleStyle: 'quantum',
    },
    skills: [
      { tier: 1, label: 'T1 · Disc', name: 'Pym Disc Toss', desc: 'Launches red shrink & blue grow particle discs.', duration: 2.3, impactTime: 0.95, shakePower: 0.25, flashAlpha: 0.12, sound: 'shrink' },
      { tier: 2, label: 'T2 · Shrink', name: 'Subatomic Dodge', desc: 'Shrinks down with quantum ghost rings & zips around.', duration: 3.2, shakePower: 0.15, flashAlpha: 0.14, sound: 'shrink' },
      { tier: 3, label: 'T3 · Drop', name: 'Atomic Uppercut', desc: 'Shrinks low, rockets upward growing mid-strike.', duration: 3.1, impactTime: 1.12, shakePower: 0.75, flashAlpha: 0.22, sound: 'slam' },
      { tier: 4, label: 'T4 · Swarm', name: 'Ant-thony Swarm', desc: 'Summons orbiting squadron of cyber-controlled ants.', duration: 3.4, shakePower: 0.25, flashAlpha: 0.1, sound: 'flurry' },
      { tier: 5, label: 'T5 · Realm', name: 'Quantum Tunnel', desc: 'Opens spiraling crimson-cyan Quantum Realm portal.', duration: 4.4, shakePower: 0.42, flashAlpha: 0.18, sound: 'vortex' },
      { tier: 6, label: 'T6 · Ult', name: 'GIANT-MAN STOMP', desc: 'Expands to colossal height & shakes the arena floor.', duration: 5.4, impactTime: 2.2, shakePower: 1.35, flashAlpha: 0.36, sound: 'ult' },
    ],
  },
  // ---------- FANTASTIC FOUR ----------
  {
    id: 'reed',
    name: 'Mister Fantastic',
    shortName: 'Mr. F',
    subtitle: 'Elastic Genius · F4',
    team: 'f4',
    teamLabel: 'Fantastic Four',
    scaleBase: 1.0,
    bulk: 0.92,
    gear: [],
    palette: {
      skyTop: '#040a18',
      skyHorizon: '#0d2650',
      fog: '#081834',
      floorTint: '#0b1220',
      floorLine: '#38bdf8',
      fxCore: '#f0f9ff',
      fxMain: '#3b82f6',
      fxDeep: '#1e3a8a',
      fxAccent: '#e2e8f0',
      rimLight: '#60a5fa',
      particleStyle: 'elastic',
    },
    skills: [
      { tier: 1, label: 'T1 · Reach', name: 'Elastic Jab', desc: 'Hyper-extends coiled forearm punch with shock rings.', duration: 2.2, impactTime: 0.65, shakePower: 0.32, flashAlpha: 0.1, sound: 'web' },
      { tier: 2, label: 'T2 · Coil', name: 'Kinetic Spring Dome', desc: 'Torsional blue coil rings rebound incoming energy.', duration: 3.1, shakePower: 0.18, flashAlpha: 0.08, sound: 'shield' },
      { tier: 3, label: 'T3 · Slam', name: 'Mega-Fist Drop', desc: 'Ballooned giant fists crash forward in blue crater.', duration: 3.1, impactTime: 1.12, shakePower: 0.82, flashAlpha: 0.22, sound: 'slam' },
      { tier: 4, label: 'T4 · Whip', name: 'Elastic Whip Barrage', desc: 'Twin sweeping ribbon arcs spiral around the arena.', duration: 3.2, shakePower: 0.38, flashAlpha: 0.12, sound: 'flurry' },
      { tier: 5, label: 'T5 · Scan', name: 'Bridge Blueprint', desc: 'Holographic orbital matrix rings & lattice prism.', duration: 4.3, shakePower: 0.2, flashAlpha: 0.12, sound: 'vortex' },
      { tier: 6, label: 'T6 · Ult', name: 'FANTASTIC CONVERGE', desc: 'Giant elastic vortex & expanding white-blue F4 crest.', duration: 5.3, impactTime: 2.2, shakePower: 1.05, flashAlpha: 0.32, sound: 'ult' },
    ],
  },
  {
    id: 'sue',
    name: 'Invisible Woman',
    shortName: 'Sue Storm',
    subtitle: 'Force-Field Sovereign · F4',
    team: 'f4',
    teamLabel: 'Fantastic Four',
    scaleBase: 0.96,
    bulk: 0.84,
    gear: [],
    palette: {
      skyTop: '#050b1a',
      skyHorizon: '#14305a',
      fog: '#0b1c38',
      floorTint: '#0b1322',
      floorLine: '#7dd3fc',
      fxCore: '#ffffff',
      fxMain: '#7dd3fc',
      fxDeep: '#0284c7',
      fxAccent: '#c4b5fd',
      rimLight: '#bae6fd',
      particleStyle: 'psionic',
    },
    skills: [
      { tier: 1, label: 'T1 · Pulse', name: 'Force Disc Volley', desc: 'Launches 3 razor-sharp pearlescent psionic discs.', duration: 2.2, impactTime: 0.8, shakePower: 0.25, flashAlpha: 0.12, sound: 'bolt' },
      { tier: 2, label: 'T2 · Vanish', name: 'Phase Cloak', desc: 'Turns translucent while shimmering rings orbit tightly.', duration: 3.3, shakePower: 0.08, flashAlpha: 0.1, sound: 'shield' },
      { tier: 3, label: 'T3 · Crush', name: 'Psionic Cage Drop', desc: 'Compresses a glowing hex prism box onto the ground.', duration: 3.1, impactTime: 1.12, shakePower: 0.72, flashAlpha: 0.22, sound: 'slam' },
      { tier: 4, label: 'T4 · Bastion', name: 'Aegis Barrier Wall', desc: 'Layered crystalline Fresnel hex shields spin outward.', duration: 3.3, shakePower: 0.28, flashAlpha: 0.14, sound: 'shield' },
      { tier: 5, label: 'T5 · Sphere', name: 'Refractive Orbit', desc: 'Levitates inside nested prismatic violet-cyan globes.', duration: 4.3, shakePower: 0.24, flashAlpha: 0.14, sound: 'vortex' },
      { tier: 6, label: 'T6 · Ult', name: 'SUPERNOVA BUBBLE', desc: 'Expands monumental hex cathedral & refracts sky beam.', duration: 5.4, impactTime: 2.2, shakePower: 1.12, flashAlpha: 0.36, sound: 'ult' },
    ],
  },
  {
    id: 'torch',
    name: 'Human Torch',
    shortName: 'Torch',
    subtitle: 'Supernova Striker · F4',
    team: 'f4',
    teamLabel: 'Fantastic Four',
    scaleBase: 0.99,
    bulk: 0.94,
    gear: [],
    palette: {
      skyTop: '#140603',
      skyHorizon: '#3c1406',
      fog: '#210b04',
      floorTint: '#160b07',
      floorLine: '#f97316',
      fxCore: '#fff9c4',
      fxMain: '#ff6b00',
      fxDeep: '#9a1b06',
      fxAccent: '#facc15',
      rimLight: '#fb923c',
      particleStyle: 'flame',
    },
    skills: [
      { tier: 1, label: 'T1 · Blast', name: 'Solar Fireball', desc: 'Hurls spiraling incandescent plasma sphere & embers.', duration: 2.2, impactTime: 0.95, shakePower: 0.35, flashAlpha: 0.16, sound: 'flame' },
      { tier: 2, label: 'T2 · Flare', name: 'Flame On Aura', desc: 'Blazing fire ring pillar & rising convection sparks.', duration: 3.1, shakePower: 0.22, flashAlpha: 0.14, sound: 'flame' },
      { tier: 3, label: 'T3 · Meteor', name: 'Meteor Reentry', desc: 'Soars skyward trailing comet fire into magma crater.', duration: 3.1, impactTime: 1.12, shakePower: 0.92, flashAlpha: 0.3, sound: 'slam' },
      { tier: 4, label: 'T4 · Helix', name: 'Double Flame Whip', desc: 'Twin roaring golden-orange fire ribbons orbit swiftly.', duration: 3.2, shakePower: 0.4, flashAlpha: 0.16, sound: 'flame' },
      { tier: 5, label: 'T5 · Column', name: 'Firestorm Tornado', desc: 'Lifts off inside a 3-layer scorching flame cyclone.', duration: 4.4, shakePower: 0.45, flashAlpha: 0.18, sound: 'vortex' },
      { tier: 6, label: 'T6 · Ult', name: 'SUPERNOVA IGNITE', desc: 'Blinding white-gold star core detonating fiery sky.', duration: 5.5, impactTime: 2.2, shakePower: 1.32, flashAlpha: 0.44, sound: 'ult' },
    ],
  },
  {
    id: 'thing',
    name: 'The Thing',
    shortName: 'Thing',
    subtitle: 'Ever-Lovin’ Titan · F4',
    team: 'f4',
    teamLabel: 'Fantastic Four',
    scaleBase: 1.14,
    bulk: 1.36,
    gear: [],
    palette: {
      skyTop: '#120a05',
      skyHorizon: '#352010',
      fog: '#1e1209',
      floorTint: '#16100b',
      floorLine: '#ea580c',
      fxCore: '#ffedd5',
      fxMain: '#f97316',
      fxDeep: '#7c2d12',
      fxAccent: '#fbbf24',
      rimLight: '#fb923c',
      particleStyle: 'stone',
    },
    skills: [
      { tier: 1, label: 'T1 · Smash', name: 'Haymaker Punch', desc: 'Earth-splitting straight sending flying stone cone.', duration: 2.2, impactTime: 0.65, shakePower: 0.6, flashAlpha: 0.12, sound: 'slam' },
      { tier: 2, label: 'T2 · Brace', name: 'Unstoppable Hide', desc: 'Ground-stomping roar forming jagged rock armor ring.', duration: 3.0, shakePower: 0.35, flashAlpha: 0.08, sound: 'shield' },
      { tier: 3, label: 'T3 · Leap', name: 'Clobberin’ Slam', desc: 'Heavy double-fist plunge erupting giant stone spikes.', duration: 3.2, impactTime: 1.12, shakePower: 1.1, flashAlpha: 0.24, sound: 'slam' },
      { tier: 4, label: 'T4 · Clap', name: 'Thunderclap Quake', desc: 'Dual palm shockwave shattering forward rubble cone.', duration: 3.0, impactTime: 0.72, shakePower: 0.85, flashAlpha: 0.2, sound: 'slam' },
      { tier: 5, label: 'T5 · Fault', name: 'Tectonic Upheaval', desc: 'Leaps & pounds repeatedly raising monolithic ring.', duration: 4.3, shakePower: 0.55, flashAlpha: 0.16, sound: 'vortex' },
      { tier: 6, label: 'T6 · Ult', name: 'IT’S CLOBBERIN’ TIME', desc: 'Colossal seismic fissure dome & 8 rock pillars.', duration: 5.4, impactTime: 2.2, shakePower: 1.4, flashAlpha: 0.34, sound: 'ult' },
    ],
  },
  // ---------- X-MEN ----------
  {
    id: 'wolverine',
    name: 'Wolverine',
    shortName: 'Wolverine',
    subtitle: 'Weapon X Berserker · X-Men',
    team: 'xmen',
    teamLabel: 'X-Men',
    scaleBase: 0.94,
    bulk: 1.06,
    gear: [{ key: 'claws', label: 'Claws', defaultOn: true }],
    palette: {
      skyTop: '#0d0b04',
      skyHorizon: '#2a2208',
      fog: '#181306',
      floorTint: '#14120a',
      floorLine: '#facc15',
      fxCore: '#ffffff',
      fxMain: '#facc15',
      fxDeep: '#991b1b',
      fxAccent: '#ef4444',
      rimLight: '#fde047',
      particleStyle: 'claw',
    },
    skills: [
      { tier: 1, label: 'T1 · Slash', name: 'Triple Claw Swipe', desc: 'Razor adamantium arc leaving three glowing cuts.', duration: 2.0, impactTime: 0.58, shakePower: 0.38, flashAlpha: 0.14, sound: 'metal' },
      { tier: 2, label: 'T2 · Rage', name: 'Healing Factor', desc: 'Low snarling stance radiating golden regeneration ring.', duration: 3.0, shakePower: 0.2, flashAlpha: 0.1, sound: 'shield' },
      { tier: 3, label: 'T3 · Pounce', name: 'Feral Dive Cross', desc: 'Savage airborne leap ending in giant glowing X-slash.', duration: 3.0, impactTime: 1.12, shakePower: 0.88, flashAlpha: 0.24, sound: 'slam' },
      { tier: 4, label: 'T4 · Drill', name: 'Tornado Claw', desc: 'High-speed spinning silver-gold blade flurry.', duration: 3.1, shakePower: 0.52, flashAlpha: 0.16, sound: 'flurry' },
      { tier: 5, label: 'T5 · Berserk', name: 'Berserker Barrage', desc: 'Crimson fury aura with 8 crisscrossing adamantium arcs.', duration: 4.1, shakePower: 0.45, flashAlpha: 0.16, sound: 'metal' },
      { tier: 6, label: 'T6 · Ult', name: 'WEAPON X: Final Cut', desc: 'Massive blazing gold-red X-rift shattering the floor.', duration: 5.2, impactTime: 2.2, shakePower: 1.25, flashAlpha: 0.38, sound: 'ult' },
    ],
  },
  {
    id: 'cyclops',
    name: 'Cyclops',
    shortName: 'Cyclops',
    subtitle: 'Field Leader · X-Men',
    team: 'xmen',
    teamLabel: 'X-Men',
    scaleBase: 1.0,
    bulk: 0.98,
    gear: [],
    palette: {
      skyTop: '#120508',
      skyHorizon: '#350a14',
      fog: '#1e060c',
      floorTint: '#140b0e',
      floorLine: '#ef4444',
      fxCore: '#fff1f2',
      fxMain: '#ff1744',
      fxDeep: '#7f1d1d',
      fxAccent: '#facc15',
      rimLight: '#ff4569',
      particleStyle: 'optic',
    },
    skills: [
      { tier: 1, label: 'T1 · Beam', name: 'Optic Pulse', desc: 'Focused ruby-quartz beam with concentric recoil rings.', duration: 2.2, impactTime: 0.5, shakePower: 0.36, flashAlpha: 0.18, sound: 'beam' },
      { tier: 2, label: 'T2 · Brace', name: 'Tactical Sweep', desc: 'Low braced stance sweeping visor arc across the arena.', duration: 3.1, shakePower: 0.25, flashAlpha: 0.14, sound: 'beam' },
      { tier: 3, label: 'T3 · Jump', name: 'Ricochet Drop Beam', desc: 'Airborne flip firing downward ruby crater blast.', duration: 3.1, impactTime: 1.12, shakePower: 0.86, flashAlpha: 0.28, sound: 'slam' },
      { tier: 4, label: 'T4 · Split', name: 'Prism Bank-Shot', desc: 'Triple-bouncing ruby laser ribbons ricocheting wide.', duration: 3.2, shakePower: 0.42, flashAlpha: 0.16, sound: 'beam' },
      { tier: 5, label: 'T5 · Over', name: 'Visor Overload', desc: 'Massive widened concussive beam pushing heat rings.', duration: 4.3, shakePower: 0.58, flashAlpha: 0.22, sound: 'beam' },
      { tier: 6, label: 'T6 · Ult', name: 'BEHOLD: Mega Optic', desc: 'Sky-splitting ruby torrent & blinding aperture rings.', duration: 5.4, impactTime: 2.2, shakePower: 1.32, flashAlpha: 0.42, sound: 'ult' },
    ],
  },
  {
    id: 'storm',
    name: 'Storm',
    shortName: 'Storm',
    subtitle: 'Weather Goddess · X-Men',
    team: 'xmen',
    teamLabel: 'X-Men',
    scaleBase: 0.98,
    bulk: 0.88,
    gear: [],
    palette: {
      skyTop: '#050814',
      skyHorizon: '#162447',
      fog: '#0c152b',
      floorTint: '#0b1019',
      floorLine: '#bae6fd',
      fxCore: '#ffffff',
      fxMain: '#e0f2fe',
      fxDeep: '#334155',
      fxAccent: '#facc15',
      rimLight: '#e0f2fe',
      particleStyle: 'tempest',
    },
    skills: [
      { tier: 1, label: 'T1 · Bolt', name: 'White Lightning', desc: 'Crisp vertical sky-to-ground golden-white bolt strike.', duration: 2.2, impactTime: 0.65, shakePower: 0.45, flashAlpha: 0.22, sound: 'storm' },
      { tier: 2, label: 'T2 · Gale', name: 'Cyclone Ward', desc: 'Swirling wind-tunnel rings lifting drifting ice shards.', duration: 3.2, shakePower: 0.2, flashAlpha: 0.1, sound: 'vortex' },
      { tier: 3, label: 'T3 · Hail', name: 'Hailstorm Drop', desc: 'Descends on lightning ribbon triggering blizzard blast.', duration: 3.2, impactTime: 1.12, shakePower: 0.82, flashAlpha: 0.26, sound: 'slam' },
      { tier: 4, label: 'T4 · Chain', name: 'Atmospheric Arcs', desc: '6 orbiting storm arcs connect sky cloud ring to floor.', duration: 3.3, shakePower: 0.4, flashAlpha: 0.16, sound: 'storm' },
      { tier: 5, label: 'T5 · Eye', name: 'Eye of the Hurricane', desc: 'Ascends inside towering multi-shell gale & cloud ring.', duration: 4.5, shakePower: 0.42, flashAlpha: 0.14, sound: 'vortex' },
      { tier: 6, label: 'T6 · Ult', name: 'OMEGA: Tempest Wrath', desc: 'Sky dome blacks out, 10 bolts & blizzard crown erupt.', duration: 5.6, impactTime: 2.2, shakePower: 1.28, flashAlpha: 0.42, sound: 'ult' },
    ],
  },
  {
    id: 'magneto',
    name: 'Magneto',
    shortName: 'Magneto',
    subtitle: 'Master of Magnetism · X-Men',
    team: 'xmen',
    teamLabel: 'X-Men',
    scaleBase: 1.02,
    bulk: 1.02,
    gear: [],
    palette: {
      skyTop: '#120514',
      skyHorizon: '#2f1030',
      fog: '#19081b',
      floorTint: '#140b16',
      floorLine: '#c084fc',
      fxCore: '#faf5ff',
      fxMain: '#a855f7',
      fxDeep: '#581c87',
      fxAccent: '#ef4444',
      rimLight: '#e879f9',
      particleStyle: 'magnetic',
    },
    skills: [
      { tier: 1, label: 'T1 · Spike', name: 'Ferrous Shrapnel', desc: 'Fires orbiting metallic chrome spears with violet trail.', duration: 2.2, impactTime: 0.85, shakePower: 0.34, flashAlpha: 0.14, sound: 'metal' },
      { tier: 2, label: 'T2 · Polar', name: 'Magnetic Dome', desc: 'Polar torus rings & violet geodesic field shield.', duration: 3.3, shakePower: 0.22, flashAlpha: 0.12, sound: 'shield' },
      { tier: 3, label: 'T3 · Crush', name: 'Polar Crush Drop', desc: 'Slams hovering steel girders down in a magnetic ring.', duration: 3.2, impactTime: 1.12, shakePower: 0.94, flashAlpha: 0.26, sound: 'slam' },
      { tier: 4, label: 'T4 · Orbit', name: 'Steel Sentinel Ring', desc: 'Spins 6 massive metallic beams & orbs into razor wall.', duration: 3.4, shakePower: 0.4, flashAlpha: 0.14, sound: 'metal' },
      { tier: 5, label: 'T5 · Flux', name: 'EMP Polarity Storm', desc: 'Levitates inverting violet/crimson flux torus & bolts.', duration: 4.4, shakePower: 0.48, flashAlpha: 0.2, sound: 'vortex' },
      { tier: 6, label: 'T6 · Ult', name: 'ASTEROID M: Collapse', desc: 'Massive orbiting metal citadel implodes & blasts out.', duration: 5.7, impactTime: 2.2, shakePower: 1.35, flashAlpha: 0.4, sound: 'ult' },
    ],
  },
];

export const HERO_MAP: Record<HeroId, HeroDef> = Object.fromEntries(
  HEROES.map((h) => [h.id, h])
) as Record<HeroId, HeroDef>;

export function getHeroesByTeam(team: TeamId | 'all'): HeroDef[] {
  if (team === 'all') return HEROES;
  return HEROES.filter((h) => h.team === team);
}

export function getDefaultGear(): Record<GearKey, boolean> {
  return {
    stormbreaker: true,
    shield: true,
    mjolnir: false,
    claws: true,
    wingHelmet: true,
    giantMode: false,
  };
}
