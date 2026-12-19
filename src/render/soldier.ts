import { legacyModelPreview, battlefieldPolishPreview } from './codeRedPreview';
import type { ArmyDoctrineId } from '../content/armyDoctrines';
// Procedural low-poly infantry rig. It stays render-only and keeps the
// turretPivot contract, but now reads as a small soldier: human proportions,
// helmet/goggles, camo uniform, kit silhouettes, held weapons, and cached refs
// for aim/recoil/death animation.
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, type BufferGeometry, type Material } from 'three';
import type { UnitVisualKind } from './unitKinds';

export interface SoldierMaterials {
  uniform: Material;
  gear: Material;
  skin: Material;
  gunmetal: Material;
  accent: Material;
  canvas: Material;
  lightBar: Material;
  visor: Material;
  muzzle: Material;
}

export interface SoldierRig {
  root: Group;
  torso: Group;
  chest: Mesh;
  abdomen: Mesh;
  hipL: Group;
  hipR: Group;
  kneeL: Group;
  kneeR: Group;
  bootL: Mesh;
  bootR: Mesh;
  shoulderL: Group;
  shoulderR: Group;
  elbowL: Group;
  elbowR: Group;
  rifle: Group;
  muzzleFlash: Mesh;
  backBlast?: Mesh;
  antenna?: Group;
  combatBike: Group;
  bikeSteering: Group;
  bikeWheels: Group[];
  kit: SoldierKit;
}

type SoldierKit = Extract<UnitVisualKind, 'rifle' | 'grenadier' | 'rocket' | 'sniper'>;

const sharedGeometryTag = 'ironDominionSharedUnitGeometry';
const helmetShell = new SphereGeometry(1,10,5,0,Math.PI*2,0,Math.PI*.58);
helmetShell.userData[sharedGeometryTag]=true;
const boxGeometryCache = new Map<string, BoxGeometry>();
const cylinderGeometryCache = new Map<string, CylinderGeometry>();

function markShared<T extends BufferGeometry>(geom: T): T {
  geom.userData[sharedGeometryTag] = true;
  return geom;
}

function sharedBoxGeometry(x: number, y: number, z: number): BoxGeometry {
  const key = `${x}:${y}:${z}`;
  let geom = boxGeometryCache.get(key);
  if (!geom) {
    geom = markShared(new BoxGeometry(x, y, z));
    boxGeometryCache.set(key, geom);
  }
  return geom;
}

function sharedCylinderGeometry(radiusTop: number, radiusBottom: number, height: number, radialSegments: number): CylinderGeometry {
  const key = `${radiusTop}:${radiusBottom}:${height}:${radialSegments}`;
  let geom = cylinderGeometryCache.get(key);
  if (!geom) {
    geom = markShared(new CylinderGeometry(radiusTop, radiusBottom, height, radialSegments));
    cylinderGeometryCache.set(key, geom);
  }
  return geom;
}

function box(x: number, y: number, z: number, material: Material, px: number, py: number, pz: number): Mesh {
  const mesh = new Mesh(sharedBoxGeometry(x, y, z), material);
  mesh.position.set(px, py, pz);
  return mesh;
}

function cyl(radiusTop: number, radiusBottom: number, height: number, segments: number, material: Material, px: number, py: number, pz: number): Mesh {
  const mesh = new Mesh(sharedCylinderGeometry(radiusTop, radiusBottom, height, segments), material);
  mesh.position.set(px, py, pz);
  return mesh;
}

function buildLeg(m: SoldierMaterials, side: 1 | -1): { hip: Group; knee: Group; boot: Mesh } {
  const hip = new Group();
  hip.position.set(side * 0.12, 0.98, 0);
  hip.add(cyl(battlefieldPolishPreview?.125:.085, battlefieldPolishPreview?.105:.068, 0.54, 8, m.uniform, 0, -0.27, 0));

  const knee = new Group();
  knee.position.set(0, -0.52, 0);
  knee.add(cyl(battlefieldPolishPreview?.1:.069, battlefieldPolishPreview?.075:.052, 0.48, 8, m.uniform, 0, -0.22, 0));
  knee.add(box(0.145, 0.11, 0.26, m.gear, 0, -0.18, 0.055)); // kneepad
  const boot=box(0.18, 0.1, 0.32, m.gear, 0, -0.48, 0.08);
  knee.add(boot);
  hip.add(knee);
  return { hip, knee, boot };
}

