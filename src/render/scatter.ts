import { woodlandAffinity, terrainCell } from '../sim/terrainAdvantages';
// Scatters map-specific low-poly vegetation and rocks on valid terrain.
// Placement is seed-deterministic and uses broad density fields so trees form
// readable groves with open combat lanes instead of an even wallpaper.
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Material,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../sim/noise';
import { isDesertKind, sampleHeight, type Heightfield } from '../sim/heightfield';
import type { InstancedMeshRegistry, InstanceTransform } from './instancing';
import type { MacroTintMap } from './textures';

const MAX_GROUND_TUFTS = 6000;
const BUILDING_CONTACT_RESERVE = 512;
export const CRUSHED_VEGETATION_HOLD_SECONDS = 10;
export const CRUSHED_VEGETATION_FADE_SECONDS = 5;

interface ScatterOptions {
  macroTint?: MacroTintMap;
  groundRealism?: boolean;
  enableGroundClutter?: boolean;
}

interface ContactEntity {
  destroyed?: unknown;
  building?: unknown;
  transform: { x: number; z: number };
  collider?: { radius: number };
}

interface ContactTransform { x: number; y: number; z: number; radius: number }

function paint(geom: BufferGeometry, color: Color): BufferGeometry {
  const out = geom.index ? geom.toNonIndexed() : geom;
  const count = out.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  out.setAttribute('color', new BufferAttribute(colors, 3));
  return out;
}

function pineGeometry(style: Heightfield['kind'] = 'highlands'): BufferGeometry {
  if (style === 'highlands') {
    const trunk = paint(new CylinderGeometry(0.14, 0.22, 2.15, 6).translate(0, 1.08, 0), new Color('#6b4a2f'));
    const c1 = paint(new ConeGeometry(2.15, 1.55, 7).translate(0, 2.65, 0), new Color('#3a5a38'));
    const c2 = paint(new ConeGeometry(1.55, 1.22, 7).translate(0, 3.45, 0), new Color('#476846'));
    const c3 = paint(new ConeGeometry(0.82, 1.05, 7).translate(0, 4.2, 0), new Color('#547854'));
    return mergeGeometries([trunk, c1, c2, c3]);
  }
  const trunk = paint(new CylinderGeometry(0.16, 0.24, 1.6, 6).translate(0, 0.8, 0), new Color('#6b4a2f'));
  const c1Color = style === 'frostbite-pass' ? '#7f9490' : '#50683c';
  const c2Color = style === 'frostbite-pass' ? '#b7c9c5' : '#617747';
  const c3Color = style === 'frostbite-pass' ? '#d8e6e3' : '#748457';
  const c1 = paint(new ConeGeometry(1.5, 2.4, 7).translate(0, 2.4, 0), new Color(c1Color));
  const c2 = paint(new ConeGeometry(1.1, 2.0, 7).translate(0, 3.8, 0), new Color(c2Color));
  const c3 = paint(new ConeGeometry(0.7, 1.6, 7).translate(0, 5.0, 0), new Color(c3Color));
  return mergeGeometries([trunk, c1, c2, c3]);
}

function spruceGeometry(style: Heightfield['kind'] = 'highlands'): BufferGeometry {
  const trunk = paint(new CylinderGeometry(0.14, 0.22, 2.1, 6).translate(0, 1.05, 0), new Color('#60432f'));
  const highland = style === 'highlands';
  const colors = style === 'frostbite-pass'
    ? ['#617b76', '#78928c', '#a7bab5', '#d5e0dc']
    : highland
      ? ['#35553a', '#406244', '#4a6e4c', '#567a58']
      : ['#244d32', '#285c36', '#316b3d', '#3b7945'];
  const wide = highland ? 1.18 : 1;
  const layers = [
    paint(new ConeGeometry(1.42 * wide, highland ? 1.95 : 2.3, 7).translate(0, 2.5, 0), new Color(colors[0])),
    paint(new ConeGeometry(1.15 * wide, highland ? 1.92 : 2.15, 7).translate(0, 3.7, 0), new Color(colors[1])),
    paint(new ConeGeometry(0.86 * wide, highland ? 1.8 : 1.95, 7).translate(0, 4.85, 0), new Color(colors[2])),
    paint(new ConeGeometry(0.55 * wide, 1.55, 7).translate(0, 5.85, 0), new Color(colors[3])),
  ];
  return mergeGeometries([trunk, ...layers]);
}

function broadleafGeometry(rng: () => number, style: Heightfield['kind'] = 'highlands'): BufferGeometry {
  if (style === 'highlands') {
    const wood = new Color('#6b5a40');
    const trunk = paint(new CylinderGeometry(0.16, 0.26, 2.05, 6).translate(0, 1.02, 0), wood);
    const branchA = paint(
      new CylinderGeometry(0.08, 0.13, 1.35, 6).rotateZ(-0.72).translate(0.42, 1.95, 0.04),
      wood,
    );
    const branchB = paint(
      new CylinderGeometry(0.07, 0.12, 1.2, 6).rotateZ(0.78).translate(-0.38, 2.08, -0.06),
      wood,
    );
    const canopy = new IcosahedronGeometry(1.55, 1);
    const pos = canopy.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const k = 0.78 + rng() * 0.38;
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * (0.72 + rng() * 0.22), pos.getZ(i) * k);
    }
    canopy.scale(1.08, 0.72, 1.02);
    canopy.translate(0.08, 2.72, -0.04);
    paint(canopy, new Color('#6e7c54'));
    return mergeGeometries([trunk, branchA, branchB, canopy]);
  }
  const trunkColor = style === 'crater-oasis' ? '#7a5d35' : '#6e5c55';
  const canopyColor = style === 'crater-oasis' ? '#8a8147' : '#c5d4cf';
  const trunk = paint(new CylinderGeometry(0.18, 0.28, 2.2, 6).translate(0, 1.1, 0), new Color(trunkColor));
  const canopy = new IcosahedronGeometry(1.7, 1);
  const pos = canopy.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const k = 0.85 + rng() * 0.3;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  canopy.scale(1, 0.85, 1);
  canopy.translate(0, 3.0, 0);
  paint(canopy, new Color(canopyColor));
  return mergeGeometries([trunk, canopy]);
}

