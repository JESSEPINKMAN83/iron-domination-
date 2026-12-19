import { blockTownLots, cityLots, type TownLot, TOWN_EDGE } from './bellavista';
import { isRealPlace, realPlaceHeight, cityBlockAt, type RealPlaceKind } from './realPlaces';
import { wadiRumHeight } from './wadiRum';
import { initializeTerrainAdvantages } from './terrainAdvantages';
// Terrain data generation: heights, walkability, splat weights, ore fields.
// Fully deterministic from the map seed. No rendering dependencies.
import { fbm2, mulberry32, smoothstep } from './noise';

export type TerrainLayout = 'classic' | 'plains' | 'hills' | 'lakes';

export function sanitizeTerrainLayout(value: unknown): TerrainLayout {
  return value === 'plains' || value === 'hills' || value === 'lakes' ? value : 'classic';
}

export function oreFieldCapacity(field: OreField): number {
  return Math.round(field.radius * field.radius * 15 * (field.richness ?? 1));
}

export type MapKind = 'highlands' | 'crater-oasis' | 'frostbite-pass' | 'natanz' | 'wadi-rum' | 'bellavista' | RealPlaceKind;

/** Maps that share the arid desert look (textures, vegetation, dust). */
export function isDesertKind(kind: MapKind | undefined): boolean {
  return kind === 'crater-oasis' || kind === 'natanz' || kind === 'wadi-rum' || kind === 'monument-valley' || kind === 'cappadocia' || kind === 'suez';
}

export interface MapConfig {
  armyCount?: number;
  seed: number;
  kind?: MapKind;
  /** cells per side of the walkability grid (heights have cells+1 samples per side) */
  cells: number;
  /** world meters per cell */
  cellSize: number;
  waterLevel: number;
  oreFieldCount: number;
  /** Percentage multiplier for broad terrain elevation and canyon depth. */
  terrainRelief?: number;
  terrainLayout?: TerrainLayout;
  oreRichness?: number;
}

export interface OreField {
  richness?: number;
  x: number;
  z: number;
  radius: number;
}

export interface Heightfield {
  terrainLayout?: TerrainLayout;
  townLots?: readonly TownLot[];
  townRoofs?: readonly TownLot[];
  terrainAdvantages?: { roads: Uint8Array; woodland: Uint8Array; sight: Float32Array };
  kind: MapKind;
  cells: number;
  cellSize: number;
  /** world size in meters per side */
  size: number;
  /** height samples per side (= cells + 1) */
  samples: number;
  waterLevel: number;
  maxHeight: number;
  /** samples×samples row-major (row = z) */
  heights: Float32Array;
  /** cells×cells, 1 = walkable */
  walkable: Uint8Array;
  /** samples×samples RGBA terrain weights. R=base biome, G=loose ground, B=rock/ice, A=ore */
  splat: Uint8Array;
  oreFields: OreField[];
}

const MAX_WALKABLE_EDGE_GRADE = 0.82;

function sampleHeightData(heights: Float32Array, samples: number, cellSize: number, x: number, z: number): number {
  const half = ((samples - 1) * cellSize) / 2;
  const fx = Math.min(Math.max((x + half) / cellSize, 0), samples - 1.001);
  const fz = Math.min(Math.max((z + half) / cellSize, 0), samples - 1.001);
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const tx = fx - ix;
  const tz = fz - iz;
  const i = iz * samples + ix;
  const h00 = heights[i];
  const h10 = heights[i + 1];
  const h01 = heights[i + samples];
  const h11 = heights[i + samples + 1];
  return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
}

export function sampleHeight(hf: Heightfield, x: number, z: number): number {
  return sampleHeightData(hf.heights, hf.samples, hf.cellSize, x, z);
}

/** True when the terrain stays below a direct sight/fire segment. */
export function hasTerrainLineOfSight(
  hf: Heightfield,
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number,
  clearance = 0.55,
): boolean {
  const distance = Math.hypot(toX - fromX, toZ - fromZ);
  const steps = Math.max(2, Math.min(32, Math.ceil(distance / Math.max(8, hf.cellSize * 5))));
  for (let step = 1; step < steps; step++) {
    const t = step / steps;
    const x = fromX + (toX - fromX) * t;
    const z = fromZ + (toZ - fromZ) * t;
    const sightY = fromY + (toY - fromY) * t;
    if (sampleHeight(hf, x, z) + clearance >= sightY) return false;
  }
  return true;
}

