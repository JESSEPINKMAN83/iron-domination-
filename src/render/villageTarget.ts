import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Entity } from '../sim/components';
import type { RenderContext } from './renderer';
import { villageTexture } from './battlefieldVillage';

/** Authored damage states swap on health changes; no runtime mesh fracturing. */
export class VillageTargetView {
  readonly root=new Group();
  private readonly states:Group[]=[];
  private stage=-1;
  constructor(ctx:RenderContext,private readonly entity:Entity,polished:boolean){
    this.root.position.set(entity.transform.x,0,entity.transform.z);
    const wall=ctx.setupLitMaterial(new MeshStandardMaterial({color:0xc9c2aa,map:polished?villageTexture('wall'):null,roughness:.96}));
    const roof=ctx.setupLitMaterial(new MeshStandardMaterial({color:0x948376,map:polished?villageTexture('roof'):null,roughness:.95}));
    const dark=ctx.setupLitMaterial(new MeshStandardMaterial({color:0x282e2a,roughness:1}));
    const rubble=ctx.setupLitMaterial(new MeshStandardMaterial({color:0x8b8473,roughness:1}));
    const frame=ctx.setupLitMaterial(new MeshStandardMaterial({color:0x5d6353,roughness:.92}));
    for(let stage=0;stage<3;stage++){
      const parts=new Map<MeshStandardMaterial,BufferGeometry[]>(),group=new Group();
      const box=(mat:MeshStandardMaterial,w:number,h:number,d:number,x:number,y:number,z:number,rx=0,ry=0)=>{
        const g=new BoxGeometry(w,h,d);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);
        if(!parts.has(mat))parts.set(mat,[]);parts.get(mat)!.push(g);
      };
      box(rubble,13,.3,11,0,.15,0);
      if(!polished&&stage<2){box(wall,12,7,10,0,3.5,0);box(roof,13,.35,11,0,7.2,0);}
      else if(stage<2){
        // Hollow interior and actual openings make damaged silhouettes readable.
        box(dark,11.7,.2,9.7,0,.3,0);box(wall,12,6.9,.38,0,3.45,-4.8);
        for(const side of [-1,1])box(wall,.38,6.9,10,side*5.8,3.45,0);
        for(const x of [-4.8,-1.5,2.2,5.5])if(stage===0||x<0)box(wall,1.1,7,.4,x,3.5,4.8);
        box(wall,12,2.3,.4,0,1.15,4.8);
        if(stage===0)box(wall,12,1.6,.4,0,6.2,4.8);
        for(const x of [-3.2,.3,3.9]){
          if(stage===1&&x>0)continue;
          box(frame,2.1,.18,.7,x,2.4,5);box(frame,.12,2.8,.1,x,3.9,4.9);
          box(dark,2,2.8,.08,x,3.9,4.65);
        }
        box(roof,13,.35,6.2,0,8.2,-2.5,-.5);
        if(stage===0)box(roof,13,.35,6.2,0,8.2,2.5,.5);
        else{
          box(roof,5,.3,5.3,-3.8,7.95,2.4,.57);
          box(dark,.2,.2,10,1,7.1,0);box(dark,.2,.2,10,3.8,6.95,0);
          box(dark,2.9,3.4,.06,1.5,3.8,4.62); // charred exposed room
        }
        box(wall,1,2.6,1,-4,8.6,-1.5);
      }else{
        for(const [x,z,w,d,h] of [[-5.6,0,.5,10,2.6],[0,-4.6,12,.5,2], [5.6,-2,.5,5,1.3]])box(wall,w,h,d,x,h*.5,z);
        for(let i=0;i<18;i++){
          const x=Math.sin(i*17.2)*5,z=Math.cos(i*9.3)*4;
          box(rubble,.6+(i%3)*.3,.4+(i%4)*.25,.7,x,.35+(i%3)*.2,z,i*.35,i*.7);
        }
        for(let i=0;i<3;i++)box(roof,3.2,.18,4.5,-3+i*3,.5+i*.22,1-i, .13+i*.17,i*.31);
        box(dark,6,.06,6,0,.35,0);
      }
      for(const [material,pieces] of parts){
        const geometry=mergeGeometries(pieces,false)!;pieces.forEach(g=>g.dispose());
        const mesh=new Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.updateMatrix();group.add(mesh);
      }
      group.visible=false;group.matrixAutoUpdate=false;this.states.push(group);this.root.add(group);
    }
    this.root.updateMatrix();this.root.matrixAutoUpdate=false;this.update();
  }
  update():void {
    const stage=this.entity.destroyed?2:this.entity.health!.current/this.entity.health!.max<.7?1:0;
    if(stage===this.stage)return;
    this.stage=stage;this.states.forEach((group,i)=>{group.visible=i===stage;});
  }
}