function birchGeometry(rng: () => number, style: Heightfield['kind'] = 'highlands'): BufferGeometry {
  const winter = style === 'frostbite-pass';
  const olive = style === 'highlands';
  const trunk = paint(
    new CylinderGeometry(0.13, 0.2, olive ? 2.7 : 3.2, 7).translate(0, olive ? 1.35 : 1.6, 0),
    new Color(winter ? '#c6c9c3' : olive ? '#6e5c44' : '#d7d2bd'),
  );
  const crownColors = winter
    ? ['#9daea9', '#c4d0cc', '#dbe3e0']
    : olive
      ? ['#6e7c54', '#7e8c62', '#8a966c']
      : ['#769145', '#89a94f', '#a1b85b'];
  const crowns: BufferGeometry[] = [];
  const placements = [
    [-0.7, 3.35, 0.05, 0.82],
    [0.58, 3.65, 0.18, 0.92],
    [-0.05, 4.35, -0.08, 1.02],
  ] as const;
  placements.forEach(([x, y, z, size], index) => {
    const crown = new IcosahedronGeometry(1, 1);
    const pos = crown.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const k = 0.82 + rng() * 0.32;
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
    }
    crown.scale(size, size * (olive ? 0.62 : 0.9), size);
    crown.translate(x, olive ? y - 0.45 : y, z);
    crowns.push(paint(crown, new Color(crownColors[index])));
  });
  return mergeGeometries([trunk, ...crowns]);
}

function acaciaGeometry(rng: () => number): BufferGeometry {
  const trunk = paint(new CylinderGeometry(0.17, 0.29, 2.5, 6).translate(0, 1.25, 0), new Color('#735438'));
  const branchA = paint(
    new CylinderGeometry(0.09, 0.14, 1.7, 6).rotateZ(-0.62).translate(0.48, 2.25, 0),
    new Color('#735438'),
  );
  const branchB = paint(
    new CylinderGeometry(0.08, 0.13, 1.45, 6).rotateZ(0.76).translate(-0.42, 2.35, 0.08),
    new Color('#735438'),
  );
  const crowns: BufferGeometry[] = [];
  const placements = [
    [-0.72, 3.2, 0, 1.38],
    [0.65, 3.3, 0.1, 1.48],
    [0, 3.55, -0.08, 1.25],
  ] as const;
  placements.forEach(([x, y, z, size], index) => {
    const crown = new IcosahedronGeometry(1, 1);
    const pos = crown.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const k = 0.82 + rng() * 0.28;
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
    }
    crown.scale(size, size * 0.38, size * 0.85);
    crown.translate(x, y, z);
    crowns.push(paint(crown, new Color(index === 1 ? '#718147' : '#657541')));
  });
  return mergeGeometries([trunk, branchA, branchB, ...crowns]);
}

/** Mediterranean cypress: the tall dark exclamation mark of Galilee hillsides. */
function cypressGeometry(rng: () => number): BufferGeometry {
  const trunk = paint(new CylinderGeometry(0.11, 0.17, 1.1, 6).translate(0, 0.55, 0), new Color('#5a4a36'));
  const spire = new ConeGeometry(0.78, 6.4, 8, 3);
  const pos = spire.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const k = 0.86 + rng() * 0.24;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i), pos.getZ(i) * k);
  }
  // Rounded shoulders rather than a perfect cone.
  spire.scale(1, 1, 1).translate(0, 4.15, 0);
  return mergeGeometries([trunk, paint(spire, new Color('#3c4f34'))]);
}

/** Date palm: leaning ringed trunk with a drooping crown of fronds. */
function datePalmGeometry(rng: () => number): BufferGeometry {
  const bark = new Color('#7a6346');
  const lower = paint(new CylinderGeometry(0.2, 0.27, 3.1, 7).translate(0, 1.55, 0), bark);
  const upper = paint(new CylinderGeometry(0.16, 0.2, 2.8, 7).rotateZ(0.08).translate(-0.1, 4.45, 0), bark);
  const parts: BufferGeometry[] = [lower, upper];
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const yaw = (i / fronds) * Math.PI * 2 + rng() * 0.3;
    const droop = 0.95 + rng() * 0.45;
    const frond = new ConeGeometry(0.34, 2.9, 4, 1);
    frond.scale(1, 1, 0.22);
    // Point the frond outward from the crown, then let it droop.
    frond.translate(0, 1.45, 0).rotateZ(-droop).rotateY(yaw).translate(-0.22, 5.85, 0);
    parts.push(paint(frond, new Color(i % 2 === 0 ? '#5d7a3c' : '#6f8b46')));
  }
  const heart = paint(new IcosahedronGeometry(0.42, 0).translate(-0.22, 5.9, 0), new Color('#56473a'));
  parts.push(heart);
  return mergeGeometries(parts);
}