export function generateHeightfield(cfg: MapConfig): Heightfield {
  const { seed, cells, cellSize, waterLevel } = cfg;
  const kind = cfg.kind ?? 'highlands';
  // Configs without an explicit kind (tests, the MAP01 fixture) keep the original
  // generic terrain; only the Golan Heights preset gets its landmarks.
  const golanTerrain = cfg.kind === 'highlands';
  const samples = cells + 1;
  const size = cells * cellSize;
  const half = size / 2;
  const reliefScale = Math.max(0.5, Math.min(1.5, (cfg.terrainRelief ?? 100) / 100));

  const layout = kind === 'bellavista' ? 'classic' : sanitizeTerrainLayout(cfg.terrainLayout);
  const layoutRng = mulberry32(seed ^ 0x7a45);
  const angle = layout === 'classic' ? 0 : layoutRng() * Math.PI * 2;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const offsetX = layout === 'classic' ? 0 : (layoutRng() - 0.5) * size * 0.32;
  const offsetZ = layout === 'classic' ? 0 : (layoutRng() - 0.5) * size * 0.32;
  const frequency = layout === 'hills' ? 1.35 : layout === 'plains' ? 0.8 : 1;
  // Large seeded landforms sit between the deployment routes. Define them once
  // during generation; all layouts use the same mesh and rendering budget.
  const landforms = layout === 'classic' || layout === 'plains' ? [] : Array.from({ length: 4 }, (_, i) => {
    const bearing = i * Math.PI / 2 + (layoutRng() - 0.5) * 0.5;
    const distance = size * (0.23 + layoutRng() * 0.07);
    return {
      x: Math.cos(bearing) * distance,
      z: Math.sin(bearing) * distance,
      radius: size * (0.14 + layoutRng() * 0.04),
      stretch: 0.8 + layoutRng() * 0.4,
      rise: (42 + layoutRng() * 30) * reliefScale,
    };
  });

  // --- heights: rolling continent + broad mountain shelves + detail, basins for lakes ---
  const heights = new Float32Array(samples * samples);
  let maxHeight = 0;
  for (let gy = 0; gy < samples; gy++) {
    for (let gx = 0; gx < samples; gx++) {
      const worldX = gx * cellSize - half;
      const worldZ = gy * cellSize - half;
      const wx = (worldX * cos - worldZ * sin) * frequency + offsetX;
      const wz = (worldX * sin + worldZ * cos) * frequency + offsetZ;
      const continent = fbm2(wx * 0.0011 + 3.7, wz * 0.0011 - 8.2, seed, 4);
      const plate = fbm2(wx * 0.0019 + 41.3, wz * 0.0019 + 17.9, seed ^ 0x51bd, 3);
      const mask = smoothstep(0.34, 0.62, continent);
      // Keep local ground undulation broad enough to drive across. Large-scale
      // features provide the drama; high-frequency noise must not create tiny,
      // visually shallow trenches with cliff-grade edges.
      const rolling = (fbm2(wx * 0.009, wz * 0.009, seed ^ 0x9e37, 3) - 0.5) * 2.2;
      const basin = smoothstep(0.4, 0.22, continent);
      const noisyLake = smoothstep(0.3, 0.16, fbm2(wx * 0.0031 - 19.7, wz * 0.0031 + 73.4, seed ^ 0xa17e, 3));
      const basinA = smoothstep(size * 0.16, size * 0.07, Math.hypot(wx + size * 0.24, wz - size * 0.16));
      const basinB = smoothstep(size * 0.12, size * 0.05, Math.hypot(wx - size * 0.18, wz + size * 0.22));
      const lakePocket = Math.max(noisyLake, basinA, basinB);
      let h =
        4.0 +
        continent * 8.0 +
        plate * 34.0 * mask +
        rolling -
        basin * 18.0 -
        lakePocket * 9.0;
      h = waterLevel + (h - waterLevel) * reliefScale;
      if (golanTerrain) h = golanHeight(wx / size, wz / size, continent, plate, rolling, waterLevel, reliefScale);
      if (kind === 'crater-oasis') {
        const r = Math.hypot(wx, wz);
        const angle = Math.atan2(wz, wx);
        const crater = smoothstep(size * 0.19, size * 0.045, r);
        const innerRim = smoothstep(size * 0.12, size * 0.2, r);
        const outerRim = smoothstep(size * 0.34, size * 0.25, r);
        const diagonalGates = smoothstep(0.2, 0.035, Math.abs(Math.cos(angle * 2)));
        const brokenRim = innerRim * outerRim * (1 - diagonalGates * 0.72);
        const outerPlateau = smoothstep(size * 0.42, size * 0.22, r);
        // Broad sandstone shelves split by two navigable washes. The
        // relief slider changes the tactical height difference without adding
        // extra geometry or runtime simulation cost.
        const mesaNoise = fbm2(wx * 0.00145 + 12.7, wz * 0.00145 - 31.2, seed ^ 0xd35e, 4);
        const mesaShelf = smoothstep(0.44, 0.67, mesaNoise);
        const primaryWashDistance = Math.abs(wz - Math.sin(wx * 0.0062 + 0.6) * size * 0.075);
        const crossingWashDistance = Math.abs(wx + Math.sin(wz * 0.0054 - 1.1) * size * 0.06);
        const primaryWash = smoothstep(size * 0.12, size * 0.035, primaryWashDistance);
        const crossingWash = smoothstep(size * 0.09, size * 0.028, crossingWashDistance);
        const washCut = Math.max(primaryWash, crossingWash * 0.78) * smoothstep(size * 0.48, size * 0.1, r);
        const rimRelief = brokenRim * 23.0 - crater * 24.0 + outerPlateau * 4.0;
        const canyonRelief = mesaShelf * 34.0 - washCut * 22.0;
        h += (rimRelief + canyonRelief) * reliefScale;
        // The oasis remains the only intentional water pocket; canyon floors
        // stay dry so vehicles can use them as concealed approach routes.
        if (r > size * 0.12) h = Math.max(h, waterLevel + 1.15);
      } else if (kind === 'frostbite-pass') {
        const ridgeA = smoothstep(90, 10, Math.abs(wx + size * 0.23 + Math.sin(wz * 0.009) * 42));
        const ridgeB = smoothstep(82, 12, Math.abs(wx - size * 0.25 + Math.sin(wz * 0.008 + 1.7) * 38));
        const pass = smoothstep(size * 0.11, size * 0.028, Math.abs(wz + Math.sin(wx * 0.006) * 38));
        const frozenBasin = smoothstep(size * 0.19, size * 0.05, Math.hypot(wx, wz - size * 0.04));
        const northShelf = smoothstep(size * 0.46, size * 0.18, Math.abs(wz - size * 0.3));
        h += (ridgeA * 26.0 + ridgeB * 24.0 + northShelf * 6.0 - pass * 16.0 - frozenBasin * 18.0) * reliefScale;
      } else if (kind === 'bellavista') {
        h=waterLevel+7;
      } else if (isRealPlace(kind)) {
        h = realPlaceHeight(kind, wx / size, wz / size, continent, rolling, waterLevel, reliefScale);
      } else if (kind === 'wadi-rum') {
        h = wadiRumHeight(wx / size, wz / size, continent, rolling, waterLevel, reliefScale);
      } else if (kind === 'natanz') {
        // Natanz plateau: a raised central mesa reached by four ramps, Karkas
        // foothills framing the edge midpoints between bases, and dry wadis.
        const r = Math.hypot(wx, wz);
        const bearing = Math.atan2(wz, wx);
        // Ramps only cut the mesa's flank; its top stays one flat plateau.
        const ramps = smoothstep(0.3, 0.06, Math.abs(Math.sin(bearing * 2))) * smoothstep(size * 0.1, size * 0.16, r);
        const mesa = smoothstep(size * 0.21, size * 0.13, r) * (1 - ramps * 0.55);
        const edgeDistance = Math.max(Math.abs(wx), Math.abs(wz));
        const betweenBases = smoothstep(size * 0.24, size * 0.1, Math.min(Math.abs(wx), Math.abs(wz)));
        const foothills = smoothstep(size * 0.36, size * 0.48, edgeDistance) * betweenBases;
        const ridgeNoise = fbm2(wx * 0.004 + 5.1, wz * 0.004 - 2.7, seed ^ 0x4a7a, 3);
        const wadiDistance = Math.abs(wz - wx * 0.35 - Math.sin(wx * 0.0058 + 0.9) * size * 0.07);
        const wadi = smoothstep(size * 0.07, size * 0.018, wadiDistance) * smoothstep(size * 0.2, size * 0.3, r);
        h += (mesa * 15.0 + foothills * (24.0 + ridgeNoise * 18.0) - wadi * 7.0) * reliefScale;
        // A dry high desert: no standing water anywhere.
        h = Math.max(h, waterLevel + 1.2);
      }
      if (layout !== 'classic') {
        h = waterLevel + 3 + Math.max(0, h - waterLevel) * (layout === 'plains' ? 0.12 : 0.25);
        for (const feature of landforms) {
          const dx = (worldX - feature.x) / feature.stretch;
          const dz = (worldZ - feature.z) * feature.stretch;
          // Slightly irregular coastlines and slopes using already computed noise.
          const distance = Math.hypot(dx, dz) / feature.radius + rolling * 0.025;
          if (layout === 'hills') {
            h += feature.rise * smoothstep(1, 0.08, distance);
          } else {
            // Blend to an absolute submerged floor, so high ground cannot cancel a lake.
            const basinWeight = smoothstep(1, 0.48, distance);
            h = h * (1 - basinWeight) + (waterLevel - 7 * reliefScale) * basinWeight;
          }
        }
        // Broad crossing routes connect the four deployment shelves on new layouts.
        const routeDistance = Math.min(Math.abs(worldX - worldZ), Math.abs(worldX + worldZ)) / Math.SQRT2;
        const route = 1 - smoothstep(14, 74, routeDistance);
        h = h * (1 - route) + (waterLevel + 2.5) * route;
      }
      heights[gy * samples + gx] = h;
      if (h > maxHeight) maxHeight = h;
    }
  }

  // Every starting command yard receives a deterministic, broad construction
  // shelf with a blended shoulder. Deep maps remain dramatic without spawning
  // buildings inside a cliff or trapping the opening army.
  flattenDeploymentShelves(heights, samples, cellSize, size, cfg.armyCount ?? 4);
  maxHeight = 0;
  for (let i = 0; i < heights.length; i++) maxHeight = Math.max(maxHeight, heights[i]);

  // --- ore fields: flat, dry, mutually spaced spots ---
  const rng = mulberry32(seed ^ 0x0be5);
  const oreFields: OreField[] = [];
  const standardSpacing =
    kind === 'crater-oasis' ? Math.min(116, size * 0.22) : kind === 'frostbite-pass' ? Math.min(108, size * 0.2) : Math.min(150, size * 0.3);
  // Maximum ore abundance deliberately creates a resource-rich battlefield.
  // Keep the established spacing at normal counts, then gradually pack very
  // dense fields closer together without allowing their centres to overlap.
  const minSpacing = Math.max(72, standardSpacing * Math.sqrt(Math.min(1, 12 / cfg.oreFieldCount)));
  if (kind === 'crater-oasis') {
    const anchors = [
      [-0.28, -0.3],
      [0.28, 0.3],
      [0.3, -0.28],
      [-0.3, 0.28],
      [0, -0.34],
      [0, 0.34],
      [-0.34, 0],
      [0.34, 0],
    ];
    for (const [ax, az] of anchors) {
      const found = findOreSpotNear(heights, samples, cellSize, size, waterLevel, ax * size, az * size, rng, oreFields, minSpacing * 0.74, kind);
      if (found) oreFields.push(found);
      if (oreFields.length >= cfg.oreFieldCount) break;
    }
  } else if (kind === 'wadi-rum') {
    for (const [ax, az] of [[-.32,-.32],[.32,.32],[-.32,.32],[.32,-.32],[0,-.12],[0,.14],[-.34,0],[.34,0]]) {
      const found = findOreSpotNear(heights, samples, cellSize, size, waterLevel, ax * size, az * size, rng, oreFields, minSpacing * .72, kind);
      if (found) oreFields.push(found);
      if (oreFields.length >= cfg.oreFieldCount) break;
    }
  } else if (kind === 'frostbite-pass') {
    const anchors = [
      [-0.36, -0.34],
      [0.36, 0.34],
      [-0.34, 0.28],
      [0.34, -0.28],
      [0, -0.36],
      [0, 0.36],
      [0, 0],
    ];
    for (const [ax, az] of anchors) {
      const found = findOreSpotNear(heights, samples, cellSize, size, waterLevel, ax * size, az * size, rng, oreFields, minSpacing * 0.68, kind);
      if (found) oreFields.push(found);
      if (oreFields.length >= cfg.oreFieldCount) break;
    }
  }
  if(kind==='bellavista' && layout==='classic'){
    for(const [ax,az] of [[-.32,-.22],[.32,.22],[.32,-.22],[-.32,.22]]) {
      if(oreFields.length>=cfg.oreFieldCount)break;
      oreFields.push({x:ax*size,z:az*size,radius:30});
    }
  }
  // Use the outer fields for dense resource settings on the compact town map.
  const span=kind==='bellavista' && cfg.oreFieldCount>12 ? 1.72 : 1.4;
  let guard = 0;
  while (oreFields.length < cfg.oreFieldCount && guard++ < 6000) {
    const x = (rng() * span - span/2) * half;
    const z = (rng() * span - span/2) * half;
    const h = sampleHeightData(heights, samples, cellSize, x, z);
    if (h < waterLevel + 1.2) continue;
    if (kind==='bellavista' && Math.max(Math.abs(x),Math.abs(z)) < TOWN_EDGE+40) continue;
    if (isRealPlace(kind) && h > waterLevel + 24) continue;
    if (kind === 'manhattan' && layout === 'classic' && cityBlockAt(x/size,z/size,cellSize/size*3)) continue;
    const sx = Math.abs(sampleHeightData(heights, samples, cellSize, x + 3, z) - sampleHeightData(heights, samples, cellSize, x - 3, z)) / 6;
    const sz = Math.abs(sampleHeightData(heights, samples, cellSize, x, z + 3) - sampleHeightData(heights, samples, cellSize, x, z - 3)) / 6;
    if (Math.max(sx, sz) > 0.22) continue;
    if (oreFields.some((f) => (f.x - x) ** 2 + (f.z - z) ** 2 < minSpacing ** 2)) continue;
    oreFields.push({ x, z, radius: oreRadius(kind, rng) });
  }

  // --- splat weights: rock on steep slopes, dirt near shores/patches, ore stains, grass elsewhere ---
  const splat = new Uint8Array(samples * samples * 4);
  for (let gy = 0; gy < samples; gy++) {
    for (let gx = 0; gx < samples; gx++) {
      const i = gy * samples + gx;
      const wx = gx * cellSize - half;
      const wz = gy * cellSize - half;
      const hC = heights[i];
      const hL = heights[gy * samples + Math.max(gx - 1, 0)];
      const hR = heights[gy * samples + Math.min(gx + 1, samples - 1)];
      const hD = heights[Math.max(gy - 1, 0) * samples + gx];
      const hU = heights[Math.min(gy + 1, samples - 1) * samples + gx];
      const slope = Math.max(Math.abs(hR - hL), Math.abs(hU - hD)) / (2 * cellSize);

      const rockW = smoothstep(0.5, 1.05, slope);
      const shore = smoothstep(waterLevel + 2.2, waterLevel + 0.4, hC);
      const patch = smoothstep(0.56, 0.72, fbm2(wx * 0.011 + 91.4, wz * 0.011 + 13.2, seed ^ 0x1234, 3));
      let dirtW = Math.max(shore, patch * 0.85) * (1 - rockW);
      let adjustedRockW = rockW;
      if (kind === 'crater-oasis') {
        const r = Math.hypot(wx, wz);
        const angle = Math.atan2(wz, wx);
        const craterDust = smoothstep(size * 0.42, size * 0.12, r);
        const rim = smoothstep(size * 0.14, size * 0.22, r) * smoothstep(size * 0.36, size * 0.27, r);
        const diagonalScars = smoothstep(0.16, 0.025, Math.abs(Math.cos(angle * 2))) * smoothstep(size * 0.46, size * 0.08, r);
        adjustedRockW = Math.max(adjustedRockW, rim * 0.62);
        dirtW = Math.max(dirtW, craterDust * 0.42, diagonalScars * 0.72);
      } else if (kind === 'frostbite-pass') {
        const ridgeIce = smoothstep(0.34, 0.72, slope);
        const windScrape = smoothstep(0.58, 0.74, fbm2(wx * 0.018 - 28.4, wz * 0.018 + 44.9, seed ^ 0xf051, 3));
        const passIce = smoothstep(size * 0.15, size * 0.035, Math.abs(wz + Math.sin(wx * 0.006) * 38));
        adjustedRockW = Math.max(adjustedRockW, ridgeIce * 0.72);
        dirtW = Math.max(dirtW, windScrape * 0.34, passIce * 0.58);
      } else if (golanTerrain) {
        // Basalt boulder fields and exposed rock on the cones and canyon walls.
        const boulders = smoothstep(0.6, 0.78, fbm2(wx * 0.014 - 7.7, wz * 0.014 + 3.3, seed ^ 0x601a, 3));
        // Grassy cone flanks; only the steepest scarps and canyon walls show rock.
        adjustedRockW = Math.min(adjustedRockW, smoothstep(0.62, 1.05, slope) * 0.7);
        adjustedRockW = Math.max(adjustedRockW, boulders * 0.4);
        dirtW *= 0.4;
      } else if (kind === 'manhattan' && layout === 'classic') {
        const park = Math.abs(wx/size)<.12 && Math.abs(wz/size)<.21;
        adjustedRockW = cityBlockAt(wx/size,wz/size) ? 1 : 0;
        dirtW = park ? .06 : 1;
      } else if (kind === 'wadi-rum' || kind === 'monument-valley' || kind === 'cappadocia') {
        adjustedRockW = Math.max(rockW, smoothstep(20, 55, hC - waterLevel) * .65);
        dirtW = Math.max(dirtW, .18 + patch * .22);
      } else if (kind === 'natanz') {
        const r = Math.hypot(wx, wz);
        const mesaRim = smoothstep(size * 0.11, size * 0.17, r) * smoothstep(size * 0.25, size * 0.19, r);
        const gravel = smoothstep(0.42, 0.7, fbm2(wx * 0.006 + 17.3, wz * 0.006 - 9.9, seed ^ 0x9a7a, 3));
        adjustedRockW = Math.max(adjustedRockW, mesaRim * 0.55);
        dirtW = Math.max(dirtW, 0.28 + gravel * 0.38);
      }
      dirtW *= 1 - adjustedRockW;
      let oreW = 0;
      for (const f of oreFields) {
        const d = Math.hypot(wx - f.x, wz - f.z);
        oreW = Math.max(oreW, smoothstep(f.radius, f.radius * 0.5, d));
      }
      oreW *= 1 - adjustedRockW;
      dirtW *= 1 - oreW;
      const grassW = Math.max(0, 1 - adjustedRockW - dirtW - oreW);
      const sum = grassW + dirtW + adjustedRockW + oreW;
      splat[i * 4] = Math.round((grassW / sum) * 255);
      splat[i * 4 + 1] = Math.round((dirtW / sum) * 255);
      splat[i * 4 + 2] = Math.round((adjustedRockW / sum) * 255);
      splat[i * 4 + 3] = Math.round((oreW / sum) * 255);
    }
  }

  // --- walkability: true cliff edges and water block movement ---
  // Use the four physical cell edges rather than the full corner range. The old
  // min/max comparison treated a smooth diagonal hillside as a cliff because it
  // added the rise across both axes.
  const walkable = new Uint8Array(cells * cells);
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const i00 = cy * samples + cx;
      const h00 = heights[i00];
      const h10 = heights[i00 + 1];
      const h01 = heights[i00 + samples];
      const h11 = heights[i00 + samples + 1];
      const center = (h00 + h10 + h01 + h11) / 4;
      const maxEdgeRise = Math.max(
        Math.abs(h10 - h00),
        Math.abs(h01 - h00),
        Math.abs(h11 - h10),
        Math.abs(h11 - h01),
      );
      const cityBlock = kind === 'manhattan' && layout === 'classic' && cityBlockAt(((cx+.5)*cellSize-half)/size,((cy+.5)*cellSize-half)/size,cellSize/size*2);
      const blocked = cityBlock || maxEdgeRise > cellSize * MAX_WALKABLE_EDGE_GRADE || center < waterLevel + 0.25;
      walkable[cy * cells + cx] = blocked ? 0 : 1;
    }
  }

  const townLots = kind==='bellavista' ? cityLots(size,oreFields) : undefined;
  if(townLots) blockTownLots(walkable,cells,cellSize,townLots);
  if ((cfg.oreRichness ?? 1) > 1) for (const field of oreFields) field.richness = cfg.oreRichness;
  const hf: Heightfield = { kind, terrainLayout: layout, cells, cellSize, size, samples, waterLevel, maxHeight, heights, walkable, splat, oreFields };
  hf.townLots=townLots;
  hf.townRoofs=townLots?.filter(lot=>lot.roofAccess);
  initializeTerrainAdvantages(hf, seed);
  return hf;
}

