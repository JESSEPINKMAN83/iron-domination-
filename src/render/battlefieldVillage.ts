import { BoxGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TextureLoader, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../sim/noise';
import { fbm2 } from '../sim/noise';
import type { RenderContext } from './renderer';

export const VILLAGE_PLOTS=Array.from({length:12},(_,i)=>({x:i%2?-29:29,z:-116+Math.floor(i/2)*46,width:15,depth:13}));
export const VILLAGE_BATCH_LIMIT=10;
const surfaceCache=new Map<string,CanvasTexture>();

export function villageTexture(kind:'ground'|'wall'|'roof'|'road'):CanvasTexture {
  const cached=surfaceCache.get(kind);if(cached)return cached;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const c=canvas.getContext('2d')!,rng=mulberry32(1800+kind.length);
  c.fillStyle={ground:'#777b52',wall:'#c5b89b',roof:'#796354',road:'#655f50'}[kind];c.fillRect(0,0,512,512);
  if(kind==='ground')for(let i=0;i<55;i++){
    const x=rng()*512,y=rng()*512,r=15+rng()*65,g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,i%3?'#66704488':'#a89a7066');g.addColorStop(1,'#777b5200');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  for(let i=0;i<18000;i++){
    c.globalAlpha=.04+rng()*.16;c.fillStyle=rng()>.5?'#ebdfb9':'#222e22';
    const size=kind==='ground'?1+rng()*5:1+rng()*2;c.fillRect(rng()*512,rng()*512,size,size*.6);
  }
  if(kind==='wall')for(let y=0;y<512;y+=64){
    c.globalAlpha=.16;c.fillStyle='#474940';c.fillRect(0,y,512,2);
    for(let x=(y%128?32:0);x<512;x+=96)c.fillRect(x,y,1,64);
  }
  if(kind==='roof')for(let y=0;y<512;y+=24){
    c.globalAlpha=.3;c.fillStyle='#2d302d';c.fillRect(0,y,512,3);c.fillStyle='#b09a7b';c.fillRect(0,y+3,512,2);
    for(let x=(y%48?12:0);x<512;x+=32)c.fillRect(x,y,1,24);
  }
  if(kind==='road')for(const x of [105,155,355,405]){
    c.globalAlpha=.18;c.fillStyle='#b4ac8c';c.fillRect(x,0,12,512);
    c.globalAlpha=.08;c.fillStyle='#171b16';c.fillRect(x+14,0,9,512);
  }
  c.globalAlpha=1;const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.wrapS=map.wrapT=RepeatWrapping;surfaceCache.set(kind,map);return map;
}

/** Fixed-size art sample: merged buildings and instanced props; no per-prop frame updates. */
export function createBattlefieldVillage(ctx:RenderContext,polished:boolean):Group {
  const root=new Group();root.name='village-art-sample';
  const material=(color:number,map?:CanvasTexture)=>ctx.setupLitMaterial(new MeshStandardMaterial({color,...(map?{map}:{}),roughness:.95}));
  const groundMap=polished?villageTexture('ground'):undefined;
  groundMap?.repeat.set(22,22);
  const groundGeometry=new PlaneGeometry(512,512,64,64);groundGeometry.rotateX(-Math.PI/2);
  const tint:number[]=[],p=groundGeometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),n=fbm2(x*.025,z*.025,713,3);
    const colour=new Color().setRGB(.8+n*.2,.85+n*.15,.74+n*.2);
    if(polished&&VILLAGE_PLOTS.some(plot=>Math.abs(x-plot.x)<9&&Math.abs(z-plot.z)<8))colour.multiplyScalar(.74);
    tint.push(colour.r,colour.g,colour.b);
  }
  groundGeometry.setAttribute('color',new Float32BufferAttribute(tint,3));
  const groundMaterial=material(0xffffff,groundMap);groundMaterial.vertexColors=polished;
  if(groundMap)groundMap.anisotropy=Math.min(4,ctx.renderer.capabilities.getMaxAnisotropy());
  const ground=new Mesh(groundGeometry,groundMaterial);
  if(!polished)(ground.material as MeshStandardMaterial).color.setHex(0x777b52);
  ground.name='village-ground';ground.position.y=-.03;ground.receiveShadow=true;root.add(ground);
  const roadMap=polished?villageTexture('road'):undefined;roadMap?.repeat.set(1,22);
  const road=new Mesh(new BoxGeometry(13,.06,370),material(0xffffff,roadMap));road.position.y=-.03;
  if(!polished)(road.material as MeshStandardMaterial).color.setHex(0x655f50);
  road.name='village-road';road.receiveShadow=true;root.add(road);
  const wall=material(0xffffff,polished?villageTexture('wall'):undefined),roof=material(0xffffff,polished?villageTexture('roof'):undefined);
  if(!polished){wall.color.setHex(0xc5b89b);roof.color.setHex(0x796354);}
  const trim=material(0x555444),glass=material(0x344747),stone=material(0x858574);
  const matrix=new Matrix4(),rng=mulberry32(774);
  const housePieces=new Map<MeshStandardMaterial,BufferGeometry[]>();
  for(let variant=0;variant<(polished?3:1);variant++){
  const extraHeight=variant===2?3.5:0;
  const plots=VILLAGE_PLOTS.filter((_,i)=>!polished||i%3===variant);
  const parts=new Map<MeshStandardMaterial,BufferGeometry[]>();
  function box(mat:MeshStandardMaterial,w:number,h:number,d:number,x:number,y:number,z:number,rx=0):void {
    const g=new BoxGeometry(w,h,d);g.rotateX(rx);g.translate(x,y,z);
    if(!parts.has(mat))parts.set(mat,[]);parts.get(mat)!.push(g);
  }
  box(wall,12,7+extraHeight,10,0,(7+extraHeight)/2,0);
  if(polished){
    if(variant!==1){
    const gable=new BoxGeometry(12,2.8,10),positions=gable.attributes.position;
    for(let i=0;i<positions.count;i++)if(positions.getY(i)>0)positions.setZ(i,0);
    gable.translate(0,8.4+extraHeight,0);gable.computeVertexNormals();parts.get(wall)!.push(gable);
    }else{
      box(roof,13,.45,11,0,7.2,0);box(stone,13,.6,.35,0,7.6,5.3);
      box(stone,13,.6,.35,0,7.6,-5.3);box(stone,.35,.6,10.5,-6.3,7.6,0);box(stone,.35,.6,10.5,6.3,7.6,0);
      box(trim,2.6,1.4,2.2,-3.5,8.1,-1.5);box(stone,2.8,.15,2.4,-3.5,8.85,-1.5);
      box(roof,8,.2,2.7,0,4.1,6,.08); // shopfront awning
    }
    // Pitched roof, chimneys, recessed windows, sills and downpipes share batches.
    for(const s of [-1,1]){
      if(variant!==1)box(roof,13,.35,6.3,0,8.35+extraHeight,s*2.55,s*.5);
      for(const x of [-3.7,0,3.7]){
        box(trim,1.85,2.4,.15,x,4.5,s*5.06);box(glass,1.45,2,.18,x,4.52,s*5.14);
        box(stone,2,.2,.52,x,3.25,s*5.2);box(trim,.08,2,.08,x,4.52,s*5.26);
        if(variant===2){
          box(trim,1.85,2.4,.15,x,8,s*5.06);box(glass,1.45,2,.18,x,8.02,s*5.14);box(stone,2,.2,.52,x,6.75,s*5.2);
        }
      }
      box(trim,.15,7,.15,s*5.8,3.5,5.1);
      box(stone,12.6,.45,.45,0,.23,s*5.13);
    }
    if(variant!==1){box(wall,1,3.2,1,-3.9,8.6+extraHeight,-1.5);box(stone,1.35,.25,1.35,-3.9,10.2+extraHeight,-1.5);}
    box(trim,1.8,2.8,.18,1.8,1.4,5.15);box(stone,2.3,.15,1,1.8,.1,5.4);
    box(trim,12.5,.12,.15,0,7,5.65);box(trim,12.5,.12,.15,0,7,-5.65);
    // A lived-in frontage, still merged into the same five house batches.
    box(stone,16,.12,2.3,0,.02,6.4);
    for(const side of [-1,1]){
      for(let i=0;i<5;i++)box(trim,.16,1.1,.16,side*7.4,.55,1+i*1.3);
      box(trim,.12,.12,6.6,side*7.4,.4,3.6);box(trim,.12,.12,6.6,side*7.4,.85,3.6);
      box(stone,.6,.7,.6,side*6.9,.35,7.1);
    }
  }else box(roof,12.6,.5,10.6,0,7.3,0);
  for(const [mat,geometries] of parts){
    const merged=mergeGeometries(geometries,false)!;geometries.forEach(g=>g.dispose());
    plots.forEach(plot=>{
      matrix.makeRotationY(plot.x>0?-Math.PI/2:Math.PI/2);matrix.setPosition(plot.x,0,plot.z);
      const piece=merged.clone().applyMatrix4(matrix),tint=new Color(0xffffff);
      if(mat===wall)tint.setHSL(.07+variant*.025,.08+variant*.05,.63+rng()*.22);
      if(mat===roof)tint.setHSL(.06,.1+variant*.03,.38+rng()*.14);
      const colours=new Float32Array(piece.attributes.position.count*3);
      for(let i=0;i<colours.length;i+=3){colours[i]=tint.r;colours[i+1]=tint.g;colours[i+2]=tint.b;}
      piece.setAttribute('color',new Float32BufferAttribute(colours,3));
      if(!housePieces.has(mat))housePieces.set(mat,[]);housePieces.get(mat)!.push(piece);
    });
    merged.dispose();
  }
  }
  // All three archetypes and twelve unique colours share five static draws.
  // Repeated moving props use instancing below; buildings need no frame updates.
  for(const [mat,pieces] of housePieces){
    const geometry=mergeGeometries(pieces,false)!;pieces.forEach(g=>g.dispose());mat.vertexColors=true;
    const mesh=new Mesh(geometry,mat);mesh.name='village-houses';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  }
  // Props stay capped even in the 500+ unit stress scenario.
  if(polished){
    const stones=new InstancedMesh(new IcosahedronGeometry(1,0),stone,96);
    for(let i=0;i<96;i++){
      const x=(i%2?1:-1)*(9+rng()*42),z=(rng()-.5)*275;
      matrix.makeScale(.18+rng()*.55,.1+rng()*.2,.2+rng()*.5);matrix.setPosition(x,.05,z);stones.setMatrixAt(i,matrix);
    }
    stones.receiveShadow=true;stones.computeBoundingSphere();root.add(stones);
    const trunks=new InstancedMesh(new BoxGeometry(.65,5,.65),trim,16);
    const leaves=new InstancedMesh(new IcosahedronGeometry(1,1),material(0x535e38),64);
    for(let i=0;i<16;i++){
      const x=(i%2?1:-1)*(45+rng()*15),z=-135+Math.floor(i/2)*38;
      matrix.makeTranslation(x,2.5,z);trunks.setMatrixAt(i,matrix);
      for(let lobe=0;lobe<4;lobe++){
        matrix.makeScale(2.3+rng(),2.6+rng(),2.3+rng());matrix.setPosition(x+Math.sin(lobe*2.4)*2.2,5.5+lobe*.8,z+Math.cos(lobe*2.4)*2);
        leaves.setMatrixAt(i*4+lobe,matrix);leaves.setColorAt(i*4+lobe,new Color().setHSL(.2,.22,.21+rng()*.09));
      }
    }
    for(const mesh of [trunks,leaves]){mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);}
  }
  root.updateMatrixWorld(true);root.traverse(o=>{o.matrixAutoUpdate=false;});
  return root;
}