function snagGeometry(style: Heightfield['kind'] = 'highlands'): BufferGeometry {
  const wood = new Color(style === 'frostbite-pass' ? '#7a706a' : style === 'crater-oasis' ? '#7b5d3c' : '#5f4938');
  const trunk = paint(new CylinderGeometry(0.12, 0.3, 3.5, 6).translate(0, 1.75, 0), wood);
  const branchA = paint(
    new CylinderGeometry(0.055, 0.11, 1.5, 5).rotateZ(-0.78).translate(0.45, 2.45, 0),
    wood,
  );
  const branchB = paint(
    new CylinderGeometry(0.05, 0.1, 1.25, 5).rotateZ(0.9).translate(-0.38, 2.85, 0.06),
    wood,
  );
  return mergeGeometries([trunk, branchA, branchB]);
}

function shrubGeometry(rng: () => number, style: Heightfield['kind'] = 'highlands'): BufferGeometry {
  const colors = style === 'frostbite-pass'
    ? ['#71847e', '#9aaba5']
    : style === 'crater-oasis'
      ? ['#777143', '#938052']
      : ['#5a6e48', '#6e8258'];
  const parts: BufferGeometry[] = [];
  const placements = [
    [-0.45, 0.52, 0, 0.72],
    [0.35, 0.62, 0.1, 0.82],
    [0, 0.76, -0.2, 0.68],
  ] as const;
  placements.forEach(([x, y, z, size], index) => {
    const crown = new IcosahedronGeometry(1, 1);
    const pos = crown.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const k = 0.76 + rng() * 0.42;
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
    }
    crown.scale(size, size * (style === 'highlands' ? 0.52 : 0.68), size);
    crown.translate(x, y, z);
    parts.push(paint(crown, new Color(colors[index % colors.length])));
  });
  return mergeGeometries(parts);
}

function fallenLogGeometry(style: Heightfield['kind'] = 'highlands'): BufferGeometry {
  const bark = style === 'frostbite-pass' ? '#756d67' : style === 'crater-oasis' ? '#76583b' : '#594334';
  const log = paint(new CylinderGeometry(0.32, 0.38, 3.2, 7).rotateZ(Math.PI / 2).translate(0, 0.32, 0), new Color(bark));
  const broken = paint(new ConeGeometry(0.3, 0.7, 6).rotateZ(-Math.PI / 2).translate(1.92, 0.32, 0), new Color('#9a7852'));
  return mergeGeometries([log, broken]);
}

function rockGeometry(rng: () => number, flatten: number, style: Heightfield['kind'] = 'highlands'): BufferGeometry {
  const rock = new IcosahedronGeometry(1, 1);
  const pos = rock.getAttribute('position');
  const jagged = style === 'highlands' ? 0.7 : 0.55;
  for (let i = 0; i < pos.count; i++) {
    const k = 0.75 + rng() * jagged;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * flatten, pos.getZ(i) * k);
  }
  rock.computeVertexNormals();
  const color = style === 'wadi-rum' ? '#bc7859' : style === 'natanz' ? '#9a9080' : style === 'crater-oasis' ? '#a7825c' : style === 'frostbite-pass' ? '#9aa3a8' : '#6c665d';
  return paint(rock, new Color(color));
}

interface ScatterDef {
  name: string;
  geometry: BufferGeometry;
  count: number;
  scaleMin: number;
  scaleMax: number;
  maxSlope: number;
  isTree: boolean;
  isVegetation: boolean;
}

export const VEGETATION_COUNTS = {
  // Golan: Tabor-oak woodland on basalt pasture, planted pine, orchards, a few cypress.
  highlands: {
    cypress: 110,
    pine: 340,
    oak: 980,
    olive: 380,
    snag: 50,
    shrub: 720,
    fallenLog: 40,
  },
  // Negev: acacia washes and date palms around the spring.
  'crater-oasis': {
    acacia: 230,
    palm: 110,
    snag: 70,
    shrub: 300,
    fallenLog: 20,
  },
  'monument-valley': { acacia: 12, palm: 0, snag: 10, shrub: 130, fallenLog: 0 },
  cappadocia: { acacia: 20, palm: 0, snag: 25, shrub: 190, fallenLog: 0 },
  suez: { acacia: 28, palm: 40, snag: 10, shrub: 140, fallenLog: 0 },
  lauterbrunnen: { cypress: 0, pine: 350, oak: 220, olive: 0, snag: 30, shrub: 260, fallenLog: 15 },
  bellavista: { cypress: 0, pine: 0, oak: 0, olive: 0, snag: 0, shrub: 0, fallenLog: 0 },
  manhattan: { cypress: 0, pine: 0, oak: 85, olive: 0, snag: 0, shrub: 55, fallenLog: 0 },
  'wadi-rum': { acacia: 24, palm: 0, snag: 16, shrub: 180, fallenLog: 0 },
  // Natanz: open high desert with saltbush, tamarisk snags and a few acacias.
  natanz: {
    acacia: 60,
    palm: 0,
    snag: 110,
    shrub: 420,
    fallenLog: 10,
  },
  // Hermon: sparse conifers below a bare, rocky snow ridge.
  'frostbite-pass': {
    spruce: 220,
    pine: 200,
    snag: 80,
    shrub: 260,
    fallenLog: 30,
  },
} as const satisfies Record<Heightfield['kind'], Record<string, number>>;