function flattenDeploymentShelves(heights: Float32Array, samples: number, cellSize: number, size: number, armyCount: number): void {
  const half = size / 2;
  const innerRadius = Math.max(36, size * 0.045);
  const outerRadius = Math.max(70, size * 0.085);
  for (const [fx, fz] of [[-0.34, -0.34], [0.34, 0.34], [0.34, -0.34], [-0.34, 0.34], [0, -0.38], [0.38, 0], [0, 0.38]].slice(0, Math.max(4, Math.min(7, armyCount)))) {
    const centerX = size * fx;
    const centerZ = size * fz;
    const target = armyCount > 4 ? Math.max(sampleHeightData(heights, samples, cellSize, centerX, centerZ), 6) : sampleHeightData(heights, samples, cellSize, centerX, centerZ);
    const minX = Math.max(0, Math.floor((centerX - outerRadius + half) / cellSize));
    const maxX = Math.min(samples - 1, Math.ceil((centerX + outerRadius + half) / cellSize));
    const minZ = Math.max(0, Math.floor((centerZ - outerRadius + half) / cellSize));
    const maxZ = Math.min(samples - 1, Math.ceil((centerZ + outerRadius + half) / cellSize));
    for (let gz = minZ; gz <= maxZ; gz++) {
      const wz = gz * cellSize - half;
      for (let gx = minX; gx <= maxX; gx++) {
        const wx = gx * cellSize - half;
        const distance = Math.hypot(wx - centerX, wz - centerZ);
        if (distance >= outerRadius) continue;
        const blend = smoothstep(outerRadius, innerRadius, distance);
        const index = gz * samples + gx;
        heights[index] += (target - heights[index]) * blend;
      }
    }
  }
}