/** Two colour maps and one normal map, all 1K; never streamed during combat. */
export async function loadVillagePhotography(root:Group,ctx:RenderContext,leanShading:boolean):Promise<void> {
  const loader=new TextureLoader();
  const [grass,mud,normal,wall,roof]=await Promise.all([
    loader.loadAsync(new URL('../dev/assets/battlefield/grass-colour.jpg',import.meta.url).href),
    loader.loadAsync(new URL('../dev/assets/battlefield/mud-colour.jpg',import.meta.url).href),
    leanShading?Promise.resolve(undefined):loader.loadAsync(new URL('../dev/assets/battlefield/grass-normal.jpg',import.meta.url).href),
    loader.loadAsync(new URL('../dev/assets/battlefield/wall-colour.jpg',import.meta.url).href),
    loader.loadAsync(new URL('../dev/assets/battlefield/roof-colour.jpg',import.meta.url).href),
  ]);
  const ground=(root.getObjectByName('village-ground') as Mesh).material as MeshStandardMaterial;
  const road=(root.getObjectByName('village-road') as Mesh).material as MeshStandardMaterial;
  for(const [map,repeatX,repeatY] of [[grass,34,34],[mud,4,100],[normal,34,34]] as const){
    if(!map)continue;map.wrapS=map.wrapT=RepeatWrapping;map.repeat.set(repeatX,repeatY);
    map.anisotropy=Math.min(4,ctx.renderer.capabilities.getMaxAnisotropy());
  }
  grass.colorSpace=mud.colorSpace=SRGBColorSpace;
  ground.map?.dispose();road.map?.dispose();ground.map=grass;road.map=mud;
  if(normal){ground.normalMap=normal;ground.normalScale.set(.5,.5);}
  ground.needsUpdate=road.needsUpdate=true;
  for(const [kind,photo] of [['wall',wall],['roof',roof]] as const){
    const map=villageTexture(kind);map.image=photo.image;map.needsUpdate=true;photo.dispose();
  }
}
