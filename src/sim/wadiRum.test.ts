import { describe, expect, it } from 'vitest';
import { mapConfig } from '../content/maps';
import { VEGETATION_COUNTS } from '../render/scatter';
import { generateHeightfield, hashHeightfield, sampleHeight } from './heightfield';

describe('Wadi Rum battlefield', () => {
  it('frames a dry, broad valley with taller sandstone massifs', () => {
    const cfg = { ...mapConfig('wadi-rum', 'small'), seed: 194600 };
    const hf = generateHeightfield(cfg);
    expect(hf.heights.every(h => h > hf.waterLevel)).toBe(true);
    const floor = sampleHeight(hf, 0, -.1 * hf.size);
    for (const x of [-.205, .185]) {
      expect(sampleHeight(hf, x * hf.size, -.13 * hf.size) - floor).toBeGreaterThan(55);
    }
    expect(hf.oreFields).toHaveLength(cfg.oreFieldCount);
    expect(hf.heights.length).toBe((cfg.cells + 1) ** 2);
    expect(hashHeightfield(generateHeightfield(cfg))).toBe(hashHeightfield(hf));
  });

  for (const [seed, relief] of [[1337, 100], [194600, 150], [619337, 50]]) {
    it(`connects starting bases and resource sites at relief ${relief}`, () => {
      const hf = generateHeightfield({ ...mapConfig('wadi-rum', 'small', 100, relief), seed });
      const at = (x: number, z: number) => Math.floor((z / hf.size + .5) * hf.cells) * hf.cells + Math.floor((x / hf.size + .5) * hf.cells);
      const starts = [[-.34,-.34],[.34,.34],[-.34,.34],[.34,-.34]].map(([x,z]) => at(x * hf.size,z * hf.size));
      const seen = new Uint8Array(hf.walkable.length);
      const queue = [starts[0]];
      seen[starts[0]] = 1;
      for (let cursor = 0; cursor < queue.length; cursor++) {
        const here = queue[cursor], x = here % hf.cells;
        for (const next of [x > 0 ? here - 1 : -1, x < hf.cells - 1 ? here + 1 : -1, here - hf.cells, here + hf.cells]) {
          if (next < 0 || next >= seen.length || seen[next] || !hf.walkable[next]) continue;
          seen[next] = 1; queue.push(next);
        }
      }
      for (const index of starts) expect(hf.walkable[index] && seen[index]).toBe(1);
      for (const ore of hf.oreFields) expect(seen[at(ore.x, ore.z)], `reachable ore ${ore.x}, ${ore.z}`).toBe(1);
      expect(queue.length / hf.walkable.length).toBeGreaterThan(.6);
    });
  }

  it('keeps vegetation sparser than the existing desert maps', () => {
    const total = (counts: Record<string, number>) => Object.values(counts).reduce((sum,n) => sum+n,0);
    expect(total(VEGETATION_COUNTS['wadi-rum'])).toBeLessThan(total(VEGETATION_COUNTS.natanz));
  });
});
