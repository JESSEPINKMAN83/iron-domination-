import { smoothstep } from './noise';

export const REAL_PLACE_IDS = ['monument-valley', 'cappadocia', 'lauterbrunnen', 'suez', 'manhattan'] as const;
export type RealPlaceKind = typeof REAL_PLACE_IDS[number];
export function isRealPlace(kind: string): kind is RealPlaceKind {
  return (REAL_PLACE_IDS as readonly string[]).includes(kind);
}

// Compressed geographical motifs, not survey coordinates. Each layout reserves
// connected deployment routes; recognisable forms live between those routes.
const BUTTES = [
  [-.18,-.16,.065,.085,78], [.14,-.12,.055,.075,88], [.03,.17,.08,.06,64],
  [-.31,.08,.045,.055,58], [.32,.17,.05,.07,70], [0,-.36,.04,.045,52],
] as const;
const SPIRES = Array.from({ length: 18 }, (_, i) => ({
  x: Math.sin(i * 2.399) * (.13 + (i % 4) * .065),
  z: Math.cos(i * 2.399) * (.13 + (i % 3) * .075),
  radius: .025 + (i % 3) * .009,
  height: 25 + (i % 5) * 7,
}));
export const CITY_BLOCKS = [-.26,-.17,-.08,.08,.17,.26].flatMap((z, row) =>
  [-.22,-.14,-.06,.06,.14,.22].flatMap((x, col) =>
    Math.abs(x) < .12 && Math.abs(z) < .21 ? [] : [{ x, z, width:.048, depth:.06, height:20 + ((row*7+col*11)%6)*6 }],
  ),
);
export function cityBlockAt(nx: number, nz: number, margin = 0): (typeof CITY_BLOCKS)[number] | undefined {
  return CITY_BLOCKS.find(b => Math.abs(nx-b.x) < b.width/2 + margin && Math.abs(nz-b.z) < b.depth/2 + margin);
}

export function realPlaceHeight(kind: RealPlaceKind, x: number, z: number, noise: number, detail: number, water: number, relief: number): number {
  const floor = water + 8 + detail * .3;
  if (kind === 'monument-valley') {
    let rise = 0;
    for (const [bx,bz,rx,rz,h] of BUTTES) {
      const r = Math.hypot((x-bx)/rx,(z-bz)/rz);
      rise += h*smoothstep(1,.48,r) + 8*smoothstep(1.7,.8,r);
    }
    return floor + (rise + noise*3)*relief;
  }
  if (kind === 'cappadocia') {
    let rise = noise * 6;
    for (const spire of SPIRES) {
      const t = Math.max(0,1-Math.hypot(x-spire.x,z-spire.z)/spire.radius);
      rise += spire.height * t ** .85;
    }
    // The central wash and outer ring remain broad vehicle routes.
    const wash = smoothstep(.025,.07,Math.abs(x + .035*Math.sin(z*18)));
    return floor + rise * wash * relief;
  }
  if (kind === 'lauterbrunnen') {
    const wall = smoothstep(.105,.25,Math.abs(x));
    const summit = 115 + noise*32 + 18*Math.sin(z*12)**2;
    const endPass = smoothstep(.045,.12,Math.abs(Math.abs(z)-.34));
    return floor + wall*summit*endPass*relief;
  }
  if (kind === 'suez') {
    const bend = .018*Math.sin(z*9);
    const channel = smoothstep(.065,.04,Math.abs(x-bend));
    // Three dry crossings are deliberately wide enough for formations. The
    // heightfield represents the deck as a land crossing; there is no naval layer.
    const crossings = Math.max(...[-.27,0,.27].map(at => smoothstep(.045,.025,Math.abs(z-at))));
    const dune = (noise*7 + detail*.45)*relief;
    const dry = floor + dune;
    return dry*(1-channel*(1-crossings)) + (water-5)*channel*(1-crossings);
  }
  const block = cityBlockAt(x,z);
  const island = 1-smoothstep(.29,.34,Math.abs(x + .025*Math.sin(z*6)));
  const crossings = smoothstep(.035,.015,Math.abs(Math.abs(z)-.34));
  const land = Math.max(island,crossings);
  const h = floor + (block?.height ?? 0)*relief;
  return h*land + (water-5)*(1-land);
}
