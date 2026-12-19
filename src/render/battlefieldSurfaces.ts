import { CanvasTexture, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Material } from 'three';
import { mulberry32 } from '../sim/noise';

let paint: CanvasTexture | undefined;
/** Neutral wear multiplies the existing faction colour; one shared 256px map. */
export function weatheredPaint(): CanvasTexture {
  if (paint) return paint;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!, random = mulberry32(17031);
  c.fillStyle = '#c5c2b5'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const x=random()*256, y=random()*256, r=8+random()*35;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,`rgba(60,56,40,${.05+random()*.18})`);g.addColorStop(1,'rgba(60,56,40,0)');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  // Panel seams, sun-faded edges and dust streaks, baked once rather than decals.
  for (const y of [64,192]) {
    c.fillStyle='#68695f';c.fillRect(0,y,256,1);c.fillStyle='#dedbc7';c.fillRect(0,y+1,256,1);
  }
  for(let i=0;i<1200;i++) {
    c.globalAlpha=.08+random()*.15;c.fillStyle=random()>.5?'#eee7d1':'#333a33';
    c.fillRect(random()*256,random()*256,.5+random()*2,.5+random()*2);
  }
  c.globalAlpha=1;
  paint=new CanvasTexture(canvas);paint.colorSpace=SRGBColorSpace;paint.wrapS=paint.wrapT=RepeatWrapping;
  return paint;
}

/** Same materials/draw count. Deliberately leaves insignia and lamps readable. */
export function polishUnitMaterials<T extends Record<string, Material>>(materials: T): T {
  for (const role of ['hull','dark','canvas','uniform']) {
    const m=materials[role];if(!(m instanceof MeshStandardMaterial))continue;
    m.emissiveIntensity=0;
    if(role==='hull'||role==='canvas')m.map=weatheredPaint();
    m.roughness=role==='hull'?.88:.94;
  }
  for(const role of ['accent','lightBar']) {
    const m=materials[role];if(m instanceof MeshStandardMaterial){
      m.emissiveIntensity*=.3;
      if(role==='accent')m.color.lerp(new Color(0x828a76),.55);
    }
  }
  return materials;
}