function scatterDefs(kind: Heightfield['kind'], rng: () => number): ScatterDef[] {
  // Natanz reuses the arid geometry palette with its own, sparser counts.
  const look: Heightfield['kind'] = isDesertKind(kind) ? 'crater-oasis' : kind;
  // The Golan is famous for its basalt boulder fields.
  const rocks = kind==='bellavista' ? 0 : kind === 'manhattan' ? 0 : kind === 'wadi-rum' ? 0.9 : isDesertKind(kind) ? 1.45 : kind === 'frostbite-pass' ? 1.25 : 1.6;
  const commonRocks: ScatterDef[] = [
    { name: 'rock-a', geometry: rockGeometry(rng, 0.72, kind === 'natanz' || kind === 'wadi-rum' ? kind : look), count: Math.round(800 * rocks), scaleMin: 0.5, scaleMax: 1.9, maxSlope: 0.9, isTree: false, isVegetation: false },
    { name: 'rock-b', geometry: rockGeometry(rng, 0.45, kind === 'natanz' || kind === 'wadi-rum' ? kind : look), count: Math.round(700 * rocks), scaleMin: 0.4, scaleMax: 1.5, maxSlope: 0.9, isTree: false, isVegetation: false },
  ];
  if (isDesertKind(kind)) {
    const counts = VEGETATION_COUNTS[kind as 'crater-oasis' | 'natanz' | 'wadi-rum' | 'monument-valley' | 'cappadocia' | 'suez'];
    return ([
      { name: 'acacia', geometry: acaciaGeometry(rng), count: counts.acacia, scaleMin: 0.76, scaleMax: 1.35, maxSlope: 0.48, isTree: true, isVegetation: true },
      { name: 'date-palm', geometry: datePalmGeometry(rng), count: counts.palm, scaleMin: 0.78, scaleMax: 1.2, maxSlope: 0.4, isTree: true, isVegetation: true },
      { name: 'desert-snag', geometry: snagGeometry(look), count: counts.snag, scaleMin: 0.68, scaleMax: 1.22, maxSlope: 0.58, isTree: true, isVegetation: true },
      { name: 'desert-shrub', geometry: shrubGeometry(rng, look), count: counts.shrub, scaleMin: 0.48, scaleMax: 1.18, maxSlope: 0.7, isTree: false, isVegetation: true },
      { name: 'desert-log', geometry: fallenLogGeometry(look), count: counts.fallenLog, scaleMin: 0.6, scaleMax: 1.12, maxSlope: 0.42, isTree: false, isVegetation: true },
      ...commonRocks,
    ] satisfies ScatterDef[]).filter((def) => def.count > 0);
  }
  if (kind === 'frostbite-pass') {
    const counts = VEGETATION_COUNTS['frostbite-pass'];
    return [
      { name: 'frost-spruce', geometry: spruceGeometry(kind), count: counts.spruce, scaleMin: 0.72, scaleMax: 1.5, maxSlope: 0.52, isTree: true, isVegetation: true },
      { name: 'frost-pine', geometry: pineGeometry(kind), count: counts.pine, scaleMin: 0.66, scaleMax: 1.32, maxSlope: 0.52, isTree: true, isVegetation: true },
      { name: 'frost-snag', geometry: snagGeometry(kind), count: counts.snag, scaleMin: 0.7, scaleMax: 1.3, maxSlope: 0.56, isTree: true, isVegetation: true },
      { name: 'frost-shrub', geometry: shrubGeometry(rng, kind), count: counts.shrub, scaleMin: 0.5, scaleMax: 1.08, maxSlope: 0.66, isTree: false, isVegetation: true },
      { name: 'frost-log', geometry: fallenLogGeometry(kind), count: counts.fallenLog, scaleMin: 0.62, scaleMax: 1.1, maxSlope: 0.42, isTree: false, isVegetation: true },
      ...commonRocks,
    ];
  }
  const counts = VEGETATION_COUNTS[kind === 'lauterbrunnen' || kind === 'manhattan' || kind === 'bellavista' ? kind : 'highlands'];
  return [
    { name: 'highland-cypress', geometry: cypressGeometry(rng), count: counts.cypress, scaleMin: 0.7, scaleMax: 1.3, maxSlope: 0.52, isTree: true, isVegetation: true },
    { name: 'highland-pine', geometry: pineGeometry(kind), count: counts.pine, scaleMin: 0.68, scaleMax: 1.36, maxSlope: 0.52, isTree: true, isVegetation: true },
    { name: 'highland-oak', geometry: broadleafGeometry(rng, kind), count: counts.oak, scaleMin: 0.62, scaleMax: 1.18, maxSlope: 0.48, isTree: true, isVegetation: true },
    { name: 'highland-olive', geometry: birchGeometry(rng, kind), count: counts.olive, scaleMin: 0.62, scaleMax: 1.05, maxSlope: 0.48, isTree: true, isVegetation: true },
    { name: 'highland-snag', geometry: snagGeometry(kind), count: counts.snag, scaleMin: 0.7, scaleMax: 1.25, maxSlope: 0.58, isTree: true, isVegetation: true },
    { name: 'highland-shrub', geometry: shrubGeometry(rng, kind), count: counts.shrub, scaleMin: 0.5, scaleMax: 1.15, maxSlope: 0.68, isTree: false, isVegetation: true },
    { name: 'highland-log', geometry: fallenLogGeometry(kind), count: counts.fallenLog, scaleMin: 0.65, scaleMax: 1.12, maxSlope: 0.42, isTree: false, isVegetation: true },
    ...commonRocks,
  ];
}


