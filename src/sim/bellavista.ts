// Metres in the same coordinate system as the heightfield. The renderer,
// navigation and resource placement share one town plan on every map size.
export const TOWN_EDGE = 160;
export const BLOCK = 76;
export const SQUARES = [{x:38,z:-114},{x:114,z:38},{x:-114,z:38}] as const;
export type TownStyle = 'villa'|'shop'|'flats'|'hotel'|'hall'|'depot';
export interface TownLot {
  x:number; z:number; width:number; depth:number; floors:number; style:TownStyle; roofAccess?: boolean;
}

function townPlan(): TownLot[] {
  const lots:TownLot[]=[];
  function add(style:TownStyle,x:number,z:number,width:number,depth:number,floors:number) {
    lots.push({style,x,z,width,depth,floors});
  }
  // A civic district and a taller hotel across the main avenue.
  add('hall',-39,-39,36,22,3);
  add('hotel',38,-48,32,20,10);
  add('shop',26,-21,17,10,1);
  add('shop',52,-21,17,10,2);
  add('flats',-51,39,20,38,6);
  add('shop',-23,24,14,14,2);
  add('shop',-23,52,14,15,1);
  add('flats',40,24,40,14,4);
  add('villa',23,51,14,13,2);
  add('shop',52,51,18,14,2);

  // Perimeter blocks range from detached houses to the rail warehouses.
  for(const x of [-114,-38,38,114]) for(const z of [-114,-38,38,114]){
    if(Math.max(Math.abs(x),Math.abs(z))<100)continue;
    if(SQUARES.some(p=>p.x===x&&p.z===z))continue;
    if(x===114 && z===-114){
      add('depot',x,z-12,45,20,2);
      add('depot',x+9,z+14,25,12,1);
      continue;
    }
    const side=x<0?-1:1;
    const outskirts=Math.abs(z)===114 && Math.abs(x)===114;
    if(!outskirts){
      add('flats',x,z-14,34,14,x<0?3:5);
    }else{
      add('villa',x-14,z-12,13,16,2);
      add('villa',x+14,z-15,11,10,1);
    }
    add(x>0?'shop':'villa',x-14,z+14,15,12,outskirts?1:2);
    if(x!==-114 || z!==114)add('villa',x+14,z+13,12+side*2,14,x<0?2:1);
  }
  return lots;
}

export const TOWN_LOTS=townPlan();

const DEPLOYMENT_YARDS = [[-.34,-.34],[.34,.34],[.34,-.34],[-.34,.34],[0,-.38],[.38,0],[0,.38]];

export function cityLots(size: number, ore: readonly { x:number; z:number; radius:number }[]): TownLot[] {
  const lots = [...TOWN_LOTS, {x:-37,z:-113,width:22,depth:12,floors:1,style:'depot',roofAccess:true} as const];
  // Keep the central street grid and extend it into larger outer blocks.
  const pitch = (size / 2 - 168) / 3;
  const centers = [-114,-38,38,114];
  for (const side of [-1,1]) for (let i=0;i<3;i++) centers.push(side*(158+(i+.5)*pitch));
  for (const x of centers) for (const z of centers) {
    if (Math.max(Math.abs(x),Math.abs(z)) < 150) continue;
    const clear = (px:number,pz:number,r:number) => Math.abs(px-x)<r+30 && Math.abs(pz-z)<r+30;
    if (DEPLOYMENT_YARDS.some(([ax,az])=>clear(ax*size,az*size,48))) continue;
    if (ore.some(field=>clear(field.x,field.z,field.radius+5))) continue;
    const variant = Math.abs(Math.round(x+z*3)) % 5;
    lots.push({x,z:z-9,width:variant===0?34:30,depth:variant===0?17:23,
      floors:variant===0?1:2+variant,style:variant===0?'depot':variant===1?'villa':'flats',roofAccess:variant===0});
    lots.push({x:x-16,z:z+17,width:17,depth:15,floors:variant%2+1,style:'shop'});
    lots.push({x:x+16,z:z+18,width:17,depth:14,floors:variant%3+1,style:variant>2?'flats':'villa'});
  }
  return lots;
}

export function roofStair(lot: TownLot) {
  const top = lot.floors*3.9+.98;
  const end = lot.z+lot.depth/2;
  return {x:lot.x, width:3.6, top, end, start:end+top*1.6};
}

/** Roofs and stairs form a single walkable surface for a possessed infantry unit. */
export function cityInfantrySurface(roofs: readonly TownLot[], x:number,z:number): number | undefined {
  for (const lot of roofs) {
    if (Math.abs(x-lot.x)<=lot.width/2 && Math.abs(z-lot.z)<=lot.depth/2) return roofStair(lot).top;
    const stair = roofStair(lot);
    if (Math.abs(x-stair.x)<stair.width/2 && z>=stair.end && z<=stair.start) {
      return (stair.start-z)/(stair.start-stair.end)*stair.top;
    }
  }
  return undefined;
}

export function townRoad(x:number,z:number,size?:number):boolean {
  const a=Math.abs(x), b=Math.abs(z);
  if(a<8||b<8)return true;
  if(Math.max(a,b)>TOWN_EDGE){
    if(size===undefined)return false;
    const pitch=(size/2-168)/3;
    return [a,b].some(p=>Math.abs(p-158-Math.round((p-158)/pitch)*pitch)<6 && p>=152
      || Math.abs(p-BLOCK)<6);
  }
  return Math.min(Math.abs(a-BLOCK),Math.abs(b-BLOCK),Math.abs(a-2*BLOCK),Math.abs(b-2*BLOCK))<6;
}

export function blockTownLots(walkable:Uint8Array,cells:number,cellSize:number,lots:readonly TownLot[]=TOWN_LOTS):void {
  // Inflate exterior walls to account for roof overhangs and vehicle clearance.
  for(const lot of lots){
    const from=(p:number)=>Math.max(0,Math.floor(p/cellSize+cells/2));
    const to=(p:number)=>Math.min(cells,Math.ceil(p/cellSize+cells/2));
    const x0=from(lot.x-lot.width/2-2),x1=to(lot.x+lot.width/2+2);
    const z0=from(lot.z-lot.depth/2-2),z1=to(lot.z+lot.depth/2+2);
    for(let row=z0;row<z1;row++)walkable.fill(0,row*cells+x0,row*cells+x1);
  }
}
