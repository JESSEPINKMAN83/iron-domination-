import { BoxGeometry, CanvasTexture, Group, InstancedMesh, Matrix4, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { CITY_BLOCKS } from '../sim/realPlaces';
import { sampleHeight, type Heightfield } from '../sim/heightfield';

/** Static city cover: two instanced batches, with matching terrain occlusion. */
export function createCityBlocks(hf: Heightfield): Group {
  const group = new Group();
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#515f68'; ctx.fillRect(0,0,128,256);
  for (let y=8;y<256;y+=14) for (let x=6;x<128;x+=16) {
    ctx.fillStyle = (x+y)%3 ? '#9cb0b5' : '#3c4c58';
    ctx.fillRect(x,y,8,7);
  }
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
  const buildings = new InstancedMesh(new BoxGeometry(1,1,1),new MeshStandardMaterial({map:texture,roughness:.92}),CITY_BLOCKS.length);
  const roofs = new InstancedMesh(new BoxGeometry(1,1,1),new MeshStandardMaterial({color:'#38454d',roughness:1}),CITY_BLOCKS.length);
  const matrix = new Matrix4();
  CITY_BLOCKS.forEach((block,i) => {
    const x=block.x*hf.size,z=block.z*hf.size;
    const roof=sampleHeight(hf,x,z)+.5,base=hf.waterLevel+7;
    const width=block.width*hf.size+hf.cellSize*2,depth=block.depth*hf.size+hf.cellSize*2;
    matrix.makeScale(width,roof-base,depth); matrix.setPosition(x,(roof+base)/2,z); buildings.setMatrixAt(i,matrix);
    matrix.makeScale(width+.4,.8,depth+.4); matrix.setPosition(x,roof+.2,z); roofs.setMatrixAt(i,matrix);
  });
  buildings.receiveShadow=true; roofs.receiveShadow=true;
  group.add(buildings,roofs);
  return group;
}