function rockClusterAffinity(x: number, z: number, seed: number): number {
  const salt = seed * 0.000019;
  const patch = Math.sin(x * 0.021 + salt) * Math.cos(z * 0.019 - salt * 1.3);
  const tight = Math.sin(x * 0.11 + z * 0.09 - salt);
  const value = 0.42 + patch * 0.34 + tight * 0.28;
  return Math.max(0.05, Math.min(0.98, value * value));
}

interface CrushableTree {
  mesh: InstancedMesh;
  opacity: InstancedBufferAttribute;
  index: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  kind: 'tree' | 'bush';
  contactIndex: number;
  contactY: number;
  contactRadius: number;
  crushedAt?: number;
  removed: boolean;
}

export function crushedVegetationOpacity(ageSeconds: number): number {
  if (ageSeconds <= CRUSHED_VEGETATION_HOLD_SECONDS) return 1;
  return Math.max(0, 1 - (ageSeconds - CRUSHED_VEGETATION_HOLD_SECONDS) / CRUSHED_VEGETATION_FADE_SECONDS);
}

export class ScatterView {
  readonly group = new Group();
  private readonly trees: CrushableTree[] = [];
  private readonly activeCrushed: CrushableTree[] = [];
  private readonly treeGrid = new Map<string, CrushableTree[]>();
  private readonly matrix = new Matrix4();
  private readonly quat = new Quaternion();
  private readonly pos = new Vector3();
  private readonly scale = new Vector3();
  private readonly crushedColor = new Color('#3b3026');
  private readonly gridSize = 9;
  private grassMesh?: InstancedMesh;
  private grassMaterial?: Material;
  private grassFullCount = 0;
  private contactMesh?: InstancedMesh;
  private contactStaticCount = 0;
  private contactCapacity = 0;

  setGroundClutter(mesh: InstancedMesh, material: Material): void {
    this.grassMesh = mesh;
    this.grassMaterial = material;
    this.grassFullCount = mesh.count;
  }

  setContactLayer(mesh: InstancedMesh, staticCount: number, capacity: number): void {
    this.contactMesh = mesh;
    this.contactStaticCount = staticCount;
    this.contactCapacity = capacity;
    this.group.add(mesh);
  }

  updateGroundEffects(timeSeconds: number, qualityTier: number, simTimeSeconds?: number): void {
    const uniforms = this.grassMaterial?.userData.groundUniforms as { time: { value: number } } | undefined;
    if (uniforms) uniforms.time.value = timeSeconds;
    if (this.grassMesh) {
      this.grassMesh.visible = qualityTier < 2;
      this.grassMesh.count = qualityTier === 1 ? Math.ceil(this.grassFullCount * 0.55) : this.grassFullCount;
    }
    if (this.contactMesh) this.contactMesh.visible = qualityTier < 2;
    if (simTimeSeconds !== undefined) this.updateCrushedVegetation(simTimeSeconds);
  }

  syncBuildingContacts(entities: Iterable<ContactEntity>, hf: Heightfield): void {
    const mesh = this.contactMesh;
    if (!mesh) return;
    let index = this.contactStaticCount;
    this.quat.identity();
    for (const entity of entities) {
      if (!entity.building || entity.destroyed || index >= this.contactCapacity) continue;
      const radius = Math.min(5.5, Math.max(1.4, (entity.collider?.radius ?? 2.4) * 0.5));
      this.pos.set(entity.transform.x, sampleHeight(hf, entity.transform.x, entity.transform.z) + 0.08, entity.transform.z);
      this.scale.set(radius, radius, radius);
      this.matrix.compose(this.pos, this.quat, this.scale);
      mesh.setMatrixAt(index++, this.matrix);
    }
    mesh.count = index;
    mesh.instanceMatrix.needsUpdate = true;
  }

  addMesh(mesh: InstancedMesh): void {
    this.group.add(mesh);
  }

  addTree(tree: CrushableTree): void {
    this.trees.push(tree);
    const key = this.gridKey(tree.x, tree.z);
    const bucket = this.treeGrid.get(key);
    if (bucket) bucket.push(tree);
    else this.treeGrid.set(key, [tree]);
  }

