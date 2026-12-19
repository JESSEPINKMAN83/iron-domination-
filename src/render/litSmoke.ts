import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three';
import { mulberry32 } from '../sim/noise';
let shared:CanvasTexture|undefined;

/** Ray-integrated density and self-shadowing, baked once on the CPU during load.
 * Runtime smoke still uses the original capped sprite pool and one texture sample.
 */
export function litSmokeTexture():CanvasTexture {
  if(shared)return shared;
  const size=128,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const c=canvas.getContext('2d')!,image=c.createImageData(size,size),rng=mulberry32(91084);
  const lobes=Array.from({length:13},(_,i)=>({x:(rng()-.5)*.85,y:(rng()-.5)*.85,z:(rng()-.5)*.7,r:.32+rng()*.28}));
  function density(x:number,y:number,z:number):number {
    let field=0;
    for(const l of lobes){const dx=x-l.x,dy=y-l.y,dz=z-l.z;field=Math.max(field,1-(dx*dx+dy*dy+dz*dz)/(l.r*l.r));}
    if(field<=0)return 0;
    const turbulence=Math.sin(x*28+Math.sin(z*18)*2)*Math.sin(y*24+z*9)*.1+Math.sin(x*55-y*47+z*38)*.035;
    return Math.max(0,field+turbulence-.06)*2.8;
  }
  for(let py=2;py<size-2;py++)for(let px=2;px<size-2;px++){
    const x=(px/(size-1)-.5)*2,y=(py/(size-1)-.5)*2;
    let transmission=1,colour=0;
    for(let step=0;step<16;step++){
      const z=1-step*.133,d=density(x,y,z);if(d<=0)continue;
      const shadow=density(x-.12,y-.18,z+.12)+density(x-.24,y-.36,z+.24);
      const light=.25+.75*Math.exp(-shadow*.9);
      const opacity=1-Math.exp(-d*.35);
      colour+=transmission*opacity*light;transmission*=1-opacity;
      if(transmission<.015)break;
    }
    const alpha=1-transmission;if(alpha<.005)continue;
    const shade=Math.min(255,Math.round(colour/alpha*255));
    const i=(py*size+px)*4;image.data[i]=shade;image.data[i+1]=shade;image.data[i+2]=Math.round(shade*.96);image.data[i+3]=Math.round(alpha*255);
  }
  c.putImageData(image,0,0);shared=new CanvasTexture(canvas);shared.colorSpace=SRGBColorSpace;
  shared.generateMipmaps=false;shared.minFilter=shared.magFilter=LinearFilter;return shared;
}
