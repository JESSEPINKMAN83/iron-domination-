import { describe, expect, it } from 'vitest';
import { mapConfig, sanitizeMapId } from '../content/maps';
import { CITY_BLOCKS, REAL_PLACE_IDS } from './realPlaces';
import { generateHeightfield, sampleHeight, type Heightfield } from './heightfield';

function reachable(hf: Heightfield) {
  const index = (x: number,z: number) => Math.floor((z/hf.size+.5)*hf.cells)*hf.cells+Math.floor((x/hf.size+.5)*hf.cells);
  const starts = [[-.34,-.34],[.34,.34],[-.34,.34],[.34,-.34]].map(([x,z])=>index(x*hf.size,z*hf.size));
  const seen = new Uint8Array(hf.walkable.length), queue=[starts[0]]; seen[starts[0]]=1;
  for(let cursor=0;cursor<queue.length;cursor++) {
    const at=queue[cursor],x=at%hf.cells;
    for(const next of [x>0?at-1:-1,x<hf.cells-1?at+1:-1,at-hf.cells,at+hf.cells]) {
      if(next<0||next>=seen.length||seen[next]||!hf.walkable[next]) continue;
      seen[next]=1;queue.push(next);
    }
  }
  return {seen,starts,index};
}

describe('real-place battlefields',()=>{
  for(const kind of REAL_PLACE_IDS) for(const [seed,relief] of [[1337,100],[194600,150]]) {
    it(`${kind}: connects bases and ore at seed ${seed}, relief ${relief}`,()=>{
      expect(sanitizeMapId(kind)).toBe(kind);
      const cfg={...mapConfig(kind,'small',100,relief),seed};
      const hf=generateHeightfield(cfg),r=reachable(hf);
      expect(hf.heights.every(Number.isFinite)).toBe(true);
      expect(hf.oreFields).toHaveLength(cfg.oreFieldCount);
      for(const start of r.starts) expect(hf.walkable[start]&&r.seen[start],`start ${start}`).toBe(1);
      for(const ore of hf.oreFields) expect(r.seen[r.index(ore.x,ore.z)],`ore ${ore.x}, ${ore.z}`).toBe(1);
    });
  }
  it('keeps all three Suez crossings dry and the canal submerged between them',()=>{
    const hf=generateHeightfield(mapConfig('suez','small'));
    for(const z of [-.27,0,.27]) expect(sampleHeight(hf,Math.sin(z*9)*.018*hf.size,z*hf.size)).toBeGreaterThan(hf.waterLevel);
    expect(sampleHeight(hf,Math.sin(.135*9)*.018*hf.size,.135*hf.size)).toBeLessThan(hf.waterLevel);
  });
  it('blocks Manhattan city roofs while leaving the park accessible',()=>{
    const hf=generateHeightfield(mapConfig('manhattan','small')),r=reachable(hf);
    for(const b of CITY_BLOCKS) expect(hf.walkable[r.index(b.x*hf.size,b.z*hf.size)]).toBe(0);
    expect(r.seen[r.index(0,0)]).toBe(1);
  });
});