  crushNear(x: number, z: number, radius: number, simTimeSeconds = 0): number {
    let crushed = 0;
    const minX = Math.floor((x - radius) / this.gridSize);
    const maxX = Math.floor((x + radius) / this.gridSize);
    const minZ = Math.floor((z - radius) / this.gridSize);
    const maxZ = Math.floor((z + radius) / this.gridSize);
    const r2 = radius * radius;
    for (let gz = minZ; gz <= maxZ; gz++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const bucket = this.treeGrid.get(`${gx}:${gz}`);
        if (!bucket) continue;
        for (const tree of bucket) {
          if (tree.crushedAt !== undefined || tree.removed) continue;
          const d2 = (tree.x - x) ** 2 + (tree.z - z) ** 2;
          if (d2 > r2) continue;
          tree.crushedAt = simTimeSeconds;
          crushed++;
          this.applyCrushedTree(tree);
          this.activeCrushed.push(tree);
        }
      }
    }
    return crushed;
  }

  private applyCrushedTree(tree: CrushableTree): void {
    if (tree.kind === 'tree') {
      const fallSide = tree.index % 2 === 0 ? 1 : -1;
      this.quat.setFromEuler(new Euler(Math.PI * 0.47 * fallSide, tree.rotY, Math.PI * 0.08 * fallSide, 'YXZ'));
      this.pos.set(tree.x, tree.y + 0.12, tree.z);
      this.scale.set(tree.scale * 1.04, tree.scale * 0.72, tree.scale * 1.04);
    } else {
      this.quat.setFromEuler(new Euler(0, tree.rotY, 0));
      this.pos.set(tree.x, tree.y + 0.04, tree.z);
      this.scale.set(tree.scale * 1.12, tree.scale * 0.16, tree.scale * 1.12);
    }
    this.matrix.compose(this.pos, this.quat, this.scale);
    tree.mesh.setMatrixAt(tree.index, this.matrix);
    tree.mesh.setColorAt(tree.index, this.crushedColor);
    tree.mesh.instanceMatrix.needsUpdate = true;
    if (tree.mesh.instanceColor) tree.mesh.instanceColor.needsUpdate = true;
  }

  private updateCrushedVegetation(simTimeSeconds: number): void {
    for (let index = this.activeCrushed.length - 1; index >= 0; index--) {
      const tree = this.activeCrushed[index];
      if (tree.crushedAt === undefined || tree.removed) {
        this.activeCrushed.splice(index, 1);
        continue;
      }
      const opacity = crushedVegetationOpacity(Math.max(0, simTimeSeconds - tree.crushedAt));
      tree.opacity.setX(tree.index, opacity);
      tree.opacity.needsUpdate = true;
      this.updateContactFade(tree, opacity);
      if (opacity > 0) continue;
      this.quat.identity();
      this.pos.set(tree.x, tree.y, tree.z);
      this.scale.setScalar(0);
      this.matrix.compose(this.pos, this.quat, this.scale);
      tree.mesh.setMatrixAt(tree.index, this.matrix);
      tree.mesh.instanceMatrix.needsUpdate = true;
      tree.removed = true;
      this.activeCrushed.splice(index, 1);
    }
  }

  private updateContactFade(tree: CrushableTree, opacity: number): void {
    if (!this.contactMesh) return;
    this.quat.identity();
    this.pos.set(tree.x, tree.contactY, tree.z);
    const radius = tree.contactRadius * opacity;
    this.scale.set(radius, radius, radius);
    this.matrix.compose(this.pos, this.quat, this.scale);
    this.contactMesh.setMatrixAt(tree.contactIndex, this.matrix);
    this.contactMesh.instanceMatrix.needsUpdate = true;
  }

  private gridKey(x: number, z: number): string {
    return `${Math.floor(x / this.gridSize)}:${Math.floor(z / this.gridSize)}`;
  }
}

