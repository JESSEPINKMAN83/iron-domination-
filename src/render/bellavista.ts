import {
  BufferGeometry, CanvasTexture, Color, MeshBasicMaterial, PlaneGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh,
  MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture,
} from 'three';
import { BLOCK, SQUARES, TOWN_LOTS, roofStair, type TownLot } from '../sim/bellavista';
import { mulberry32 } from '../sim/noise';
import type { RenderContext } from './renderer';

type Point = [number,number,number];

// One indexed mesh per surface, including the entire street furniture set.
// Bake directly into flat buffers instead of creating thousands of Object3Ds.
class Batch {
  private positions:number[]=[];
  private colors:number[]=[];
  private uv:number[]=[];
  private indices:number[]=[];
  private tint=new Color();
  quad(a:Point,b:Point,c:Point,d:Point,color:number,u=1,v=1,shade=1){
    const offset=this.positions.length/3;
    this.positions.push(...a,...b,...c,...d);
    const {r,g,b:blue}=this.tint.setHex(color);
    for(const f of [shade,shade,1,1])this.colors.push(r*f,g*f,blue*f);
    this.uv.push(0,0,u,0,u,v,0,v);
    this.indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
  }
  slab(x:number,y:number,z:number,w:number,d:number,color:number){
    const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2;
    this.quad([l,y,f],[r,y,f],[r,y,b],[l,y,b],color,w/5,d/5);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,shade=.85){
    const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,t=y+h;
    this.quad([l,y,f],[r,y,f],[r,t,f],[l,t,f],color,w/6,h/6,shade);
    this.quad([r,y,b],[l,y,b],[l,t,b],[r,t,b],color,w/6,h/6,shade);
    this.quad([l,y,b],[l,y,f],[l,t,f],[l,t,b],color,d/6,h/6,shade);
    this.quad([r,y,f],[r,y,b],[r,t,b],[r,t,f],color,d/6,h/6,shade);
    this.slab(x,t,z,w,d,color);
  }
  // Hipped tile roof. Each end narrows to a point on the ridge.
  roof(x:number,y:number,z:number,w:number,d:number,h:number,color:number){
    const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,t=y+h;
    const ridge=Math.max(0,w*.5-d*.32);
    const left:Point=[x-ridge,t,z],right:Point=[x+ridge,t,z];
    this.quad([l,y,f],[r,y,f],right,left,color,w/5,d/9);
    this.quad([r,y,b],[l,y,b],left,right,color,w/5,d/9);
    this.quad([l,y,b],[l,y,f],left,left,color,d/5,d/9);
    this.quad([r,y,f],[r,y,b],right,right,color,d/5,d/9);
  }
  foliage(shape:IcosahedronGeometry,x:number,y:number,z:number,w:number,h:number,color:number){
    const p=shape.attributes.position;
    const {r,g,b}=this.tint.setHex(color);
    for(let i=0;i<p.count;i++){
      const f=.63+.36*p.getY(i);
      this.indices.push(this.positions.length/3);
      this.positions.push(x+p.getX(i)*w,y+p.getY(i)*h,z+p.getZ(i)*w);
      this.colors.push(f*r,f*g,f*b);
      this.uv.push(0,0);
    }
  }
  mesh(ctx:RenderContext,name:string,map?:Texture){
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(this.positions,3));
    geo.setAttribute('color',new Float32BufferAttribute(this.colors,3));
    geo.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    geo.setIndex(this.indices);geo.computeVertexNormals();geo.computeBoundingSphere();
    const mat=ctx.setupLitMaterial(new MeshStandardMaterial({vertexColors:true,roughness:.92,...(map?{map}:{})}));
    const mesh=new Mesh(geo,mat);
    mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
    return mesh;
  }
}