/** Level the boots and return the lift needed to put the lowest sole on
 * the ground. Both leg chains rotate around the local X axis. */
export function groundSoldierFeet(rig: SoldierRig): number {
  return -Math.min(soleHeight(rig.hipL,rig.kneeL,rig.bootL),soleHeight(rig.hipR,rig.kneeR,rig.bootR));
}

function soleHeight(hip:Group,knee:Group,boot:Mesh):number {
  const thigh=hip.rotation.x, shin=thigh+knee.rotation.x;
  boot.rotation.x=-shin;
  // Pivot at the ankle, preserving the toe offset while the shin swings.
  boot.position.y=-.48-.08*Math.sin(boot.rotation.x);
  boot.position.z=.08*Math.cos(boot.rotation.x);
  return hip.position.y+hip.scale.y*(knee.position.y*Math.cos(thigh)-.48*Math.cos(shin)-.05);
}

function buildArm(m: SoldierMaterials, side: 1 | -1, rotationZ: number): { shoulder: Group; elbow: Group } {
  const shoulder = new Group();
  shoulder.position.set(side * 0.3, 0.47, 0.02);
  shoulder.rotation.set(-0.78, 0, rotationZ);
  shoulder.add(cyl(battlefieldPolishPreview?.105:.075, battlefieldPolishPreview?.08:.058, 0.34, 8, m.uniform, 0, -0.16, 0));

  const elbow = new Group();
  elbow.position.set(0, -0.32, 0);
  elbow.rotation.x = -0.62;
  elbow.add(cyl(battlefieldPolishPreview?.08:.06, battlefieldPolishPreview?.055:.044, 0.29, 8, m.uniform, 0, -0.13, 0));
  elbow.add(box(0.105, 0.075, 0.1, m.skin, 0, -0.29, 0.02)); // palm
  elbow.add(box(0.045, 0.05, 0.055, m.skin, side * -0.045, -0.28, 0.07)); // thumb
  shoulder.add(elbow);
  return { shoulder, elbow };
}

function buildRifle(m: SoldierMaterials): { rifle: Group; muzzleFlash: Mesh } {
  const rifle = new Group();
  rifle.position.set(0.08, 0.31, 0.28);
  rifle.rotation.x = -0.08;
  rifle.add(box(0.045, 0.075, 0.66, m.gunmetal, 0, 0, 0.08));
  rifle.add(box(0.055, 0.12, 0.2, m.gear, 0, -0.015, -0.28)); // stock
  rifle.add(box(0.04, 0.14, 0.055, m.gunmetal, 0, -0.105, 0.05)); // magazine
  rifle.add(box(0.035, 0.06, 0.18, m.gear, 0, -0.08, 0.28)); // foregrip
  const barrel = cyl(0.014, 0.014, 0.36, 6, m.gunmetal, 0, 0.012, 0.58);
  barrel.rotation.x = Math.PI / 2;
  rifle.add(barrel);
  const muzzleFlash = box(0.16, 0.16, 0.16, m.muzzle, 0, 0.02, 0.82);
  muzzleFlash.visible = false;
  rifle.add(muzzleFlash);
  return { rifle, muzzleFlash };
}