// Golan Heights (north = −z). A basalt plateau tilting up toward Mount Hermon,
// dotted with volcanic cones (Bental, Avital, Hermonit…), cut by the Zavitan
// and Yehudiya canyons, and dropping in a steep escarpment to the Sea of
// Galilee along the west edge. Bases sit in the four corners, clear of all of it.
const GOLAN_CONES = [
  { x: 0.08, z: -0.16, r: 0.17, h: 105 }, // Har Bental
  { x: 0.27, z: 0.0, r: 0.15, h: 92 }, // Har Avital
  { x: 0.0, z: 0.14, r: 0.14, h: 72 },
  { x: -0.16, z: -0.05, r: 0.13, h: 64 },
  { x: 0.12, z: 0.28, r: 0.11, h: 56 },
] as const;
const GOLAN_CANYONS = [
  { z: -0.02, amp: 0.035, freq: 9.5, phase: 0.4, x0: -0.46, x1: 0.06, width: 0.03, depth: 11 },
  { z: 0.22, amp: 0.03, freq: 8.0, phase: 1.9, x0: -0.46, x1: 0.0, width: 0.026, depth: 9 },
] as const;

function golanHeight(
  nx: number,
  nz: number,
  continent: number,
  plate: number,
  rolling: number,
  waterLevel: number,
  reliefScale: number,
): number {
  let g = 11 + (continent - 0.5) * 8 + (plate - 0.5) * 6 + rolling * 1.3;
  g += -nz * 22; // the plateau climbs toward Hermon
  // Hermon: a broad massif filling the northern skyline.
  const hermon = smoothstep(0.72, 0, Math.hypot(nx * 0.58, nz + 0.74));
  g += hermon * hermon * 270;
  for (const cone of GOLAN_CONES) {
    const d = Math.hypot(nx - cone.x, nz - cone.z);
    const body = smoothstep(cone.r, 0, d);
    const crater = smoothstep(cone.r * 0.24, cone.r * 0.06, d);
    // Broad flanks: most of the footprint is a gentle, drivable apron.
    g += cone.h * Math.pow(body, 1.6) - crater * cone.h * 0.16;
  }
  for (const canyon of GOLAN_CANYONS) {
    const along = smoothstep(canyon.x1, canyon.x1 - 0.08, nx) * smoothstep(canyon.x0 - 0.04, canyon.x0 + 0.04, nx);
    const center = canyon.z + Math.sin(nx * canyon.freq + canyon.phase) * canyon.amp;
    const cut = smoothstep(canyon.width, canyon.width * 0.3, Math.abs(nz - center));
    g -= cut * along * canyon.depth;
  }
  let h = waterLevel + g * reliefScale;
  // Sea of Galilee: an elongated north–south lake under the western escarpment.
  const lake = smoothstep(0.27, 0.215, Math.hypot(nx + 0.63, (nz - 0.05) * 0.72));
  h = h * (1 - lake) + (waterLevel - 6) * lake;
  return h;
}