export async function loadTownTextures(lean:boolean) {
  const loader=new TextureLoader();
  const [grass,dirt,wall,roof,normal]=await Promise.all([
    loader.loadAsync(new URL('../dev/assets/battlefield/grass-colour.jpg',import.meta.url).href),
    loader.loadAsync(new URL('../dev/assets/battlefield/mud-colour.jpg',import.meta.url).href),
    loader.loadAsync(new URL('../dev/assets/battlefield/wall-colour.jpg',import.meta.url).href),
    loader.loadAsync(new URL('../dev/assets/battlefield/roof-colour.jpg',import.meta.url).href),
    lean?undefined:loader.loadAsync(new URL('../dev/assets/battlefield/grass-normal.jpg',import.meta.url).href),
  ]);
  for(const tex of [grass,dirt,wall,roof,normal]){
    if(!tex)continue;
    tex.wrapS=tex.wrapT=RepeatWrapping;
    if(tex!==normal)tex.colorSpace=SRGBColorSpace;
  }
  return {grass,dirt,wall,roof,normal};
}

const plaster=[0xffedcc,0xe4a274,0xffce82,0xd0d9c0,0xf0eee0,0xd38667,0xe4c4a2];
const tile=[0xd29578,0xf4b896,0xc17e67,0xf7d5b3,0xec9968];
const awning=[0xbc4933,0x286663,0xc68a3e,0x5f7844];
const ivory=0xf3deb7, zinc=0x536365,stone=0xb9aa92;
export function buildBellavista(ctx:RenderContext,y:number,maps?:{wall:Texture;roof:Texture},lots:readonly TownLot[]=TOWN_LOTS,size?:number):Group{
  const group=new Group();
  group.name='Bellavista';group.position.y=y;
  const walls=new Batch(),roofs=new Batch(),trim=new Batch(),street=new Batch();
  const rng=mulberry32(7130);
  const pick=(colors:number[])=>colors[Math.floor(rng()*colors.length)];
  const shape=new IcosahedronGeometry(1,0);
  // All soft contact shadows share one baked alpha layer on the flat town pad.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const shade=canvas.getContext('2d')!;
  shade.setTransform(3,0,0,3,512,512);
  function shadow(x:number,z:number,w:number,d:number,blur:number){
    shade.fillStyle='rgba(32,24,18,.26)';
    shade.shadowColor='rgba(20,15,10,.74)';
    shade.shadowBlur=blur*3;
    shade.fillRect(x-w/2,z-d/2,w,d);
  }

  function tree(x:number,z:number,cypress=false){
    const h=6+rng()*4;
    shadow(x-1,z-1,3,3,2.2);
    street.box(x,0,z,.48,h*.63,.48,0x65503c);
    if(cypress)street.foliage(shape,x,h*.74,z,1.32,h*.67,0x416044);
    else for(let j=0;j<3;j++){
      const a=j*2.094;
      street.foliage(shape,x+Math.sin(a)*1.3,h*.66+rng()*1.5,z+Math.cos(a)*1.3,2+rng(),2.6,pick([0x859345,0x657d40,0x889659,0x52733c]));
    }
  }

  function building(lot:TownLot){
    const {x,z,width:w,depth:d,style,floors}=lot;
    const hotel=style==='hotel',hall=style==='hall',depot=style==='depot';
    const pitched=style==='villa'||hall||style==='shop'&&floors>1;
    const h=floors*3.9+.9,front=z+d/2;
    const stucco=hall?0xffe7bc:hotel?0xe3eef0:depot?0xd9cdbc:pick(plaster);
    const shutters=pick([0x385452,0x495944,0x693f37,0x4a6372]);
    shadow(x-.6,z-.4,w+2,d+2,4);
    street.box(x,0,z,w+3,.16,d+3,stone);
    if(style==='villa'){
      for(const s of [-1,1])street.box(x+s*(w/2-1.5),.18,front+.74,2.3,1,1.25,0x586735);
    }
    walls.box(x,.1,z,w,h-.1,d,stucco,.60);
    trim.box(x,.14,z,w+.22,.64,d+.22,0x887c6e);
    trim.box(x,h-.26,z,w+.7,.32,d+.7,ivory);
    if(pitched){
      const rise=Math.min(5,d*.27);
      roofs.roof(x,h,z,w+1.5,d+1.5,rise,pick(tile));
      trim.box(x+w*.29,h,z-1,1.1,rise+.7,1.2,0x975e47);
      trim.box(x+w*.29,h+rise+.7,z-1,1.4,.23,1.5,stone);
      trim.box(x,h+rise-.04,z,Math.max(.2,w-d*.64),.18,.24,0x97492d);
    }else{
      trim.slab(x,h+.08,z,w,d,depot?0x8a999a:0xafa99e);
      for(const s of [-1,1]){
        if (lot.roofAccess && s===1) {
          const gap=roofStair(lot).width;
          for(const side of [-1,1])trim.box(x+side*(w+gap)/4,h,z+s*(d-.34)/2,(w-gap)/2,.72,.34,ivory);
        } else trim.box(x,h,z+s*(d-.34)/2,w,.72,.34,ivory);
        trim.box(x+s*(w-.34)/2,h,z,.34,.72,d,ivory);
      }
      if(lot.roofAccess){
        buildStairs(lot);
      }else if(depot){
        for(let i=-2;i<=2;i++)trim.box(x+i*w/6,h+.1,z,w/11,.5,d*.8,0x52717a);
      }else{
        trim.box(x-w*.18,h,z,w*.32,2.1,d*.36,stone);
        trim.box(x-w*.18,h+2.1,z,w*.32+.5,.25,d*.36+.5,zinc);
        for(let i=0;i<2;i++)trim.box(x+w*.23,h,z+i*2.3,2.2,1.15,1.8,0x797971);
        if(hotel){
          trim.box(x,h,z,12,4,9,zinc);
          trim.box(x,h+4,z,13,.45,10,ivory);
          trim.box(x+3,h+4,z,.26,6,.26,0x414d50);
          trim.box(x+3,h+9.8,z,.48,.44,.48,0xe75239);
        }
      }
    }

    // Broad shadowed recesses with individual shutters or projecting balconies.
    for(let side=0;side<4;side++){
      const lateral=side>=2, dir=side%2?-1:1;
      const length=lateral?d:w, offset=(lateral?w:d)/2;
      const onFace=(u:number,base:number,out:number,width:number,height:number,depth:number,color:number)=>{
        trim.box(x+(lateral?dir*(offset+out):u),base,z+(lateral?u:dir*(offset+out)),
          lateral?depth:width,height,lateral?width:depth,color);
      };
      const bays=Math.max(2,Math.floor(length/(depot?6:4.1)));
      for(let floor=0;floor<floors;floor++){
        const bottom=floor*3.9;
        if(floor>0 && (hotel||style==='flats') && !lateral){
          onFace(0,bottom+.1,.64,length-.7,.32,1.7,ivory);
          onFace(0,bottom+.46,1.35,length-.9,.72,.15,hotel?0x42646a:0x807666);
          onFace(0,bottom+1.17,1.35,length,.12,.23,ivory);
        }
        for(let i=0;i<bays;i++){
          const u=length*((i+.5)/bays-.5);
          const door=side===0&&floor===0&&(i===Math.floor(bays/2)||depot);
          const width=depot?4:hotel?3.3:door?2.35:1.95;
          const sill=bottom+(door?.16:1.2);
          const pane=door?0x483b30:pick([0x253c43,0x3f5355,0x567280,0x2d4148,0x2c393e,0x9e8863]);
          onFace(u,sill,.04,width,door?3.05:2.18,.14,pane);
          if(!hotel && !depot){
            onFace(u,sill-.12,.14,width+.34,.18,.44,ivory);
            if(style==='villa'||style==='shop'){
              for(const s of [-1,1])onFace(u+s*(width/2+.22),sill,.1,.39,2.2,.17,shutters);
            }
          }
          if(!door && !depot)onFace(u,sill,.14,.10,2.18,.06,0xb9b6a5);
        }
      }
    }
    if(style==='shop'){
      const cloth=pick(awning);
      for(let i=0;i<13;i++){
        const sx=x+w*.9*((i+.5)/13-.5);
        trim.box(sx,3.32,front+.94,w*.9/13,.19,2,i%2?ivory:cloth);
        trim.box(sx,3.01,front+1.9,w*.9/13,.36,.14,i%2?ivory:cloth);
      }
    }
    if(hall){
      // A paved forecourt and paired canopies at the sides of the entrance.
      street.slab(x,.065,front+8,47,15,0xc3b59e);
      for(const s of [-1,1]){
        for(let k=0;k<3;k++){
          const sx=x+s*(6+k*6),sz=front+9;
          trim.box(sx,.08,sz,4.7,1.1,2.6,0x895f3f);
          for(const dx of [-2,2])trim.box(sx+dx,1.1,sz,.13,2.1,.13,zinc);
          trim.roof(sx,3.1,sz,5.65,4.4,1.3,k===1?ivory:s>0?0xbb4938:0x2e796d);
          shadow(sx,sz,5,4,1.3);
        }
        for(let j=0;j<4;j++)tree(x+s*23,z-13+j*8,true);
      }
      const tz=front-5;
      walls.box(x,h,tz,9,17,9,0xffde9b);
      for(const level of [h+7,h+16,h+17])trim.box(x,level,tz,10,.46,10,ivory);
      roofs.roof(x,h+17.5,tz,11,11,7,0x6a998f);
      trim.box(x,h+24,tz,.23,3,.23,zinc);
      for(const dir of [-1,1]){
        const face=tz+dir*4.6;
        trim.box(x,h+9,face,5.5,5.5,.26,zinc);
        trim.box(x,h+9.3,face+dir*.18,4.9,4.9,.15,ivory);
        trim.box(x,h+11.6,face+dir*.28,.26,2.15,.12,zinc);
        trim.box(x,h+11.6,face+dir*.28,1.65,.26,.12,zinc);
      }
      for(let j=-3;j<=3;j++)trim.box(x+j*4.7,.1,front+1,.8,7.7,.85,ivory);
      trim.box(x,7.8,front+1,32,.5,2.3,ivory);
    }
  }
  function buildStairs(lot:TownLot) {
    const {start,end,top,width,x}=roofStair(lot);
    const steps=Math.ceil(top/.22);
    const tread=(start-end)/steps;
    for(let i=0;i<steps;i++){
      const stairY=(i+1)*top/steps;
      const z=start-(i+.5)*tread;
      trim.box(x,stairY-.18,z,width+.18,.18,tread+.03,i%5===0?0xe7bd62:0x717878);
      if(i%4!==0 && i!==steps-1)continue;
      for(const side of [-1,1]){
        const rail=x+side*width/2;
        trim.box(rail,stairY,z,.10,1,.10,0xb88737);
        const span=Math.min(4,steps-i);
        for(let j=0;j<span;j++)trim.box(rail,stairY+.82+j*top/steps,z-j*tread,.10,.15,tread+.04,0xe7bd62);
      }
    }
    for(const side of [-1,1])trim.box(x+side*width/2,0,start,.2,2,.2,0xe7bd62);
  }
  for(const lot of lots) {
    if(Math.max(Math.abs(lot.x),Math.abs(lot.z))>150){
      street.slab(lot.x,.025,lot.z,lot.width+7,lot.depth+7,0xa6a098);
    }
    building(lot);
  }
  if(size!==undefined){
    const pitch=(size/2-168)/3;
    const streets=[0,76,-76];
    for(let i=0;i<3;i++)for(const side of [-1,1])streets.push(side*(158+i*pitch));
    for(const center of streets){
      street.slab(center,.02,0,center===0?15:11,size-.5,0x4e5356);
      street.slab(0,.021,center,size-.5,center===0?15:11,0x4e5356);
      for(let m=-size/2+12;m<size/2-8;m+=16){
        if(streets.some(other=>Math.abs(other-m)<10))continue;
        street.slab(center,.043,m,.22,4,0xdfc584);
        street.slab(m,.044,center,4,.22,0xdfc584);
      }
    }
  }

  // Pavement edges, crosswalks and trees follow the actual driveable grid.
  for(const cx of [-114,-38,38,114])for(const cz of [-114,-38,38,114]){
    for(const side of [-1,1]){
      street.box(cx,0,cz+side*28,58,.12,2.4,stone);
      street.box(cx+side*28,0,cz,2.4,.12,54,stone);
      for(const dx of [-26,26])tree(cx+dx,cz+side*26,Math.abs(cx)<BLOCK);
    }
    if(SQUARES.some(p=>p.x===cx&&p.z===cz)){
      street.slab(cx,.035,cz,48,48,0xc8bda7);
      for(const s of [-1,1])for(const n of [-12,0,12])tree(cx+s*22,cz+n);
    }
  }
  // Group plantings in gardens instead of a line of identical street trees.
  for(const [x,z] of [[-36,21],[-35,51],[35,46],[55,38],[17,-39],[60,-34],[-30,-59],[-48,-60],[74,108],[-116,-111],[-108,117],[-40,113],[42,116]]){
    for(let i=0;i<3;i++){
      const tx=x+rng()*6-3,tz=z+rng()*8-4;
      if(TOWN_LOTS.some(l=>Math.abs(tx-l.x)<l.width/2+2 && Math.abs(tz-l.z)<l.depth/2+2))continue;
      if(Math.min(Math.abs(tx),Math.abs(tz),Math.abs(Math.abs(tx)-BLOCK),Math.abs(Math.abs(tz)-BLOCK))<7)continue;
      tree(tx,tz);
    }
  }
  for(const axis of [0,1]){
    const stripe=(u:number,v:number,w:number,d:number,color:number)=>{
      if(axis)street.slab(v,.045,u,d,w,color);
      else street.slab(u,.045,v,w,d,color);
    };
    for(let i=-150;i<151;i+=10)if(Math.abs(i)%76>10 && Math.abs(i)%76<66)stripe(i,0,4,.26,0xe0c77a);
    for(const s of [-1,1]){
      for(let i=-5;i<=5;i++)stripe(i*1.26,s*11,.7,3,0xebe0cb);
      for(let i=-14;i<=14;i++){
        if(Math.abs(i)<2||Math.abs(Math.abs(i)-8)<2)continue;
        stripe(i*10,s*7,10,.19,ivory);
      }
      for(const u of [-139,-90,-62,-16,16,62,90,139]){
        const x=axis?9*s:u,z=axis?u:9*s;
        street.box(x,0,z,.24,5.6,.24,0x303c40);
        street.box(x,5.6,z,.66,.9,.66,0xffe2a2);
        street.box(x,6.5,z,.88,.23,.88,0x374543);
      }
    }
  }
  shape.dispose();
  const contact=new Mesh(new PlaneGeometry(1024/3,1024/3),new MeshBasicMaterial({
    map:new CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  }));
  contact.name='town-contact';contact.rotation.x=-Math.PI/2;contact.position.y=.025;
  const detail=trim.mesh(ctx,'facades');
  detail.castShadow=false; // Window mullions and trim need no separate shadow pass.
  group.add(walls.mesh(ctx,'plaster',maps?.wall),roofs.mesh(ctx,'tiles',maps?.roof),
    detail,street.mesh(ctx,'streets'),contact);
  group.updateMatrixWorld(true);
  group.traverse(node=>{node.matrixAutoUpdate=false;});
  return group;
}