function addSoldierBody(torso: Group, m: SoldierMaterials): { chest: Mesh; abdomen: Mesh } {
  const abdomen = cyl(0.21, 0.17, 0.34, 8, m.uniform, 0, 0.19, 0);
  abdomen.scale.z = 0.65;
  const chest = cyl(.235,.2,.42,8,m.uniform,0,.52,.005); chest.scale.z=.6;
  chest.rotation.x = -0.05;
  torso.add(abdomen, chest);
  const carrier=cyl(.255,.22,.34,8,m.gear,0,.44,.02);carrier.scale.z=.62;torso.add(carrier);
  for(const x of [-.145,-.048,.048,.145]) torso.add(box(.065,.14,.055,m.canvas,x,.43,.18));
  for(const side of [-1,1]) torso.add(box(.045,.28,.055,m.canvas,side*.16,.66,.11));
  torso.add(box(0.12, 0.035, 0.08, m.accent, 0, 0.62, 0.17)); // chest team strip
  torso.add(box(0.42, 0.055, 0.06, m.gear, 0, 0.12, 0.13)); // belt
  for (const x of [-0.14, 0, 0.14]) torso.add(box(0.075, 0.105, 0.055, m.gear, x, 0.02, 0.16));
  torso.add(box(0.085, 0.13, 0.065, m.gear, 0.22, 0.07, -0.02)); // canteen
  torso.add(box(0.08, 0.055, 0.08, m.skin, 0, 0.78, 0)); // short neck
  return { chest, abdomen };
}

function addHead(torso: Group, m: SoldierMaterials): void {
  const face = cyl(0.085, 0.065, 0.21, 8, m.skin, 0, 0.91, 0.015);
  face.scale.z = 0.9; torso.add(face); // smaller head
  torso.add(box(0.185, 0.055, 0.17, m.visor, 0, 0.955, 0.095)); // goggles
  torso.add(box(0.16, 0.035, 0.155, m.gear, 0, 0.895, 0.102)); // face shadow
  const helmet = new Mesh(helmetShell,m.uniform); helmet.position.set(0,1.025,0);
  helmet.scale.set(.157,.15,.17);
  torso.add(helmet);
  torso.add(box(0.25, 0.035, 0.09, m.uniform, 0, 1.03, 0.105)); // brim
  torso.add(box(0.055, 0.1, 0.09, m.uniform, -0.13, 1.0, 0.005));
  torso.add(box(0.055, 0.1, 0.09, m.uniform, 0.13, 1.0, 0.005));
  torso.add(box(0.23, 0.025, 0.175, m.uniform, 0, 1.055, 0.01)); // camo/team band
  torso.add(box(0.055, 0.05, 0.04, m.gear, 0, 1.055, 0.13)); // NVG mount
  torso.add(box(0.14, 0.022, 0.04, m.gear, 0, 0.84, 0.08)); // chin strap
}

function addShoulders(torso: Group, m: SoldierMaterials): void {
  torso.add(box(0.18, 0.09, 0.18, m.uniform, -0.31, 0.63, 0));
  torso.add(box(0.18, 0.09, 0.18, m.uniform, 0.31, 0.63, 0));
  torso.add(box(0.14, 0.035, 0.19, m.accent, -0.31, 0.685, 0));
}

