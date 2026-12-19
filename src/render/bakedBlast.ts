/** Offline impostor bake: lit 3D smoke lobes -> the existing single-sprite atlas.
 * Runs only during loading. Playback keeps the original texture/draw budget.
 */
export function paintBakedBlast(c: CanvasRenderingContext2D, tile: number, frames: number, columns: number): void {
  const noise=(i:number)=>{const n=Math.sin(i*127.1+311.7)*43758.5453;return n-Math.floor(n);};
  for(let f=0;f<frames;f++) {
    const age=f/(frames-1), grow=.15+.85*(1-Math.exp(-age*7));
    const lobes=Array.from({length:22},(_,i)=>{
      const a=noise(i+4)*Math.PI*2, r=Math.sqrt(noise(i+50));
      return {x:64+Math.cos(a)*r*27*grow+age*5,
        y:97-age*42+Math.sin(a)*r*23*grow,
        z:(noise(i+80)-.5)*28*grow,r:(10+noise(i+120)*11)*grow};
    });
    const image=c.createImageData(tile,tile), pixels=image.data;
    const fade=Math.min(1,(1-age)*4), hot=Math.max(0,1-age/.32);
    for(let y=2;y<tile-2;y++)for(let x=2;x<tile-2;x++) {
      let front=-Infinity, nx=0, ny=0,nz=0,coverage=0;
      const turbulence=Math.sin(x*.63+Math.sin(y*.24)*2+age*3)*.9+Math.sin(y*.76+x*.31)*.6;
      for(const l of lobes) {
        const dx=x-l.x,dy=y-l.y, radius=l.r+turbulence;
        const d=radius*radius-dx*dx-dy*dy;if(d<=0)continue;
        const depth=Math.sqrt(d),z=l.z+depth;
        coverage=Math.max(coverage,Math.min(1,depth*.45));
        if(z>front){front=z;nx=dx/radius;ny=dy/radius;nz=depth/radius;}
      }
      const dustX=(x-64-age*4)/(12+age*49),dustY=(y-100)/(2+age*7);
      const dust=Math.max(0,1-dustX*dustX-dustY*dustY)*Math.min(1,age*12)*(1-age)*.65;
      if(!coverage&&!dust)continue;
      const lit=Math.max(0,-nx*.48-ny*.64+nz*.44);
      const grain=Math.sin(x*1.7+y*2.1)*Math.sin(x*.8-y*1.3)*3;
      const shade=40+lit*79+age*17+grain;
      const inner=Math.max(0,1-Math.hypot((x-63)/(12+grow*15),(y-93+age*20)/(9+grow*11)));
      const fire=hot*inner*(.7+.3*Math.sin(x*.35+Math.sin(y*.48)*3+age*10));
      const alpha=Math.max(coverage*.94,dust)*fade;
      const i=(y*tile+x)*4;
      pixels[i]=shade*(1-fire)+255*fire+(dust>coverage?28:0);
      pixels[i+1]=(shade*.94)*(1-fire)+(105+hot*100)*fire+(dust>coverage?14:0);
      pixels[i+2]=(shade*.83)*(1-fire)+38*fire;
      pixels[i+3]=Math.round(alpha*255);
    }
    c.putImageData(image,(f%columns)*tile,Math.floor(f/columns)*tile);
  }
}
