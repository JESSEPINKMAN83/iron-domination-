import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
/** Render-only Code Red silhouettes. Shared primitive geometry keeps the LOD bake cheap. */
import { BoxGeometry, CylinderGeometry, Group, Mesh, type Material } from 'three';
import type { ArmyDoctrineId } from '../content/armyDoctrines';
import { battlefieldPolishPreview } from './codeRedPreview';
const boxes = new Map<string, BoxGeometry>();
const cylinders = new Map<string, CylinderGeometry>();
const shared = <T extends BoxGeometry | CylinderGeometry>(g: T): T => { g.userData.ironDominionSharedUnitGeometry = true; return g; };
export function modelBox(parent: Group, name: string, m: Material, w: number, h: number, d: number, x = 0, y = 0, z = 0): Mesh {
  const key = `${w}:${h}:${d}`;
  if (!boxes.has(key)) boxes.set(key, shared(new BoxGeometry(w,h,d)));
  const part = new Mesh(boxes.get(key)!, m); part.name = name; part.position.set(x,y,z); parent.add(part); return part;
}
export function modelCylinder(parent: Group, name: string, m: Material, r: number, h: number, x = 0, y = 0, z = 0, sides = 10): Mesh {
  const key = `${r}:${h}:${sides}`;
  if (!cylinders.has(key)) cylinders.set(key, shared(new CylinderGeometry(r,r,h,sides)));
  const part = new Mesh(cylinders.get(key)!, m); part.name=name; part.position.set(x,y,z); parent.add(part); return part;
}
/** Chamfered silhouette using the same twelve-triangle box budget. */
export function modelArmor(parent: Group,name:string,m:Material,w:number,h:number,d:number,x=0,y=0,z=0): Mesh {
  const key=`armor:${w}:${h}:${d}`;
  if(!boxes.has(key)) {
    const geometry=new BoxGeometry(w,h,d);const positions=geometry.attributes.position;
    for(let i=0;i<positions.count;i++) if(positions.getY(i)>0) {positions.setX(i,positions.getX(i)*.76);positions.setZ(i,positions.getZ(i)*.86);}
    geometry.computeVertexNormals();boxes.set(key,shared(geometry));
  }
  const mesh=new Mesh(boxes.get(key)!,m);mesh.name=name;mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
interface ArmorMaterials { hull: Material; dark: Material; accent: Material; lightBar: Material; canvas: Material }
export function createCodeRedVehicle(kind: string, doctrine: ArmyDoctrineId, m: ArmorMaterials, gunmetal: Material, muzzleMaterial: Material, polished = battlefieldPolishPreview) {
  const root = new Group(); const turretPivot = new Group(); const barrelPivot = new Group();
  root.name = `${doctrine}:${kind}`;
  const east = doctrine === 'missile-command'; const ukraine = doctrine === 'drone-network'; const usa = doctrine === 'expeditionary-force'; const scout = kind === 'jackal' || kind === 'bradley'; const artillery = kind === 'mauler' || kind === 'bohdana' || kind === 'mlrs';
  const truck = (scout && kind !== 'bradley') || kind === 'bohdana' || (east && artillery); const wide = artillery ? 3.9 : scout ? 2.9 : 3.6; const length = artillery ? 6.6 : scout ? 4.7 : 5.5;
  root.userData.impactHull = { halfX: wide * 0.5 + (truck ? 0.02 : 0.67), halfZ: length * 0.5, topY: 1.23, sideY: truck ? 0.75 : 0.91, frontZ: length * 0.4 + 0.71, frontY: 1.15 };
  const b = (p: Group,n:string,w:number,h:number,d:number,x:number,y:number,z:number,mat:Material=m.hull) => modelBox(p,n,mat,w,h,d,x,y,z);
  if(kind==='m17' && !east) modelArmor(root,'merkava-sloped-hull',m.hull,wide,.9,length,0,.75,0);
  else b(root,'armored-hull',wide,.8,length,0,.72,0);
  b(root,'sloped-glacis',wide*.92,.32,1.35,0,1.05,length*.4).rotation.x=-.24;
  for (const side of [-1,1]) {
    if (!truck) {
      b(root,'track-belt',.64,.7,length*1.02,side*(wide*.5+.25),.4,0,m.dark);
      b(root,'side-skirt',.18,.6,length*.9,side*(wide*.5+.58),.91,0);
    }
    const axles = scout ? (east ? [-1.5,1.5] : [-1.65,-.55,.55,1.65]) : truck ? [-2.3,-.7,.8,2.3] : [-2,-1,0,1,2];
    for (const z of axles) {
      modelCylinder(root,'road-wheel',m.dark,truck?.52:.43,.4,side*(wide*.5+.24),.42,z,12).rotation.z=Math.PI/2;
      modelCylinder(root,'wheel-hub',gunmetal,.2,.42,side*(wide*.5+.24),.42,z).rotation.z=Math.PI/2;
    }
    b(root,'team-stripe',.06,.14,length*.75,side*(wide*.5+.6),1.05,0,m.accent);
    b(root,'headlamp',.28,.18,.12,side*wide*.34,1,length*.51,m.lightBar);
  }
  root.add(turretPivot); turretPivot.name='turretPivot'; turretPivot.position.set(0,1.3,scout ? -.4 : east ? 0 : -.85);
  if (kind === 'mlrs') {
    b(root,'m270-armored-cab',3.4,1.3,1.7,0,1.2,2.3);
    b(root,'m270-windshield',2.6,.4,.06,0,1.65,3.18,m.lightBar);
    barrelPivot.position.set(0,.8,-.2);barrelPivot.rotation.x=-.3;
    for(const side of [-1,1]) {
      b(barrelPivot,'rocket-pod',1.45,1.5,3.8,side*.85,.6,-.6);
      for(let x=0;x<2;x++)for(let y=0;y<3;y++)modelCylinder(barrelPivot,'rocket-tube-mouth',m.dark,.2,.08,side*.85-.3+x*.6,.2+y*.42,1.34,8).rotation.x=Math.PI/2;
    }
  } else if (kind === 'bradley') {
    b(root,'bradley-troop-compartment',2.7,.6,2.8,0,1.2,-.5);
    b(turretPivot,'bradley-turret',1.7,.7,1.7,0,.35,0);
    b(turretPivot,'tow-launcher',.6,.65,1.8,-1.1,.5,0,m.dark);
    barrelPivot.position.set(0,.4,.8);
  } else if (scout) {
    b(root,'crew-cabin',wide*.84,.65,2.4,0,1.25,.5);
    b(root,'split-windshield',wide*.65,.3,.07,0,1.5,1.73,m.lightBar);
    b(turretPivot,'remote-weapon-station',.9,.4,1.1,0,.7,0,m.dark);
    barrelPivot.position.set(0,.8,.2);
  } else if (kind === 'bohdana') {
    b(root,'bohdana-truck-cab',wide*.85,1.25,1.8,0,1.3,2.3);
    b(root,'bohdana-windshield',wide*.7,.4,.08,0,1.65,3.22,m.lightBar);
    b(turretPivot,'bohdana-gun-cradle',2.1,.6,2.4,0,.3,-.6,m.dark);
    barrelPivot.position.set(0,.9,.7);
  } else if (east && artillery) {
    b(root,'truck-cab',wide*.88,1.3,1.6,0,1.3,2.35);
    b(root,'cab-windows',wide*.76,.43,.08,0,1.65,3.19,m.lightBar);
    b(turretPivot,'launcher-cradle',2.5,.4,3,0,.25,-.9,m.dark);
    barrelPivot.position.set(0,.8,-.7); barrelPivot.rotation.x=-.35;
    for (const x of [-.65,.65]) for (const y of [0,.72]) {
      modelCylinder(barrelPivot,'fajr-launch-tube',m.hull,.32,3.8,x,y,0,12).rotation.x=Math.PI/2;
      modelCylinder(barrelPivot,'tube-mouth',m.dark,.27,.08,x,y,1.94,12).rotation.x=Math.PI/2;
    }
  } else if (usa && !artillery) {
    modelArmor(turretPivot,'abrams-angular-turret',m.hull,3.25,.8,3.4,0,.35,0);
    b(turretPivot,'abrams-rear-bustle',2.9,.6,1.3,0,.45,-1.6,m.canvas);
    for(const side of [-1,1]) b(turretPivot,'abrams-cheek',1.25,.6,1.5,side*.85,.35,.8).rotation.y=side*.25;
    b(root,'abrams-rear-engine-deck',2.5,.15,1.2,0,1.2,-1.9,m.dark);
    barrelPivot.position.set(0,.4,1.35);
  } else if (ukraine && !artillery) {
    modelArmor(turretPivot,'leopard-wedge-turret',m.hull,3.1,.8,3.3,0,.35,0);
    for(const side of [-1,1]) {
      b(turretPivot,'leopard-wedge-cheek',1.1,.65,1.8,side*.85,.4,.9).rotation.y=side*.3;
      b(turretPivot,'rear-stowage',.3,.6,1.2,side*1.4,.4,-1.1,m.canvas);
    }
    b(turretPivot,'commander-optic',.4,.35,.45,-.5,1,-.4,m.dark);
    barrelPivot.position.set(0,.4,1.4);
  } else if (east) {
    modelCylinder(turretPivot,'karrar-rounded-turret',m.hull,1.4,.7,0,.3,0,12).scale.set(1,.85,1.02);
    for (const side of [-1,1]) for(let i=0;i<4;i++) {
      const era = b(turretPivot,'era-block',.5,.32,.5,side*(.65+i*.19),.55,.94-i*.43,m.dark); era.rotation.y=side*.4;
    }
    barrelPivot.position.set(0,.3,1.1);
  } else {
    if(!artillery) {
      modelArmor(turretPivot,'merkava-faceted-turret',m.hull,3.05,.78,3.1,0,.35,0);
      for(const side of [-1,1]) {
        for(let i=0;i<3;i++) b(root,'modular-side-armor',.18,.62,1.25,side*(wide*.5+.65),.94,-1.8+i*1.5);
        b(turretPivot,'rear-stowage-basket',.38,.5,1.0,side*1.25,.42,-1.3,m.canvas);
        modelCylinder(turretPivot,'smoke-grenade-bank',m.dark,.12,.65,side*1.35,.48,.65,6).rotation.z=side*.6;
      }
      b(turretPivot,'panoramic-sight',.32,.42,.38,-.58,1.02,-.3,gunmetal);
      b(turretPivot,'sight-glass',.2,.14,.04,-.58,1.1,-.09,m.lightBar);
      b(turretPivot,'remote-machinegun',.16,.16,.9,.48,1.05,.3,gunmetal);
      b(root,'rear-engine-deck',2.3,.12,1.25,0,1.18,-1.9,m.dark);
    } else b(turretPivot,'rochev-turret',2.8,1.15,2.5,0,.3,0);
    for(const side of [-1,1]) {
      b(turretPivot,'wedge-cheek',1.2,.4,1.6,side*.8,.45,.55).rotation.y=side*.28;
      if(!ukraine && !usa) b(turretPivot,'trophy-radar',.32,.38,.42,side*1.43,.5,-.65,m.dark);
      if(!artillery) for(let i=0;i<4;i++) modelCylinder(turretPivot,'chain-ball-skirt',gunmetal,.09,.3,side*(.35+i*.27),-.18,-1.35,6);
    }
    for(let i=0;i<5;i++) b(root,'front-engine-grille',.28,.06,1.2,-.8+i*.4,1.24,1.5,gunmetal);
    barrelPivot.position.set(0,.35,1.1);
  }
  if (!(east && artillery) && kind !== 'mlrs') {
    const barrelLength = scout ? 1.65 : artillery ? 5.2 : 3.6;
    modelCylinder(barrelPivot,'gun-barrel',gunmetal,scout?.07:.14,barrelLength,0,0,barrelLength*.5,10).rotation.x=Math.PI/2;
    b(barrelPivot,'mantlet',scout?.3:.6,.4,.6,0,0,0,m.dark);
    if (artillery) b(barrelPivot,'muzzle-brake',.5,.3,.3,0,0,barrelLength,gunmetal);
  }
  const muzzleFlash=modelBox(barrelPivot,'muzzle-flash',muzzleMaterial,.5,.5,.8,0,0,scout?1.8:artillery?5.3:3.8); muzzleFlash.visible=false;
  turretPivot.add(barrelPivot);
  modelCylinder(turretPivot,'commander-hatch',m.dark,.36,.12,.6,.82,-.55);
  b(turretPivot,'faction-panel',.85,.12,.07,0,.6,1.3,m.accent);
  const antenna=new Group(); antenna.position.set(-wide*.4,1.2,-length*.38); root.add(antenna);
  modelCylinder(antenna,'radio-whip',gunmetal,.015,1.2,0,.6,0,5);
  if (polished && !scout && !artillery) {
    // All pieces merge into the existing hull/turret material batches below.
    // No extra model nodes, materials or per-wheel animation in the frame loop.
    for(const side of [-1,1]) {
      for(let i=0;i<6;i++) {
        b(root,'segmented-track-guard',.08,.36,.62,side*(wide*.5+.69),1.02,-2.1+i*.82);
        b(root,'track-cleat',.67,.07,.14,side*(wide*.5+.25),.79,-2.25+i*.85,gunmetal);
      }
      b(turretPivot,'stowage-strap',.08,.52,1.1,side*1.12,.48,-1.35,m.dark);
      modelCylinder(turretPivot,'smoke-discharger',m.dark,.11,.46,side*1.39,.57,.62,6).rotation.z=side*.65;
      b(root,'rear-tow-eye',.18,.2,.22,side*1.25,.6,-length*.5,gunmetal);
    }
    for(let i=0;i<7;i++)b(root,'engine-louvre',2.15,.025,.075,0,1.26,-2.3+i*.13,gunmetal);
    b(turretPivot,'panoramic-optic',.35,.35,.4,-.58,.96,-.35,m.dark);
    b(turretPivot,'optic-lens',.24,.13,.03,-.58,1.01,-.13,m.lightBar);
  }
  const roles: [string,Material][]=[...Object.entries(m),['metal',gunmetal]];
  for(const [part,parent] of [['hull',root],['turret',turretPivot],['barrel',barrelPivot]] as const) {
    for(const material of new Set(roles.map(([,m])=>m))) {
      const children=parent.children.filter((o):o is Mesh=>o instanceof Mesh && o.visible && o.material===material);
      if(children.length<2)continue;
      const key=`${doctrine}:${kind}:${part}:${roles.filter(([,m])=>m===material).map(([r])=>r).join(',')}:${polished}`;
      let geometry=mergedArmor.get(key);
      if(!geometry){const pieces=children.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix);});geometry=mergeGeometries(pieces,false)!;pieces.forEach(g=>g.dispose());geometry.userData.ironDominionSharedUnitGeometry=true;mergedArmor.set(key,geometry);}
      parent.remove(...children);const mesh=new Mesh(geometry,material);mesh.name=`${part}-panels`;parent.add(mesh);
    }
  }
  return {root,refs:{turretPivot,barrelPivot,barrelHomeZ:barrelPivot.position.z,muzzleFlash,groundDrive:true,antenna}};
}

const mergedArmor = new Map<string, import('three').BufferGeometry>();