function buildCombatBike(m: SoldierMaterials): { root: Group; steering: Group; wheels: Group[] } {
  const bike = new Group();
  bike.name = 'combatBikeUpgrade';
  const wheel = (z: number): Group => {
    const pivot = new Group();
    pivot.position.set(0, 0.43, z);
    const mesh = cyl(0.43, 0.43, 0.14, 12, m.gunmetal, 0, 0, 0);
    mesh.rotation.z = Math.PI / 2;
    pivot.add(mesh);
    return pivot;
  };
  const rearWheel = wheel(-0.82);
  const steering = new Group();
  steering.name = 'combatBikeSteering';
  steering.position.z = 0.65;
  const frontWheel = wheel(0.21);
  steering.add(frontWheel);
  const wheels = [rearWheel, frontWheel];
  bike.add(rearWheel, steering);
  const frame = box(0.15, 0.15, 1.42, m.accent, 0, 0.56, 0.04);
  frame.rotation.x = 0.06;
  bike.add(frame);
  const engine = box(0.56, 0.42, 0.56, m.gear, 0, 0.63, -0.08);
  bike.add(engine);
  for (const side of [-1, 1]) {
    const rearArm = box(0.07, 0.08, 0.78, m.gunmetal, side * 0.2, 0.5, -0.48);
    rearArm.rotation.x = -0.12;
    bike.add(rearArm);
    const fork = box(0.055, 0.66, 0.055, m.gunmetal, side * 0.18, 0.72, 0.03);
    fork.rotation.x = -0.18;
    steering.add(fork);
  }
  bike.add(box(0.42, 0.12, 0.42, m.canvas, 0, 0.91, -0.28));
  bike.add(box(0.5, 0.25, 0.46, m.accent, 0, 0.75, 0.2));
  steering.add(box(0.68, 0.09, 0.09, m.gunmetal, 0, 1.04, -0.03));
  steering.add(box(0.07, 0.58, 0.07, m.gunmetal, 0, 0.79, -0.03));
  steering.add(box(0.4, 0.32, 0.22, m.accent, 0, 0.7, 0.13));
  steering.add(box(0.27, 0.19, 0.12, m.lightBar, 0, 0.7, 0.26));
  // Fender silhouettes make wheel travel and steering much easier to read.
  bike.add(box(0.38, 0.07, 0.72, m.accent, 0, 0.87, -0.82));
  steering.add(box(0.38, 0.07, 0.72, m.accent, 0, 0.87, 0.21));
  // Exhaust and rear field packs add weight to the upgraded frame.
  bike.add(box(0.08, 0.08, 0.7, m.gunmetal, -0.3, 0.55, -0.35));
  bike.add(box(0.16, 0.2, 0.42, m.canvas, -0.32, 0.72, -0.55));
  bike.add(box(0.16, 0.2, 0.42, m.canvas, 0.32, 0.72, -0.55));
  bike.visible = false;
  return { root: bike, steering, wheels };
}

function applyKit(root: Group, torso: Group, rifle: Group, m: SoldierMaterials, kit: SoldierKit): { antenna?: Group; backBlast?: Mesh } {
  if (kit !== 'rifle') torso.add(box(0.035, 0.58, 0.045, m.gear, -0.16, 0.42, -0.16).rotateZ(-0.55)); // sling
  if (kit === 'grenadier') {
    torso.add(box(0.67, 0.18, 0.38, m.uniform, 0, 0.64, 0));
    torso.add(box(0.42, 0.55, 0.24, m.canvas, 0, 0.38, -0.29));
    torso.scale.x = 1.08;
    torso.rotation.y = 0.16;
    torso.add(box(0.5, 0.28, 0.3, m.gear, 0, 0.38, 0.02));
    torso.add(box(0.46, 0.06, 0.3, m.accent, 0, 0.53, 0.04));
    torso.add(box(0.19, 0.13, 0.08, m.gear, -0.17, 0.62, 0.16));
    torso.add(box(0.19, 0.13, 0.08, m.gear, 0.17, 0.62, 0.16));
    const drum = cyl(0.1, 0.1, 0.18, 12, m.gear, 0, -0.11, 0.07);
    drum.rotation.x = Math.PI / 2;
    rifle.add(drum);
    const launcher = cyl(0.05, 0.06, 0.72, 10, m.gunmetal, 0, -0.025, 0.22);
    launcher.rotation.x = Math.PI / 2;
    rifle.add(launcher);
    rifle.position.set(0.02, 0.22, 0.32);
    rifle.rotation.x = -0.28;
    rifle.scale.set(1.2, 1.08, 1.12);
    root.scale.set(1.05, 1.02, 1.05);
  } else if (kit === 'rocket') {
    torso.add(box(0.6, 0.13, 0.32, m.uniform, 0, 0.65, 0));
    torso.add(cyl(0.08, 0.08, 0.8, 8, m.uniform, 0.28, 0.52, -0.3));
    const pack = box(0.34, 0.58, 0.2, m.gear, 0, 0.42, -0.23);
    torso.add(pack);
    torso.add(box(0.3, 0.055, 0.21, m.accent, 0, 0.69, -0.35));
    for (const x of [-0.11, 0.11]) {
      const spare = cyl(0.024, 0.024, 0.56, 8, m.gunmetal, x, 0.46, -0.48);
      spare.rotation.x = Math.PI / 2;
      torso.add(spare);
    }
    const tube = cyl(0.068, 0.082, 1.24, 12, m.gunmetal, -0.02, 0.08, 0.46);
    tube.rotation.x = Math.PI / 2;
    rifle.add(tube);
    const backBlast = box(0.22, 0.22, 0.18, m.muzzle, -0.02, 0.08, -0.22);
    backBlast.visible = false;
    rifle.add(backBlast);
    rifle.position.set(0.0, 0.52, 0.33);
    rifle.rotation.x = 0.02;
    rifle.rotation.z = -0.05;
    rifle.scale.set(1.04, 1.06, 1.52);
    const antenna = new Group();
    antenna.name = 'kitAntenna';
    antenna.position.set(0.2, 0.73, -0.32);
    const whip = cyl(0.007, 0.011, 0.72, 5, m.gunmetal, 0, 0.36, 0);
    antenna.add(whip);
    torso.add(antenna);
    root.scale.set(0.98, 1.08, 0.98);
    return { antenna, backBlast };
  } else if (kit === 'sniper') {
    torso.add(box(0.65, 0.12, 0.48, m.uniform, 0, 0.72, -0.08));
    const cape = box(0.55, 0.82, 0.08, m.uniform, 0, 0.25, -0.24);
    cape.rotation.x = -0.18; torso.add(cape);
    torso.add(box(0.3, 0.24, 0.25, m.uniform, 0, 1.02, -0.03));
    rifle.scale.set(1.04, 0.98, 1.5);
    rifle.position.set(0.08, 0.42, 0.31);
    rifle.rotation.x = -0.16;
    const longBarrel = cyl(0.012, 0.012, 0.7, 6, m.gunmetal, 0, 0.016, 0.9);
    longBarrel.rotation.x = Math.PI / 2;
    const suppressor = cyl(0.026, 0.026, 0.2, 8, m.gunmetal, 0, 0.016, 1.34);
    suppressor.rotation.x = Math.PI / 2;
    rifle.add(longBarrel, suppressor, box(0.075, 0.06, 0.34, m.gunmetal, 0, 0.095, 0.2), box(0.08, 0.064, 0.018, m.accent, 0, 0.095, 0.39));
    torso.add(box(0.5, 0.045, 0.065, m.canvas, 0, 0.66, -0.15));
    root.scale.set(0.96, 1.07, 0.96);
  }
  return {};
}

