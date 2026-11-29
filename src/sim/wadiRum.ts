import { smoothstep } from './noise';

// A compressed, gameplay-scaled interpretation of Rum's sandstone massifs,
// rather than surveyed elevations. Long western/eastern blocks frame a broad
// north–south valley; detached southern towers leave several flanking routes.
const MASSIFS = [
  { x: -.205, z: -.13, rx: .105, rz: .23, height: 82 },
  { x: .185, z: -.15, rx: .105, rz: .21, height: 96 },
  { x: -.18, z: .205, rx: .08, rz: .10, height: 62 },
  { x: .16, z: .23, rx: .09, rz: .11, height: 74 },
  { x: -.39, z: .06, rx: .065, rz: .12, height: 48 },
  { x: .39, z: .035, rx: .065, rz: .15, height: 58 },
  { x: 0, z: -.41, rx: .07, rz: .05, height: 46 },
] as const;

export function wadiRumHeight(
  nx: number, nz: number, broadNoise: number, detail: number,
  waterLevel: number, relief: number,
): number {
  let rise = 7 + broadNoise * 3 + detail * .28;
  for (const block of MASSIFS) {
    const x = (nx - block.x) / block.rx;
    const z = (nz - block.z) / block.rz;
    // Superelliptic outlines give the blocks long, rounded cliff faces.
    const radius = Math.pow(x ** 4 + z ** 4, .25);
    const apron = smoothstep(1.5, .82, radius);
    const crown = smoothstep(1, .62, radius);
    rise += (apron * 7 + crown * block.height) * (1 + (broadNoise - .5) * .08);
  }
  return waterLevel + rise * relief;
}
