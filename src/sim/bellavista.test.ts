import { spawnTownSquad } from '../dev/townStart';
import { advanceTick } from '../match/advanceTick';
import { issueTacticOrder } from './tactics';
import { describe,expect,it } from 'vitest';
import { mapConfig, MAP_SIZE_IDS } from '../content/maps';
import { generateHeightfield, sampleHeight } from './heightfield';
import { TOWN_LOTS,TOWN_EDGE,SQUARES,roofStair } from './bellavista';
import { createGameSim, issueMoveOrder, spawnTankAt, stepSim } from './world';
import { terrainCell } from './terrainAdvantages';
import { spawnInfantryAt } from './economy';
import { manualFireAt } from './combat';
import { seedObjectives } from './objectives';
import { tacticalMapRasterForHeightfield, isPlaceableSpawn } from '../ui/tacticalMap';

describe('Bellavista skirmish',()=>{
  for(const size of MAP_SIZE_IDS)it('reserves streets, parcels and capture squares on '+size,()=>{
    const cfg=mapConfig('bellavista',size);
    const hf=generateHeightfield(cfg);
    expect(hf.oreFields).toHaveLength(cfg.oreFieldCount);
    for(const f of hf.oreFields)expect(Math.max(Math.abs(f.x),Math.abs(f.z))-f.radius).toBeGreaterThan(TOWN_EDGE);
    for(const lot of TOWN_LOTS){
      expect(sampleHeight(hf,lot.x,lot.z)).toBe(sampleHeight(hf,0,0));
      expect(hf.walkable[terrainCell(hf,lot.x,lot.z)]).toBe(0);
    }
    for(const at of [-152,-76,0,76,152])for(let i=-152;i<=152;i+=4){
      for(const p of [terrainCell(hf,at,i),terrainCell(hf,i,at)]){
        expect(hf.walkable[p]).toBe(1);
        expect(hf.terrainAdvantages!.roads[p]).toBe(1);
      }
    }
    const sim=createGameSim(hf);
    const sites=seedObjectives(sim,hf);
    expect(sites.length).toBe(3);
    sites.forEach((site,i)=>{
      const {x,z}=SQUARES[i];
      expect(Math.hypot(site.transform.x-x,site.transform.z-z)).toBeLessThan(2);
      expect(hf.walkable[terrainCell(hf,x,z)]).toBe(1);
      expect(sim.nav.isWalkableCell(hf.cells/2,hf.cells/2)).toBe(true);
    });
  });
  it('routes a tank around the hotel without driving through the building',()=>{
    const hf=generateHeightfield(mapConfig('bellavista','small')),sim=createGameSim(hf);
    const tank=spawnTankAt(sim,0,-48,'Town test',1);
    expect(issueMoveOrder(sim,[tank],76,-48)).toBe(true);
    let entered=false;
    for(let i=0;i<30*25;i++){
      stepSim(sim,hf,1/30);
      const {x,z}=tank.transform;
      if(Math.abs(x-38)<16 && Math.abs(z+48)<10)entered=true;
    }
    expect(entered).toBe(false);
    expect(Math.hypot(tank.transform.x-76,tank.transform.z+48)).toBeLessThan(6);
  });
  it('moves the entire opening squad and follows a replacement order',()=>{
    const hf=generateHeightfield(mapConfig('bellavista','small')),sim=createGameSim(hf);
    seedObjectives(sim,hf);
    const squad=spawnTownSquad(sim,1,true);
    const tick=(n:number)=>{
      for(let i=0;i<n;i++)advanceTick({sim,hf,economies:[],visions:[],commanders:[],autoFire:true,runCommanders:false});
    };
    const initial=squad.map(u=>u.transform.z);
    expect(issueMoveOrder(sim,squad,0,0)).toBe(true);
    tick(60);
    squad.forEach((unit,i)=>expect(unit.transform.z).toBeLessThan(initial[i]-5));
    expect(issueTacticOrder(sim,squad,[{x:0,z:76},{x:76,z:76}],{kind:'attack-through'})).toBe(true);
    tick(30*26);
    for(const unit of squad){
      const {x,z}=unit.transform;
      expect(Math.hypot(x-76,z-76),unit.name+' at '+x+','+z).toBeLessThan(18);
    }
  });
  it('lets possessed infantry climb, fire and return to street level',()=>{
    const hf=generateHeightfield(mapConfig('bellavista','small'));
    const sim=createGameSim(hf);
    const roof=hf.townRoofs![0];
    const stair=roofStair(roof);
    const ground=sampleHeight(hf,stair.x,stair.start);
    const unit=spawnInfantryAt(sim,stair.x,stair.start+1,1,'infantry');
    const move=(yaw:number,seconds:number)=>{
      unit.playerControlled={throttle:1,turn:0,aimYaw:yaw};
      for(let i=0;i<30*seconds;i++)stepSim(sim,hf,1/30);
    };
    // Try the wall beside the stairs first.
    unit.transform.x+=4;
    move(Math.PI,3);
    expect(unit.transform.y).toBeCloseTo(ground);
    expect(unit.transform.z).toBeGreaterThan(stair.end);
    unit.transform.x=stair.x;
    unit.transform.z=stair.start+1;
    move(Math.PI,4);
    expect(unit.transform.y).toBeCloseTo(ground+stair.top);
    expect(unit.transform.z).toBeGreaterThanOrEqual(roof.z-roof.depth/2);
    if(unit.turret) unit.turret.yaw=-Math.PI/2;
    expect(manualFireAt(sim,unit,unit.transform.x-20,unit.transform.z,'primary',ground+1)).toBe(true);
    expect(sim.events.at(-1)?.fromY).toBeGreaterThan(ground+stair.top);
    move(0,5);
    expect(unit.transform.z).toBeGreaterThan(stair.start);
    expect(unit.transform.y).toBeCloseTo(ground);
  });
  it('keeps custom base markers clear of the town',()=>{
    const hf=generateHeightfield(mapConfig('bellavista','small'));
    const raster=tacticalMapRasterForHeightfield('bellavista',hf,128);
    expect(isPlaceableSpawn(raster,{x:0,z:0})).toBe(false);
    expect(isPlaceableSpawn(raster,{x:.34,z:.34})).toBe(true);
  });
});