const woodlandUniform = new MeshStandardMaterial({ color: 0x4d5840, roughness: 1 });
const kitUniforms = {
  rifle: new MeshStandardMaterial({ color: 0x59664a, roughness: 0.95 }),
  grenadier: new MeshStandardMaterial({ color: 0x887452, roughness: 0.95 }),
  sniper: new MeshStandardMaterial({ color: 0x414e38, roughness: 1 }),
  rocket: new MeshStandardMaterial({ color: 0x555b60, roughness: 0.95 }),
};

export function buildSoldier(m: SoldierMaterials, kit: SoldierKit = 'rifle', doctrine: ArmyDoctrineId = 'iron-legion'): SoldierRig {
  m = { ...m, uniform: battlefieldPolishPreview ? m.uniform : doctrine === 'expeditionary-force' ? usUniform : !legacyModelPreview && (doctrine === 'missile-command' || doctrine === 'drone-network') ? woodlandUniform : kitUniforms[kit] };
  const root = new Group();
  const combatBike = buildCombatBike(m);
  root.add(combatBike.root);

  const legL = buildLeg(m, -1);
  const legR = buildLeg(m, 1);
  root.add(legL.hip, legR.hip);
  root.add(box(0.38, 0.18, 0.23, m.gear, 0, 1.04, 0));

  const torso = new Group();
  torso.name = 'turretPivot';
  torso.position.set(0, 1.12, 0);
  const body = addSoldierBody(torso, m);
  addHead(torso, m);
  addShoulders(torso, m);

  if(battlefieldPolishPreview){
    body.chest.scale.z=.94;
    body.abdomen.scale.z=.88;
    torso.scale.z=1.12;
  }
  const rightArm = buildArm(m, 1, -0.22);
  const leftArm = buildArm(m, -1, 0.24);
  torso.add(rightArm.shoulder, leftArm.shoulder);
  const weapon = buildRifle(m);
  const kitRefs = applyKit(root, torso, weapon.rifle, m, kit);
  if (!legacyModelPreview && kit === 'rifle') {
    const east = doctrine === 'missile-command' || doctrine === 'drone-network';
    // Rifle identity without changing the firing origin or animation rig.
    weapon.rifle.name = doctrine === 'expeditionary-force' ? 'm4-carbine' : east ? 'ak-pattern-rifle' : 'tavor-bullpup';
    weapon.rifle.children.slice(0,4).forEach(child => { child.visible = false; });
    // Extend the receiver to the existing barrel without adding a mesh.
    const receiverLength=east?.57:.43, receiverCenter=east?.05:-.06;
    const extension=battlefieldPolishPreview?.41-(receiverCenter+receiverLength/2):0;
    weapon.rifle.add(box(.07,.12,receiverLength+extension,m.gunmetal,0,0,receiverCenter+extension/2));
    weapon.rifle.add(box(.06,.1,east?.24:.23,m.canvas,0,-.01,east?-.31:-.22));
    const magazine=box(.05,.18,.075,m.gunmetal,0,-.12,east?.12:-.19);
    magazine.rotation.x=east?-.3:0; weapon.rifle.add(magazine);
    weapon.rifle.add(box(.05,.08,.2,m.gear,0,.08,-.02));
    if (doctrine === 'expeditionary-force') { magazine.position.z=.05;weapon.rifle.add(box(.06,.08,.3,m.gunmetal,0,-.01,-.36)); }
  }
  if(!legacyModelPreview && doctrine === 'missile-command') {
    for(const x of [-.16,.12]) {
      torso.add(box(.12,.09,.015,m.canvas,x,.55,.14));
      torso.add(box(.09,.11,.015,m.gear,-x,.28,.145));
    }
  }
  if (doctrine === 'expeditionary-force') {
    torso.add(box(.025,.09,.13,usPatchWhite,-.34,.59,0));
    for (let i=0;i<3;i++)torso.add(box(.028,.01,.13,usPatchRed,-.34,.56+i*.027,0));
    torso.add(box(.03,.05,.055,usPatchBlue,-.34,.61,-.035));
  }
  if (doctrine === 'drone-network') {
    torso.add(box(.025,.055,.12,ukrainePatchBlue,-.34,.61,0),box(.025,.055,.12,ukrainePatchYellow,-.34,.555,0));
  }
  torso.add(weapon.rifle);
  root.add(torso);

  // Keep collision and movement dimensions independent of presentation scale.
  const presentationScale = battlefieldPolishPreview ? 1.08 : 1.22;
  for (const child of root.children) {
    if (child === combatBike.root) continue;
    child.position.multiplyScalar(presentationScale);
    child.scale.multiplyScalar(presentationScale);
  }

  return {
    root,
    torso,
    chest: body.chest,
    abdomen: body.abdomen,
    hipL: legL.hip,
    hipR: legR.hip,
    kneeL: legL.knee,
    kneeR: legR.knee,
    bootL: legL.boot,
    bootR: legR.boot,
    shoulderL: leftArm.shoulder,
    shoulderR: rightArm.shoulder,
    elbowL: leftArm.elbow,
    elbowR: rightArm.elbow,
    rifle: weapon.rifle,
    muzzleFlash: weapon.muzzleFlash,
    backBlast: kitRefs.backBlast,
    antenna: kitRefs.antenna,
    combatBike: combatBike.root,
    bikeSteering: combatBike.steering,
    bikeWheels: combatBike.wheels,
    kit,
  };
}

const ukrainePatchBlue = new MeshStandardMaterial({color:0x0057b7,roughness:1});
const ukrainePatchYellow = new MeshStandardMaterial({color:0xffd700,roughness:1});

const usUniform = new MeshStandardMaterial({color:0x9b9276,roughness:1});

const usPatchWhite = new MeshStandardMaterial({color:0xe7e1cb,roughness:1});
const usPatchRed = new MeshStandardMaterial({color:0x963f3b,roughness:1});
const usPatchBlue = new MeshStandardMaterial({color:0x334561,roughness:1});
