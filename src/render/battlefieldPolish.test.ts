import { buildBellavista } from './bellavista';
import { TOWN_LOTS } from '../sim/bellavista';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { createBattlefieldVillage, VILLAGE_BATCH_LIMIT } from './battlefieldVillage';
import { createCodeRedVehicle } from './codeRedModels';
import { polishUnitMaterials, weatheredPaint } from './battlefieldSurfaces';
import { paintBakedBlast } from './bakedBlast';
import type { RenderContext } from './renderer';
import { VillageTargetView } from './villageTarget';
import { buildSoldier, groundSoldierFeet } from './soldier';
import { litSmokeTexture } from './litSmoke';
import type { Entity } from '../sim/components';

vi.mock('./codeRedPreview',()=>({legacyModelPreview:false,battlefieldPolishPreview:true}));
beforeEach(()=>{
  const context=new Proxy({}, {get:(_,key)=>key==='createRadialGradient'?()=>({addColorStop:()=>undefined}):key==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):()=>undefined});
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})});
});
afterEach(()=>vi.unstubAllGlobals());
const ctx={setupLitMaterial:<T>(m:T)=>m,renderer:{capabilities:{getMaxAnisotropy:()=>16}}} as unknown as RenderContext;

describe('bounded battlefield polish',()=>{
  it('batches a full mixed-height town into five static meshes',()=>{
    const town=buildBellavista(ctx,9);
    expect(town.children.length).toBe(5);
    let triangles=0;
    for(const obj of town.children){
      const g=(obj as Mesh).geometry;
      expect(obj.matrixAutoUpdate).toBe(false);
      triangles+=(g.index?.count??g.attributes.position.count)/3;
      expect(g.attributes.position.array.every(Number.isFinite)).toBe(true);
    }
    expect(triangles).toBeLessThan(96000);
    expect(Math.max(...TOWN_LOTS.map(l=>l.floors))).toBeGreaterThanOrEqual(10);
    expect(Math.min(...TOWN_LOTS.map(l=>l.floors))).toBe(1);
    expect(new Set(TOWN_LOTS.map(l=>l.width*l.depth)).size).toBeGreaterThan(10);
  });
  it('keeps the complete varied village inside ten static batches',()=>{
    const village=createBattlefieldVillage(ctx,true);
    const meshes:Mesh[]=[];let triangles=0;
    village.traverse(o=>{
      expect(o.matrixAutoUpdate).toBe(false);
      if(o instanceof Mesh){meshes.push(o);triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o instanceof InstancedMesh?o.count:1);}
    });
    expect(meshes.length).toBeLessThanOrEqual(VILLAGE_BATCH_LIMIT);
    expect(triangles).toBeLessThan(35_000);
    expect(meshes.filter(m=>m.name==='village-houses')).toHaveLength(5);
  });
  it('shares wear maps across armies without adding per-unit materials',()=>{
    const m={hull:new MeshStandardMaterial(),canvas:new MeshStandardMaterial(),uniform:new MeshStandardMaterial(),dark:new MeshStandardMaterial(),accent:new MeshStandardMaterial()};
    expect(polishUnitMaterials(m)).toBe(m);
    expect(m.hull.map).toBe(m.canvas.map);expect(m.hull.map).toBe(weatheredPaint());
    expect(m.hull.emissiveIntensity).toBe(0);
    expect(m.accent.map).toBeNull();
  });
  it('swaps authored house damage states without allocating new geometry on impact',()=>{
    const entity={transform:{x:0,z:0,rot:0},health:{current:100,max:100}} as Entity;
    const view=new VillageTargetView(ctx,entity,true);
    const geometries:unknown[]=[];view.root.traverse(o=>{if(o instanceof Mesh)geometries.push(o.geometry);});
    expect(view.root.children.filter(o=>o.visible)).toEqual([view.root.children[0]]);
    entity.health!.current=60;view.update();expect(view.root.children.filter(o=>o.visible)).toEqual([view.root.children[1]]);
    entity.destroyed={remaining:20};view.update();expect(view.root.children.filter(o=>o.visible)).toEqual([view.root.children[2]]);
    for(let i=0;i<100;i++)view.update();
    const after:unknown[]=[];view.root.traverse(o=>{if(o instanceof Mesh)after.push(o.geometry);});
    expect(after).toEqual(geometries);
    expect(view.root.children.every(state=>state.children.length<=5)).toBe(true);
  });
  it('keeps one boot planted through the stride and crouch without sinking the other',()=>{
    const mat=new MeshStandardMaterial();
    const rig=buildSoldier({uniform:mat,gear:mat,skin:mat,gunmetal:mat,accent:mat,canvas:mat,lightBar:mat,visor:mat,muzzle:mat});
    for(const [hip,knee] of [[0,0],[-.49,.1],[-.7,.95],[-.86,1.54]]){
      rig.hipL.rotation.x=hip;rig.hipR.rotation.x=-hip-knee;
      rig.kneeL.rotation.x=knee;rig.kneeR.rotation.x=knee;
      rig.root.position.y=groundSoldierFeet(rig);
      rig.root.updateMatrixWorld(true);
      const feet=[rig.bootL,rig.bootR].map(boot=>{
        boot.geometry.computeBoundingBox();
        return boot.geometry.boundingBox!.clone().applyMatrix4(boot.matrixWorld).min.y;
      });
      expect(Math.min(...feet)).toBeCloseTo(0,5);
    }
  });
  it('shares a single 128px lit-smoke bake for every smoke emitter',()=>{
    const first=litSmokeTexture();
    expect(litSmokeTexture()).toBe(first);expect(first.image.width).toBe(128);expect(first.image.height).toBe(128);
  });
  for(const doctrine of ['iron-legion','missile-command','expeditionary-force','drone-network'] as const)it(`${doctrine} tank details keep the existing draw budget and share geometry`,()=>{
    const m={hull:new MeshStandardMaterial(),dark:new MeshStandardMaterial(),canvas:new MeshStandardMaterial(),accent:new MeshStandardMaterial(),lightBar:new MeshStandardMaterial()};
    const gun=new MeshStandardMaterial(),flash=new MeshBasicMaterial();
    const a=createCodeRedVehicle('m17',doctrine,m,gun,flash),b=createCodeRedVehicle('m17',doctrine,m,gun,flash);
    const visible:Mesh[]=[];a.root.traverse(o=>{if(o instanceof Mesh&&o.visible)visible.push(o);});
    expect(visible.length).toBeLessThanOrEqual(20);
    expect((a.root.getObjectByName('hull-panels') as Mesh).geometry).toBe((b.root.getObjectByName('hull-panels') as Mesh).geometry);
    expect(a.refs.barrelPivot.parent).toBe(a.refs.turretPivot);
    expect(a.refs.muzzleFlash.visible).toBe(false);
    const coarse=createCodeRedVehicle('m17',doctrine,m,gun,flash,false);
    const triangleCount=(root:typeof a.root)=>{let n=0;root.traverse(o=>{if(o instanceof Mesh&&o.visible)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});return n;};
    expect(triangleCount(coarse.root)).toBeLessThan(triangleCount(a.root));
  });
  it('bakes into the original atlas size with transparent borders and a clean final frame',()=>{
    const tiles:Uint8ClampedArray[]=[];
    const canvas={createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:(image:{data:Uint8ClampedArray})=>tiles.push(image.data)} as unknown as CanvasRenderingContext2D;
    paintBakedBlast(canvas,128,24,6);
    expect(tiles).toHaveLength(24);
    expect(tiles[0].length).toBe(128*128*4);
    for(const pixels of tiles)for(let x=0;x<128;x++){
      expect(pixels[x*4+3]).toBe(0);expect(pixels[((127*128)+x)*4+3]).toBe(0);
      expect(pixels[(x*128)*4+3]).toBe(0);expect(pixels[(x*128+127)*4+3]).toBe(0);
    }
    expect(tiles[8].some((v,i)=>i%4===3&&v>150)).toBe(true);
    expect(tiles[23].every((v,i)=>i%4!==3||v===0)).toBe(true);
  });
});