export function buildScatter(
  hf: Heightfield,
  registry: InstancedMeshRegistry,
  material: Material,
  seed: number,
  options: ScatterOptions = {},
): ScatterView {
  const rng = mulberry32(seed);
  const kind = hf.kind;
  const defs = scatterDefs(kind, rng);
  enableScatterInstanceFade(material);

  const view = new ScatterView();
  const contactTransforms: ContactTransform[] = [];
  const bound = hf.size / 2 - 12;
  // Preserve the intended spacing across map sizes. Small maps no longer get
  // the full medium-map forest squeezed into a tighter battlefield.
  const mapAreaScale = Math.max(0.65, Math.min(1.45, (hf.size / 1024) ** 2));
  for (const def of defs) {
    const targetCount = Math.round(def.count * mapAreaScale);
    const list: InstanceTransform[] = [];
    const contactIndices: number[] = [];
    let guard = 0;
    while (list.length < targetCount && guard++ < targetCount * 80) {
      const x = (rng() * 2 - 1) * bound;
      const z = (rng() * 2 - 1) * bound;
      const h = sampleHeight(hf, x, z);
      if (kind === 'manhattan' && (Math.abs(x/hf.size) > .11 || Math.abs(z/hf.size) > .19)) continue;
      if (hf.terrainAdvantages?.roads[terrainCell(hf,x,z)]) continue;
      const nearShore = kind === 'highlands' && !def.isTree && h >= hf.waterLevel + 0.45 && h < hf.waterLevel + 0.9;
      if (h < hf.waterLevel + 0.9 && !nearShore) continue;
      const gx = Math.abs(sampleHeight(hf, x + 1.4, z) - sampleHeight(hf, x - 1.4, z)) / 2.8;
      const gz = Math.abs(sampleHeight(hf, x, z + 1.4) - sampleHeight(hf, x, z - 1.4)) / 2.8;
      if (Math.max(gx, gz) > def.maxSlope) continue;
      if (hf.oreFields.some((f) => (x - f.x) ** 2 + (z - f.z) ** 2 < (f.radius + 6) ** 2)) continue;
      if (def.isVegetation) {
        const affinity = woodlandAffinity(kind, x, z, seed);
        let chance = def.isTree ? 0.16 + affinity * 0.82 : 0.34 + affinity * 0.58;
        if (kind === 'highlands') {
          const waterClearance = h - hf.waterLevel;
          if (def.name.includes('shrub')) chance *= waterClearance < 7.5 ? 1.45 : 0.72;
          else if (def.isTree && waterClearance < 6.5) chance *= 0.32;
          if (def.name.includes('pine') || def.name.includes('spruce') || def.name.includes('cypress')) {
            chance *= waterClearance > 9 ? 1.18 : 0.68;
          }
        }
        // Date palms gather at the spring; acacias keep the dry washes.
        if (def.name === 'date-palm') chance *= h - hf.waterLevel < 9 ? 3 : 0.18;
        if (rng() > chance) continue;
      } else if (kind === 'highlands' && rng() > rockClusterAffinity(x, z, seed) * (0.55 + Math.min(1, Math.max(gx, gz) / 0.42) * 0.7)) {
        continue;
      }

      const v = 0.78 + rng() * 0.4;
      const tint =
        def.isVegetation && kind === 'frostbite-pass'
          ? new Color(v * 0.92, v, v * 1.06)
          : def.isVegetation && isDesertKind(kind)
            ? new Color(v * 1.08, v * 0.94, v * 0.72)
            : def.isVegetation
              ? new Color(v * (0.88 + rng() * 0.1), v * (0.96 + rng() * 0.08), v * (0.78 + rng() * 0.1))
              : new Color(v, v, v);
      list.push({
        x,
        y: h - 0.15,
        z,
        rotY: rng() * Math.PI * 2,
        scale: def.scaleMin + rng() * (def.scaleMax - def.scaleMin),
        tint,
      });
      contactIndices.push(contactTransforms.length);
      contactTransforms.push({ x, y: h + 0.07, z, radius: def.isTree ? 0.62 : 0.48 });
    }
    const mesh = registry.register(def.name, def.geometry, material, list);
    const opacity = new InstancedBufferAttribute(new Float32Array(list.length).fill(1), 1);
    mesh.geometry.setAttribute('instanceOpacity', opacity);
    view.addMesh(mesh);
    const crushableKind = def.isTree ? 'tree' : def.name.includes('shrub') ? 'bush' : undefined;
    if (crushableKind) {
      list.forEach((inst, index) => {
        view.addTree({
          mesh,
          opacity,
          index,
          x: inst.x,
          y: inst.y,
          z: inst.z,
          rotY: inst.rotY,
          scale: inst.scale,
          kind: crushableKind,
          contactIndex: contactIndices[index],
          contactY: inst.y + 0.22,
          contactRadius: def.isTree ? 0.62 : 0.48,
          removed: false,
        });
      });
    }
  }
  const groundRealism = options.groundRealism !== false;
  if (groundRealism && options.enableGroundClutter !== false) {
    // Keep this tiny alpha-cutout layer out of CSM: cascaded shadow patching
    // makes sub-pixel blades turn into dark specks at strategy-view distance.
    const grassMaterial = createGrassTuftMaterial(kind);
    const tufts = createGroundTufts(hf, seed ^ 0x47524153, options.macroTint);
    const grassMesh = registry.register('ground-tufts', createGrassTuftGeometry(), grassMaterial, tufts);
    grassMesh.castShadow = false;
    grassMesh.receiveShadow = false;
    grassMesh.frustumCulled = false;
    view.addMesh(grassMesh);
    view.setGroundClutter(grassMesh, grassMaterial);
  }
  if (groundRealism) {
    const contactCapacity = contactTransforms.length + BUILDING_CONTACT_RESERVE;
    const contactMesh = createContactLayer(contactCapacity, contactTransforms);
    view.setContactLayer(contactMesh, contactTransforms.length, contactCapacity);
  }
  return view;
}

function enableScatterInstanceFade(material: Material): void {
  if (material.userData.scatterInstanceFade) return;
  material.userData.scatterInstanceFade = true;
  const previousCompile = material.onBeforeCompile;
  const previousCacheKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previousCompile?.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float instanceOpacity;\nvarying float vInstanceOpacity;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstanceOpacity = instanceOpacity;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstanceOpacity;')
      .replace('#include <dithering_fragment>', `
        float vegetationFadeNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (vegetationFadeNoise > vInstanceOpacity) discard;
        #include <dithering_fragment>`);
  };
  material.customProgramCacheKey = () => `${previousCacheKey()}|scatter-instance-fade-v1`;
  material.needsUpdate = true;
}

export function groundClutterTargetCount(hf: Heightfield): number {
  return Math.min(MAX_GROUND_TUFTS, Math.floor((hf.size * hf.size) / 25));
}