function oreRadius(kind: MapConfig['kind'], rng: () => number): number {
  if (kind === 'crater-oasis') return 30 + rng() * 18;
  if (kind === 'frostbite-pass') return 28 + rng() * 16;
  return 26 + rng() * 14;
}

function findOreSpotNear(
  heights: Float32Array,
  samples: number,
  cellSize: number,
  size: number,
  waterLevel: number,
  anchorX: number,
  anchorZ: number,
  rng: () => number,
  existing: OreField[],
  minSpacing: number,
  kind: MapKind,
): OreField | undefined {
  for (let attempt = 0; attempt < 44; attempt++) {
    const radius = (rng() ** 0.7) * size * 0.075;
    const angle = rng() * Math.PI * 2;
    const x = Math.max(-size * 0.44, Math.min(size * 0.44, anchorX + Math.cos(angle) * radius));
    const z = Math.max(-size * 0.44, Math.min(size * 0.44, anchorZ + Math.sin(angle) * radius));
    const h = sampleHeightData(heights, samples, cellSize, x, z);
    if (h < waterLevel + 1.4) continue;
    const sx = Math.abs(sampleHeightData(heights, samples, cellSize, x + 4, z) - sampleHeightData(heights, samples, cellSize, x - 4, z)) / 8;
    const sz = Math.abs(sampleHeightData(heights, samples, cellSize, x, z + 4) - sampleHeightData(heights, samples, cellSize, x, z - 4)) / 8;
    if (Math.max(sx, sz) > 0.38) continue;
    if (existing.some((field) => (field.x - x) ** 2 + (field.z - z) ** 2 < minSpacing ** 2)) continue;
    return { x, z, radius: oreRadius(kind, rng) };
  }
  return undefined;
}

/** FNV-1a over all generated data — used by determinism tests. */
export function hashHeightfield(hf: Heightfield): number {
  let h = 0x811c9dc5 >>> 0;
  const mix = (v: number) => {
    h = Math.imul(h ^ v, 0x01000193) >>> 0;
  };
  const hu = new Uint32Array(hf.heights.buffer, hf.heights.byteOffset, hf.heights.length);
  for (let i = 0; i < hu.length; i++) mix(hu[i]);
  for (let i = 0; i < hf.walkable.length; i++) mix(hf.walkable[i]);
  for (let i = 0; i < hf.splat.length; i++) mix(hf.splat[i]);
  return h >>> 0;
}