function createGroundTufts(hf: Heightfield, seed: number, macro?: MacroTintMap): InstanceTransform[] {
  const rng = mulberry32(seed);
  const target = groundClutterTargetCount(hf);
  const result: InstanceTransform[] = [];
  const bound = hf.size / 2 - 10;
  let guard = 0;
  while (result.length < target && guard++ < target * 35) {
    const x = (rng() * 2 - 1) * bound;
    const z = (rng() * 2 - 1) * bound;
    const h = sampleHeight(hf, x, z);
    if (h < hf.waterLevel + 0.65 || splatWeightAt(hf, x, z, 0) < 0.48) continue;
    const slope = Math.max(
      Math.abs(sampleHeight(hf, x + 0.9, z) - sampleHeight(hf, x - 0.9, z)),
      Math.abs(sampleHeight(hf, x, z + 0.9) - sampleHeight(hf, x, z - 0.9)),
    ) / 1.8;
    if (slope > 0.55) continue;
    const macroColor = sampleMacroTint(macro, x, z);
    const base = hf.kind === 'wadi-rum' ? new Color('#ca9168') : hf.kind === 'natanz' ? new Color('#b9ad8c') : isDesertKind(hf.kind) ? new Color('#c0a465') : hf.kind === 'frostbite-pass' ? new Color('#d2dfdc') : new Color('#7f9a5c');
    base.multiply(macroColor).multiplyScalar(0.86 + rng() * 0.24);
    result.push({ x, y: h + 0.02, z, rotY: rng() * Math.PI * 2, scale: 0.82 + rng() * 0.72, tint: base });
  }
  return result;
}

function splatWeightAt(hf: Heightfield, x: number, z: number, channel: number): number {
  const gx = Math.max(0, Math.min(hf.samples - 1, Math.round((x / hf.size + 0.5) * (hf.samples - 1))));
  const gz = Math.max(0, Math.min(hf.samples - 1, Math.round((z / hf.size + 0.5) * (hf.samples - 1))));
  return hf.splat[(gz * hf.samples + gx) * 4 + channel] / 255;
}

function sampleMacroTint(macro: MacroTintMap | undefined, x: number, z: number): Color {
  if (!macro) return new Color(1, 1, 1);
  const px = Math.max(0, Math.min(macro.size - 1, Math.round((x / macro.worldSize + 0.5) * (macro.size - 1))));
  const py = Math.max(0, Math.min(macro.size - 1, Math.round((z / macro.worldSize + 0.5) * (macro.size - 1))));
  const i = (py * macro.size + px) * 4;
  return new Color(
    0.68 + (macro.data[i] / 255) * 0.64,
    0.68 + (macro.data[i + 1] / 255) * 0.64,
    0.68 + (macro.data[i + 2] / 255) * 0.64,
  );
}

function createGrassTuftGeometry(): BufferGeometry {
  const positions: number[] = [];
  const clusters = [[0, 0], [0.34, 0.18], [-0.27, 0.28]] as const;
  for (let cluster = 0; cluster < clusters.length; cluster++) {
    const [cx, cz] = clusters[cluster];
    for (let blade = 0; blade < 7; blade++) {
      const angle = (blade / 7) * Math.PI + cluster * 0.47;
      const dx = Math.cos(angle) * 0.13;
      const dz = Math.sin(angle) * 0.13;
      const leanX = Math.cos(angle + 0.8) * (0.05 + (blade % 2) * 0.025);
      const leanZ = Math.sin(angle + 0.8) * (0.05 + (blade % 2) * 0.025);
      const height = 0.54 + ((blade + cluster) % 3) * 0.12;
      positions.push(cx - dx, 0, cz - dz, cx + dx, 0, cz + dz, cx + leanX, height, cz + leanZ);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createGrassTuftMaterial(_kind: Heightfield['kind']): MeshBasicMaterial {
  // The terrain and contact layer provide the lighting cue. Keeping tiny
  // blades unlit preserves their biome tint instead of turning side-facing
  // triangles into black specks at normal RTS camera angles.
  const material = new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, toneMapped: true });
  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previousCompile?.call(material, shader, renderer);
    shader.uniforms.uGroundTime = { value: 0 };
    material.userData.groundUniforms = { time: shader.uniforms.uGroundTime };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uGroundTime;\nvarying float vGroundFade;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 tuftCenter = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float tuftPhase = instanceMatrix[3].x * 0.071 + instanceMatrix[3].z * 0.053;
          transformed.x += sin(uGroundTime * 1.35 + tuftPhase) * position.y * 0.055;
          vGroundFade = 1.0 - smoothstep(72.0, 155.0, distance(cameraPosition, tuftCenter));
        #else
          vGroundFade = 1.0;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGroundFade;')
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        float groundDither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        if (groundDither > vGroundFade) discard;`);
  };
  material.customProgramCacheKey = () => 'ground-tufts-v1';
  return material;
}

function createContactLayer(capacity: number, contacts: ContactTransform[]): InstancedMesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d canvas context unavailable');
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  gradient.addColorStop(0, 'rgba(0,0,0,0.72)');
  gradient.addColorStop(0.48, 'rgba(0,0,0,0.28)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const map = new CanvasTexture(canvas);
  const material = new MeshBasicMaterial({ map, transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false });
  const geometry = new CircleGeometry(1, 20).rotateX(-Math.PI / 2);
  const mesh = new InstancedMesh(geometry, material, capacity);
  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const quaternion = new Quaternion();
  for (let i = 0; i < contacts.length; i++) {
    const contact = contacts[i];
    position.set(contact.x, contact.y, contact.z);
    scale.set(contact.radius, contact.radius, contact.radius);
    matrix.compose(position, quaternion, scale);
    mesh.setMatrixAt(i, matrix);
  }
  mesh.count = contacts.length;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}
