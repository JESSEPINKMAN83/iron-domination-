import { cityInfantrySurface } from './bellavista';
import { hasUnitUpgrade } from './upgrades';
import { groundSpeedMultiplier } from './terrainAdvantages';
import { oreFieldCapacity } from './heightfield';
import { artilleryCanMove, stepArtillery } from './artillery';
import { World, type Query, type With } from 'miniplex';
import { normalizeAngle, slewAngle } from './angles';
import type { Entity } from './components';
import { copyTransform } from './components';
import { type FlowField, NavigationGrid, type BlockedFootprint } from './flowfield';
import { sampleHeight, type Heightfield } from './heightfield';
import { mulberry32 } from './noise';
import { FLIGHT_MODELS } from '../content/flightModels';
import { startMusterPosition } from '../content/startPositions';
import { WEAPONS, type ProjectileKind, type WeaponKind } from '../content/phase4';
import { UNIT_ARSENALS } from '../content/unitArsenal';
import type { ImpactZone } from './impactModel';
import { presetFormationOffsets, type FormationPreset, rotateFormationOffset, tacticalFormationLayout } from './formations';
import { SpatialHash } from './spatialHash';
import { advanceTacticAfterArrival } from './tactics';
import { combatRankSpeedMultiplier } from './combatRank';

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const damp = (lambda: number, dt: number): number => 1 - Math.exp(-lambda * dt);
const ARRIVAL_EPSILON = 0.35;
const POSSESSION_BOOST_MULTIPLIER = 2;
export const RTS_SPRINT_MULTIPLIER = 1.65;
const BOOSTED_BUMP_MAX_HEIGHT_RANGE = 7.5;
const BOOSTED_BUMP_MAX_STEP = 5.8;
const SCOUT_TANK_TURN_RADIUS = 6.5;
const SCOUT_TANK_COLLISION_RADIUS = 1.9;
// Vehicle size still affects the arc, but the old cubic curve made a Mauler
// take an enormous, gameplay-limiting U-turn. A gentler curve preserves the
// visual weight difference without forcing heavy tanks into a huge detour.
const TRACKED_TURN_SIZE_EXPONENT = 1.7;
const TRACKED_TURNAROUND_START_ANGLE = Math.PI * 0.62;
const TRACKED_TURNAROUND_FINISH_ANGLE = Math.PI * 0.055;
const approach = (current: number, target: number, maxDelta: number): number => {
  const delta = target - current;
  if (Math.abs(delta) <= maxDelta) return target;
  return current + Math.sign(delta) * maxDelta;
};

export interface CombatEvent {
  kind: string;
  /** Exact weapon that produced this event. Projectile kinds are intentionally shared. */
  weaponKind?: WeaponKind;
  fromX: number;
  fromY?: number;
  fromZ: number;
  toX: number;
  toY?: number;
  toZ: number;
  sourceTeamId?: number;
  /** Broad launcher class used only for local sound selection. */
  sourceClass?: 'infantry' | 'vehicle' | 'aircraft' | 'tower';
  /** Render-only launcher identity; does not affect interception or damage. */
  sourceBuildingKind?: string;
  /** A real defense round tracking a strategic threat, not the threat itself. */
  strategicInterceptor?: boolean;
  /** Defending army for warnings or effects that are aimed at a team rather than one entity. */
  targetTeamId?: number;
  targetId?: number;
  targetLabel?: string;
  targetType?: string;
  targetBuildingKind?: string;
  targetHealth?: number;
  targetMaxHealth?: number;
  /** Defense entity that destroyed a strategic threat (strategic-missile-intercepted). */
  interceptorId?: number;
  /** Stable id used to keep strategic-missile flight FX and defense UI in sync. */
  strategicId?: number;
  /** Terrain-aware peak lift above the straight launch-to-impact line. */
  strategicLift?: number;
  damage: number;
  killed: boolean;
  /** flight time in seconds for ballistic launches ('bomb') */
  duration?: number;
  /** Cosmetic launch hold used to stagger a salvo without changing its route. */
  launchDelay?: number;
  /** Visual energy multiplier for player-fired high-velocity primary impacts. */
  impactScale?: number;
  trajectory?: 'arc' | 'drop' | 'flat' | 'homing';
  /** Guidance profile used by the renderer to mirror dodgeable homing flight. */
  homingSpeed?: number;
  homingTurnRate?: number;
  /** Original weapon and normalized physical force for per-target hit reactions. */
  impactKind?: string;
  force?: number;
  impactZone?: ImpactZone;
  impulseX?: number;
  impulseZ?: number;
  verticalImpulse?: number;
  angularImpulse?: number;
  topFactor?: number;
}

/** In-flight ballistic ordnance. Damage happens on impact, at the aimed location. */
export interface Projectile {
  kind: 'bomb' | 'tankBomb' | ProjectileKind;
  fromX: number;
  fromY?: number;
  fromZ: number;
  x?: number;
  y?: number;
  z?: number;
  toX: number;
  toY?: number;
  toZ: number;
  elapsed: number;
  duration: number;
  /** Seconds remaining before this projectile becomes active in the simulation. */
  launchDelay?: number;
  speed?: number;
  damageScale?: number;
  forceScale?: number;
  impactScale?: number;
  /** V-mode shot: preserve the commanded reticle point across minor terrain noise. */
  manualAim?: boolean;
  maxDistance?: number;
  weaponKind?: string;
  directTargetId?: number;
  trajectory?: 'arc' | 'drop' | 'flat' | 'homing';
  homing?: {
    targetId: number;
    speed: number;
    fizzleRange: number;
    remainingLifetime: number;
    traveledDistance: number;
    directionX: number;
    directionY: number;
    directionZ: number;
    turnRate: number;
  };
  teamId: number;
  attackerId: number;
  /** Long-range silo round eligible for dedicated missile-defense interception. */
  strategic?: boolean;
  /** Threat class used by layered defenses and flight rendering. */
  strategicProfile?: 'ballistic' | 'drone';
  /** Ember's local seeker. The marked point remains its fallback destination. */
  strategicSeeker?: {
    radius: number;
    fallbackX: number;
    fallbackY: number;
    fallbackZ: number;
    fallbackTargetTeamId: number;
    lockedTargetId?: number;
  };
  /** Terrain-aware peak lift above the straight launch-to-impact line. */
  strategicLift?: number;
  /** Stable id shared with interceptor rounds and strategic-missile combat events. */
  strategicId?: number;
  /** Only this defending army may automatically engage the strategic round. */
  strategicTargetTeamId?: number;
  /** Interception durability; separate from the warhead's ground damage. */
  strategicHealth?: number;
  strategicMaxHealth?: number;
  /** Small defense round that damages a strategic projectile instead of the ground. */
  strategicInterceptor?: {
    targetStrategicId: number;
    damage: number;
    sourceKind: 'tower' | 'aircraft';
  };
}

export interface ResourceNode {
  id: number;
  kind: 'oil';
  x: number;
  z: number;
  radius: number;
  capacity: number;
  remaining: number;
}

export interface GameSim {
  world: World<Entity>;
  nav: NavigationGrid;
  movers: Query<With<Entity, 'transform' | 'previousTransform' | 'velocity' | 'mover'>>;
  selectables: Query<With<Entity, 'transform' | 'selectable'>>;
  /** incrementally-maintained query of all buildings — avoids full-world rescans per tick */
  buildingsQuery: Query<With<Entity, 'building'>>;
  objectivesQuery: Query<With<Entity, 'objective'>>;
  events: CombatEvent[];
  projectiles: Projectile[];
  resourceNodes: ResourceNode[];
  tick: number;
  /** monotonically increasing entity id — sim-scoped so runs stay deterministic */
  nextEntityId: number;
  /** id → entity index, kept in sync with world add/remove for O(1) lookups */
  byId: Map<number, Entity>;
  /** Rebuilt broad-phase index shared by movement and combat hot paths. */
  spatial: SpatialHash<Entity>;
  rules: {
    autoCombat: boolean;
    autoDefense: boolean;
    allianceSides: Record<number, number>;
  };
}

export function createGameSim(hf: Heightfield, footprints: BlockedFootprint[] = []): GameSim {
  const world = new World<Entity>();
  const byId = new Map<number, Entity>();
  world.onEntityAdded.subscribe((entity) => {
    if (entity.id !== undefined) byId.set(entity.id, entity);
  });
  world.onEntityRemoved.subscribe((entity) => {
    if (entity.id !== undefined) byId.delete(entity.id);
  });
  const resourceNodes = hf.oreFields.map((field, index) => {
    const capacity = oreFieldCapacity(field);
    return {
      id: index + 1,
      kind: 'oil' as const,
      x: field.x,
      z: field.z,
      radius: field.radius,
      capacity,
      remaining: capacity,
    };
  });
  return {
    world,
    nav: new NavigationGrid(hf, footprints),
    movers: world.with('transform', 'previousTransform', 'velocity', 'mover'),
    selectables: world.with('transform', 'selectable'),
    buildingsQuery: world.with('building'),
    objectivesQuery: world.with('objective'),
    events: [],
    projectiles: [],
    resourceNodes,
    tick: 0,
    nextEntityId: 1,
    byId,
    spatial: new SpatialHash<Entity>(48),
    rules: {
      autoCombat: true,
      autoDefense: true,
      allianceSides: { 1: 1, 2: 2 },
    },
  };
}

export function allianceSide(sim: GameSim, teamId: number | undefined): number | undefined {
  if (teamId === undefined) return undefined;
  return sim.rules.allianceSides[teamId] ?? teamId;
}

export function areTeamsHostile(sim: GameSim, teamA: number | undefined, teamB: number | undefined): boolean {
  if (teamA === undefined || teamB === undefined) return false;
  return allianceSide(sim, teamA) !== allianceSide(sim, teamB);
}

/** O(1) entity lookup by id (see GameSim.byId). */
export function entityById(sim: GameSim, id: number | undefined): Entity | undefined {
  return id === undefined ? undefined : sim.byId.get(id);
}

export function spawnDebugTanks(sim: GameSim, hf: Heightfield, count = 120, seed = 0x2a11): Entity[] {
  const rng = mulberry32(seed);
  const spawned: Entity[] = [];
  // muster close to the player base so starting tanks actually defend it
  const anchor = startMusterPosition(hf.size, 1);
  const start = sim.nav.nearestWalkableCell(anchor.x, anchor.z, 96) ?? sim.nav.nearestWalkableCell(0, 0);
  if (!start) throw new Error('no walkable spawn cell');
  const center = sim.nav.cellCenter(start.x, start.y);
  let cursor = 0;
  let guard = 0;

  while (spawned.length < count && guard++ < count * 60) {
    const col = cursor % 15;
    const row = Math.floor(cursor / 15);
    cursor++;
    const x = center.x + (col - 7) * 4.6 + (rng() - 0.5) * 0.5;
    const z = center.z + row * 4.6 + (rng() - 0.5) * 0.5;
    const cell = sim.nav.nearestWalkableCell(x, z, 3);
    if (!cell) continue;
    const p = sim.nav.cellCenter(cell.x, cell.y);
    if (Math.hypot(p.x - x, p.z - z) > 4.5) continue;
    const entity = spawnTankAt(sim, p.x, p.z, `M-17 ${spawned.length + 1}`);
    spawned.push(entity);
  }
  return spawned;
}

export function spawnEnemyTanks(sim: GameSim, hf: Heightfield, count = 40): Entity[] {
  const spawned: Entity[] = [];
  const anchor = startMusterPosition(hf.size, 2);
  const start = sim.nav.nearestWalkableCell(anchor.x, anchor.z, 96) ?? sim.nav.nearestWalkableCell(0, 0);
  if (!start) return spawned;
  const center = sim.nav.cellCenter(start.x, start.y);
  let cursor = 0;
  let guard = 0;
  while (spawned.length < count && guard++ < count * 80) {
    const col = cursor % 10;
    const row = Math.floor(cursor / 10);
    cursor++;
    const x = center.x + (col - 5) * 5.2;
    const z = center.z + row * 5.2;
    const cell = sim.nav.nearestWalkableCell(x, z, 4);
    if (!cell) continue;
    const p = sim.nav.cellCenter(cell.x, cell.y);
    spawned.push(spawnTankAt(sim, p.x, p.z, `Ash Tank ${spawned.length + 1}`, 2));
  }
  return spawned;
}

interface TankVariant {
  primary: string;
  secondary?: string;
  primaryRange: number;
  secondaryRange?: number;
  secondarySalvoCount?: number;
  health: number;
  speed: number;
  radius: number;
  turretRate: number;
  vision: number;
}

const STANDARD_TANK: TankVariant = {
  primary: UNIT_ARSENALS.tank.primary,
  secondary: UNIT_ARSENALS.tank.secondary,
  primaryRange: WEAPONS[UNIT_ARSENALS.tank.primary].range,
  secondaryRange: WEAPONS[UNIT_ARSENALS.tank.secondary!].range,
  health: 100,
  speed: 18,
  radius: 2.2,
  turretRate: 2.2,
  vision: 120,
};

export function spawnTankAt(sim: GameSim, x: number, z: number, name: string, team = 1): Entity {
  return spawnTankVariantAt(sim, x, z, name, team, STANDARD_TANK);
}

export function spawnScoutTankAt(sim: GameSim, x: number, z: number, name: string, team = 1): Entity {
  return spawnTankVariantAt(sim, x, z, name, team, {
    primary: UNIT_ARSENALS['scout-tank'].primary,
    secondary: UNIT_ARSENALS['scout-tank'].secondary,
    primaryRange: WEAPONS[UNIT_ARSENALS['scout-tank'].primary].range,
    secondaryRange: WEAPONS[UNIT_ARSENALS['scout-tank'].secondary!].range,
    health: 72,
    speed: 24,
    radius: 1.9,
    turretRate: 3.4,
    vision: 142,
  });
}

export function spawnSiegeTankAt(sim: GameSim, x: number, z: number, name: string, team = 1): Entity {
  return spawnTankVariantAt(sim, x, z, name, team, {
    primary: UNIT_ARSENALS['siege-tank'].primary,
    secondary: UNIT_ARSENALS['siege-tank'].secondary,
    primaryRange: WEAPONS[UNIT_ARSENALS['siege-tank'].primary].range,
    secondaryRange: WEAPONS[UNIT_ARSENALS['siege-tank'].secondary!].range,
    health: 180,
    speed: 13,
    radius: 2.7,
    turretRate: 2.2,
    vision: 194,
  });
}

export function spawnArtilleryAt(sim: GameSim, x: number, z: number, name: string, team=1): Entity {
  const gun=spawnTankVariantAt(sim,x,z,name,team,{
    primary:'siegeShell',primaryRange:300,health:125,speed:10,radius:2.8,turretRate:1.4,vision:300,
  });
  gun.artillery={phase:'mobile',elapsed:0,deploy:false};
  gun.armor={kind:'light'};
  return gun;
}

function spawnTankVariantAt(sim: GameSim, x: number, z: number, name: string, team: number, variant: TankVariant): Entity {
  const primaryWeapon = { kind: variant.primary, range: variant.primaryRange, cooldown: 0 };
  return sim.world.add({
    id: sim.nextEntityId++,
    name,
    transform: { x, z, rot: Math.PI * 0.25 },
    previousTransform: { x, z, rot: Math.PI * 0.25 },
    velocity: { x: 0, z: 0 },
    health: { current: variant.health, max: variant.health },
    team: { id: team },
    selectable: { selected: false, type: 'tank', radius: variant.radius + 0.2 },
    mover: { speed: variant.speed, radius: variant.radius },
    weapon: primaryWeapon,
    weapons: {
      primary: primaryWeapon,
      secondary: variant.secondary
        ? { kind: variant.secondary, range: variant.secondaryRange ?? variant.primaryRange, cooldown: 0, salvoCount: variant.secondarySalvoCount }
        : undefined,
    },
    turret: { yaw: Math.PI * 0.25, turnRate: variant.turretRate },
    vision: { radius: variant.vision },
    possessable: { socketHeight: 2.4 },
    collider: { radius: variant.radius },
    armor: { kind: 'heavy' },
  });
}

export function spawnVultureAt(sim: GameSim, hf: Heightfield, x: number, z: number, name: string, team = 1): Entity {
  return spawnAircraftAt(sim, hf, x, z, name, team, {
    primary: UNIT_ARSENALS.vulture.primary,
    secondary: UNIT_ARSENALS.vulture.secondary,
    health: 160,
    speed: 46,
    cruiseAltitude: 28,
    minAGL: 6,
    maxAltitude: 90,
    climbRate: 14,
    primaryRange: WEAPONS[UNIT_ARSENALS.vulture.primary].range,
    secondaryRange: WEAPONS[UNIT_ARSENALS.vulture.secondary!].range,
    radius: 3.0,
    vision: 150,
  });
}

export function spawnWaspAt(sim: GameSim, hf: Heightfield, x: number, z: number, name: string, team = 1): Entity {
  return spawnAircraftAt(sim, hf, x, z, name, team, {
    primary: UNIT_ARSENALS.wasp.primary,
    secondary: UNIT_ARSENALS.wasp.secondary,
    health: 90,
    speed: 60,
    cruiseAltitude: 24,
    minAGL: 6,
    maxAltitude: 82,
    climbRate: 18,
    primaryRange: WEAPONS[UNIT_ARSENALS.wasp.primary].range,
    secondaryRange: WEAPONS[UNIT_ARSENALS.wasp.secondary!].range,
    radius: 2.5,
    vision: 172,
  });
}

export function spawnHammerheadAt(sim: GameSim, hf: Heightfield, x: number, z: number, name: string, team = 1): Entity {
  return spawnAircraftAt(sim, hf, x, z, name, team, {
    primary: UNIT_ARSENALS.hammerhead.primary,
    secondary: UNIT_ARSENALS.hammerhead.secondary,
    health: 230,
    agility: 1.25,
    speed: 34,
    cruiseAltitude: 34,
    minAGL: 8,
    maxAltitude: 96,
    climbRate: 10,
    primaryRange: WEAPONS[UNIT_ARSENALS.hammerhead.primary].range,
    secondaryRange: 188,
    secondarySalvoCount: UNIT_ARSENALS.hammerhead.secondarySalvoCount,
    radius: 3.8,
    vision: 138,
  });
}

interface AircraftVariant {
  agility?: number;
  primary: string;
  secondary?: string;
  primaryRange: number;
  secondaryRange?: number;
  secondarySalvoCount?: number;
  health: number;
  speed: number;
  radius: number;
  cruiseAltitude: number;
  minAGL: number;
  maxAltitude: number;
  climbRate: number;
  vision: number;
}

function spawnAircraftAt(sim: GameSim, hf: Heightfield, x: number, z: number, name: string, team: number, variant: AircraftVariant): Entity {
  const ground = sampleHeight(hf, x, z);
  const y = ground + variant.cruiseAltitude;
  const aircraftPrimaryWeapon = { kind: variant.primary, range: variant.primaryRange, cooldown: 0 };
  return sim.world.add({
    id: sim.nextEntityId++,
    name,
    transform: { x, y, z, rot: Math.PI * 0.25 },
    previousTransform: { x, y, z, rot: Math.PI * 0.25 },
    velocity: { x: 0, z: 0 },
    health: { current: variant.health, max: variant.health },
    team: { id: team },
    selectable: { selected: false, type: 'vulture', radius: variant.radius + 0.2 },
    mover: { speed: variant.speed, radius: variant.radius },
    flight: {
      cruiseAltitude: variant.cruiseAltitude,
      minAGL: variant.minAGL,
      maxAltitude: variant.maxAltitude,
      climbRate: variant.climbRate,
      pitchAttitude: 0,
      rollAttitude: 0,
      previousPitchAttitude: 0,
      previousRollAttitude: 0,
      model: 'gunship',
      agility: variant.agility,
      bank: 0,
      verticalVelocity: 0,
    },
    // primary shares one object with weapons.primary so cooldown ticks stay in sync
    weapon: aircraftPrimaryWeapon,
    weapons: {
      primary: aircraftPrimaryWeapon,
      secondary: variant.secondary
        ? { kind: variant.secondary, range: variant.secondaryRange ?? variant.primaryRange, cooldown: 0, salvoCount: variant.secondarySalvoCount }
        : undefined,
    },
    turret: { yaw: Math.PI * 0.25, turnRate: 4.0 },
    vision: { radius: variant.vision },
    possessable: { socketHeight: 1.6 },
    collider: { radius: variant.radius },
    armor: { kind: 'air' },
  });
}

export function issueMoveOrder(
  sim: GameSim,
  entities: Entity[],
  targetX: number,
  targetZ: number,
  attackMove = false,
  faceYaw?: number,
  formationSpread?: number,
  sprint = false,
): boolean {
  let issued = false;
  const movers = entities.filter((entity): entity is Entity & { mover: NonNullable<Entity['mover']> } => !!entity.mover && !entity.destroyed && artilleryCanMove(entity));
  if (movers.length === 0) return false;
  const effectiveSpread = faceYaw !== undefined && formationSpread !== undefined
    ? formationSpreadForEntities(movers, formationSpread)
    : formationSpread;
  const baseSpacing = formationBaseSpacing(movers);
  const tacticalLayout = faceYaw !== undefined && effectiveSpread !== undefined
    ? tacticalFormationLayout(movers.length, baseSpacing, effectiveSpread)
    : undefined;
  const spacing = formationSpacing(baseSpacing, movers.length, effectiveSpread);
  const width = formationWidth(movers.length, faceYaw);
  const groundReference = movers.find((entity) => !entity.flight);
  let targetPoint = groundReference ? walkableOrderPoint(sim, targetX, targetZ) : undefined;
  let flow = targetPoint ? sim.nav.flowTo(targetPoint.x, targetPoint.z) : undefined;
  if (groundReference && targetPoint && flow) {
    const referenceCell = sim.nav.worldToCell(groundReference.transform.x, groundReference.transform.z);
    if (flow.distance[sim.nav.index(referenceCell.x, referenceCell.y)] < 0) {
      const originCell = sim.nav.nearestWalkableCellGlobal(groundReference.transform.x, groundReference.transform.z);
      if (originCell) {
        const origin = sim.nav.cellCenter(originCell.x, originCell.y);
        const component = sim.nav.flowTo(origin.x, origin.z);
        targetPoint = connectedWalkableOrderPoint(sim, targetX, targetZ, component);
        flow = targetPoint ? sim.nav.flowTo(targetPoint.x, targetPoint.z) : undefined;
      }
    }
  }

  const centerX = movers.reduce((sum, unit) => sum + unit.transform.x, 0) / movers.length;
  const centerZ = movers.reduce((sum, unit) => sum + unit.transform.z, 0) / movers.length;
  const preset = movers[0].mover.formationPreset;
  const presetSlots = preset && movers.length > 1 && !tacticalLayout
    ? presetFormationOffsets(movers.length, baseSpacing, preset).map((slot) => rotateFormationOffset(slot, faceYaw ?? Math.atan2(targetX - centerX, targetZ - centerZ)))
    : undefined;
  movers.forEach((entity, i) => {
    const offset = presetSlots?.[i] ?? (tacticalLayout && faceYaw !== undefined
      ? rotateFormationOffset(tacticalLayout.offsets[i], faceYaw)
      : formationOffset(i % width, Math.floor(i / width), width, movers.length, spacing, faceYaw));
    entity.mover.formationSlot = movers.length > 1 ? { ...offset } : undefined;
    entity.mover.formationReforming = undefined;
    if (entity.flight) {
      entity.mover.turnaround = undefined;
      entity.mover.target = {
        x: clamp(targetX + offset.x, -sim.nav.size / 2, sim.nav.size / 2),
        z: clamp(targetZ + offset.z, -sim.nav.size / 2, sim.nav.size / 2),
      };
      entity.mover.formationOffset = undefined;
      entity.mover.flow = undefined;
    } else {
      if (!targetPoint || !flow) return;
      let entityTarget = targetPoint;
      let entityFlow = flow;
      const entityCell = sim.nav.worldToCell(entity.transform.x, entity.transform.z);
      if (flow.distance[sim.nav.index(entityCell.x, entityCell.y)] < 0) {
        const originCell = sim.nav.nearestWalkableCellGlobal(entity.transform.x, entity.transform.z);
        if (!originCell) return;
        const origin = sim.nav.cellCenter(originCell.x, originCell.y);
        const component = sim.nav.flowTo(origin.x, origin.z);
        const reachableTarget = connectedWalkableOrderPoint(sim, targetX, targetZ, component);
        if (!reachableTarget) return;
        entityTarget = reachableTarget;
        entityFlow = sim.nav.flowTo(entityTarget.x, entityTarget.z);
      }
      const requestedSlot = { x: entityTarget.x + offset.x, z: entityTarget.z + offset.z };
      const slot = connectedWalkableOrderPoint(sim, requestedSlot.x, requestedSlot.z, entityFlow);
      if (!slot) return;
      prepareTrackedTurnaround(entity, slot.x, slot.z);
      if (faceYaw !== undefined) {
        entity.mover.target = { x: slot.x, z: slot.z };
        entity.mover.formationOffset = undefined;
        entity.mover.flow = sim.nav.flowTo(slot.x, slot.z);
      } else {
        entity.mover.target = { x: entityTarget.x, z: entityTarget.z };
        entity.mover.formationOffset = { x: slot.x - entityTarget.x, z: slot.z - entityTarget.z };
        entity.mover.flow = entityFlow;
      }
    }
    entity.mover.holdPosition = undefined;
    entity.mover.attackMove = attackMove;
    entity.mover.attackThrough = undefined;
    entity.mover.sprint = sprint && !attackMove ? true : undefined;
    entity.mover.attackTargetId = undefined;
    entity.mover.faceYaw = faceYaw;
    entity.mover.defenseAlert = undefined;
    entity.mover.tactic = undefined;
    for (const weapon of attackWeapons(entity)) weapon.targetId = undefined;
    issued = true;
  });
  return issued;
}

/** Reserve a free resting slot, accounting for units still travelling there. */
export function reserveUnitPosition(sim: GameSim, entity: Entity, center: { x: number; z: number }): { x: number; z: number } {
  const radius = entity.mover?.radius ?? 1.5;
  const spacing = Math.max(5, radius * 2 + 3);
  const edge = sim.nav.size / 2 - radius - 1;
  for (let ring = 0; ring <= 24; ring++) {
    for (let z = -ring; z <= ring; z++) for (let x = -ring; x <= ring; x++) {
      if (ring > 0 && Math.max(Math.abs(x), Math.abs(z)) !== ring) continue;
      const candidate = { x: center.x + x * spacing, z: center.z + z * spacing };
      if (Math.abs(candidate.x) > edge || Math.abs(candidate.z) > edge) continue;
      if (!entity.flight) {
        const cell = sim.nav.worldToCell(candidate.x, candidate.z);
        if (!sim.nav.isWalkableCell(cell.x, cell.y)) continue;
      }
      let free = true;
      for (const other of sim.movers) {
        if (other === entity || other.destroyed || Boolean(other.flight) !== Boolean(entity.flight)) continue;
        const point = other.mover.target
          ? { x: other.mover.target.x + (other.mover.formationOffset?.x ?? 0), z: other.mover.target.z + (other.mover.formationOffset?.z ?? 0) }
          : other.mover.holdPosition ?? other.transform;
        if (Math.hypot(candidate.x - point.x, candidate.z - point.z) < radius + other.mover.radius + 2) { free = false; break; }
      }
      if (free) return candidate;
    }
  }
  return { ...center };
}

export function formationSpreadForEntities(entities: Entity[], requestedSpread: number): number {
  const movers = entities.filter((entity) => entity.mover && !entity.destroyed);
  if (movers.length <= 1) return Math.max(6, requestedSpread);
  return Math.max(requestedSpread, formationBaseSpacing(movers) * 1.25);
}

export function formationBaseSpacingForEntities(entities: Entity[]): number {
  const movers = entities.filter((entity) => entity.mover && !entity.destroyed);
  return formationBaseSpacing(movers);
}

export function attackStandoffPoint(sim: GameSim, attackers: Entity[], target: Entity): { x: number; z: number } {
  const movers = attackers.filter((entity) => entity.mover && !entity.destroyed);
  if (movers.length === 0) return { x: target.transform.x, z: target.transform.z };

  let avgX = 0;
  let avgZ = 0;
  for (const entity of movers) {
    avgX += entity.transform.x;
    avgZ += entity.transform.z;
  }
  avgX /= movers.length;
  avgZ /= movers.length;

  let dx = avgX - target.transform.x;
  let dz = avgZ - target.transform.z;
  let len = Math.hypot(dx, dz);
  if (len < 0.001) {
    dx = -Math.sin(target.transform.rot);
    dz = -Math.cos(target.transform.rot);
    len = 1;
  }

  const centerDistance = attackCenterDistance(movers, target);
  const raw = {
    x: clamp(target.transform.x + (dx / len) * centerDistance, -sim.nav.size / 2, sim.nav.size / 2),
    z: clamp(target.transform.z + (dz / len) * centerDistance, -sim.nav.size / 2, sim.nav.size / 2),
  };

  if (movers.some((entity) => !entity.flight)) return walkableOrderPoint(sim, raw.x, raw.z) ?? raw;
  return raw;
}

/** Re-form active routes without replacing their end action or combat stance. */
export function setFormationPreset(sim: GameSim, entities: Entity[], preset: FormationPreset, idleFacing?: number): void {
  if (!['tight', 'spread', 'wedge'].includes(preset)) return;
  const units = entities.filter((unit) => unit.mover && !unit.destroyed && !unit.building && !unit.harvester).sort((a, b) => a.id - b.id);
  if (!units.length) return;
  const center = units.reduce((p, unit) => ({ x: p.x + unit.transform.x / units.length, z: p.z + unit.transform.z / units.length }), { x: 0, z: 0 });
  // Snapshot before issuing orders: every member must use the same center,
  // not its individual old destination (which may already be scattered).
  const snapshots = units.map((unit) => {
    const mover = unit.mover!;
    const old = mover.formationSlot ?? { x: 0, z: 0 };
    const point = mover.target ?? mover.holdPosition ?? unit.transform;
    const origin = { x: point.x + (mover.formationOffset?.x ?? 0) - old.x, z: point.z + (mover.formationOffset?.z ?? 0) - old.z };
    return { unit, origin, plan: mover.tactic, old,
      stage: mover.tactic ? `route:${mover.tactic.remaining.length}` : 'destination',
      moving: !!mover.target, attackThrough: mover.attackThrough, attackTargetId: mover.attackTargetId,
      attackMove: !!mover.attackMove, sprint: !!mover.sprint };
  });
  const stages = new Map<string, { center: { x: number; z: number }; remaining: Array<{ x: number; z: number }> }>();
  for (const snapshot of snapshots) {
    if (stages.has(snapshot.stage)) continue;
    const members = snapshots.filter((item) => item.stage === snapshot.stage);
    const average = (points: Array<{ x: number; z: number }>) => points.reduce((p, point) => ({ x: p.x + point.x / points.length, z: p.z + point.z / points.length }), { x: 0, z: 0 });
    stages.set(snapshot.stage, {
      center: average(members.map((item) => item.origin)),
      remaining: (snapshot.plan?.remaining ?? []).map((_, index) => average(members.map((item) => ({ x: item.plan!.remaining[index].x - item.old.x, z: item.plan!.remaining[index].z - item.old.z })))),
    });
  }
  const leader = units[0].mover!;
  const destination = stages.get(snapshots[0].stage)!.center;
  const dx = destination.x - center.x, dz = destination.z - center.z;
  const reforming = snapshots.some((item) => item.moving) && leader.formationPreset && leader.faceYaw !== undefined && !leader.tactic;
  const travelling = snapshots.some((item) => item.moving) && Math.hypot(dx, dz) > 1 && !reforming;
  const yaw = travelling ? Math.atan2(dx, dz)
    : reforming ? leader.faceYaw!
      : Number.isFinite(idleFacing) ? idleFacing! : leader.faceYaw ?? units[0].transform.rot;
  const slots = presetFormationOffsets(units.length, formationBaseSpacing(units), preset).map((slot) => rotateFormationOffset(slot, yaw));
  const edge = sim.nav.size / 2 - Math.max(...units.map((unit) => unit.mover!.radius)) - 1;
  const minX = Math.min(...slots.map((slot) => slot.x)), maxX = Math.max(...slots.map((slot) => slot.x));
  const minZ = Math.min(...slots.map((slot) => slot.z)), maxZ = Math.max(...slots.map((slot) => slot.z));
  const fitCenter = (point: { x: number; z: number }) => ({ x: clamp(point.x, -edge - minX, edge - maxX), z: clamp(point.z, -edge - minZ, edge - maxZ) });
  snapshots.forEach((snapshot, i) => {
    const { unit, plan } = snapshot;
    const mover = unit.mover!;
    const slot = slots[i];
    const stage = stages.get(snapshot.stage)!;
    const origin = fitCenter(stage.center);
    if (plan) plan.remaining = stage.remaining.map((point) => {
      const p = fitCenter(point);
      return { x: p.x + slot.x, z: p.z + slot.z };
    });
    issueMoveOrder(sim, [unit], origin.x + slot.x, origin.z + slot.z, snapshot.attackMove, yaw, undefined, snapshot.sprint);
    mover.formationPreset = preset;
    mover.formationReforming = !plan || undefined;
    mover.formationSlot = slot;
    mover.tactic = plan;
    mover.attackThrough = snapshot.attackThrough;
    mover.attackTargetId = snapshot.attackTargetId;
  });
}

export function setAggressiveMode(entities: Entity[], enabled: boolean): void {
  for (const entity of entities) {
    if (!entity.mover || entity.destroyed || entity.building || entity.harvester) continue;
    entity.mover.aggressive = enabled || undefined;
    if (enabled) {
      entity.mover.engage = undefined;
      entity.mover.defenseAlert = undefined;
    }
  }
}

export function stopEntities(entities: Entity[]): void {
  for (const entity of entities) {
    if (!entity.mover || !entity.velocity) continue;
    entity.mover.target = undefined;
    entity.mover.formationOffset = undefined;
    entity.mover.formationReforming = undefined;
    entity.mover.holdPosition = { x: entity.transform.x, z: entity.transform.z };
    entity.mover.flow = undefined;
    entity.mover.attackMove = false;
    entity.mover.attackThrough = undefined;
    entity.mover.sprint = undefined;
    entity.mover.attackTargetId = undefined;
    entity.mover.turnaround = undefined;
    entity.mover.faceYaw = undefined;
    entity.mover.defenseAlert = undefined;
    entity.mover.tactic = undefined;
    entity.velocity.x = 0;
    entity.velocity.z = 0;
    for (const weapon of attackWeapons(entity)) weapon.targetId = undefined;
  }
}

function walkableOrderPoint(sim: GameSim, x: number, z: number): { x: number; z: number } | undefined {
  const clampedX = clamp(x, -sim.nav.size / 2, sim.nav.size / 2);
  const clampedZ = clamp(z, -sim.nav.size / 2, sim.nav.size / 2);
  const clicked = sim.nav.worldToCell(clampedX, clampedZ);
  if (sim.nav.isWalkableCell(clicked.x, clicked.y)) return { x: clampedX, z: clampedZ };
  const fallback = sim.nav.nearestWalkableCellGlobal(clampedX, clampedZ);
  return fallback ? sim.nav.cellCenter(fallback.x, fallback.y) : undefined;
}

function connectedWalkableOrderPoint(
  sim: GameSim,
  x: number,
  z: number,
  component: FlowField,
): { x: number; z: number } | undefined {
  const clampedX = clamp(x, -sim.nav.size / 2, sim.nav.size / 2);
  const clampedZ = clamp(z, -sim.nav.size / 2, sim.nav.size / 2);
  const clicked = sim.nav.worldToCell(clampedX, clampedZ);
  const isReachable = (cx: number, cy: number): boolean =>
    sim.nav.inBounds(cx, cy) && component.distance[sim.nav.index(cx, cy)] >= 0;
  if (isReachable(clicked.x, clicked.y)) return { x: clampedX, z: clampedZ };

  // Search outward from the player's click until we find terrain connected to
  // the selected unit. This makes water, cliffs and isolated islands behave as
  // intent targets: units move as close as they physically can instead of
  // accepting an unreachable destination and standing still.
  for (let radius = 1; radius < sim.nav.cells; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const cx = clicked.x + dx;
        const cy = clicked.y + dy;
        if (isReachable(cx, cy)) return sim.nav.cellCenter(cx, cy);
      }
    }
  }
  return undefined;
}

export function selectedEntities(sim: GameSim, team = 1): Entity[] {
  const out: Entity[] = [];
  for (const entity of sim.selectables) {
    if (entity.team?.id === team && entity.selectable.selected) out.push(entity);
  }
  return out;
}

export function setSelected(sim: GameSim, entities: Entity[], add = false, team = 1): void {
  for (const entity of sim.selectables) {
    if (entity.team?.id !== team || !add) entity.selectable.selected = false;
  }
  for (const entity of entities) {
    if (entity.team?.id === team && entity.selectable) entity.selectable.selected = true;
  }
}

export function stepSim(sim: GameSim, hf: Heightfield, dt: number): void {
  const movers = Array.from(sim.movers);
  sim.spatial.rebuild(movers);
  let maxMoverRadius = 0;
  for (const entity of movers) maxMoverRadius = Math.max(maxMoverRadius, entity.mover.radius);
  for (const entity of movers) entity.previousTransform = copyTransform(entity.transform);

  for (let i = 0; i < movers.length; i++) {
    const entity = movers[i];
    if (entity.fpvDive && !entity.destroyed) {
      if(entity.flight){entity.flight.previousPitchAttitude=entity.flight.pitchAttitude;entity.flight.previousRollAttitude=entity.flight.rollAttitude;}
      entity.velocity.x=entity.velocity.z=0;continue;
    }
    if (stepArtillery(entity, dt)) {
      entity.velocity.x=entity.velocity.z=0;
      if (entity.playerControlled && entity.turret) entity.turret.yaw=slewAngle(entity.turret.yaw,entity.playerControlled.aimYaw,entity.turret.turnRate,dt);
      continue;
    }
    if (!entity.destroyed && !entity.playerControlled && entity.mover.tactic?.startAtTick !== undefined && sim.tick < entity.mover.tactic.startAtTick) {
      entity.velocity.x = 0;
      entity.velocity.z = 0;
      continue;
    }
    if (entity.destroyed) {
      if (entity.flight) stepDestroyedAircraft(sim, hf, entity, dt);
      else stepDestroyedGroundVehicle(sim, hf, entity, dt);
      continue;
    }
    const { transform, velocity, mover } = entity;
    if (!entity.playerControlled && mover.tactic?.endAction.kind === 'attack-through') {
      // The route is authoritative; combat may select weapon targets, never
      // substitute an engagement/hold order for the active waypoint.
      mover.attackThrough = true;
      mover.attackMove = false;
      mover.engage = undefined;
      mover.holdPosition = undefined;
      mover.attackTargetId = undefined;
      mover.defenseAlert = undefined;
    }
    transform.y ??= sampleHeight(hf, transform.x, transform.z);
    let desiredX = 0;
    let desiredZ = 0;
    let desiredSpeed = mover.speed * (mover.sprint ? RTS_SPRINT_MULTIPLIER : 1) * combatRankSpeedMultiplier(entity);
    let orientToMovement = false;
    const followingAttackRoute = (mover.attackThrough || mover.aggressive) && !!mover.target;
    const thrown = !followingAttackRoute && isImpactThrown(entity);

    if (entity.flight) {
      stepFlightEntity(sim, hf, entity, maxMoverRadius, dt);
      if (mover.formationPreset && mover.target && !entity.playerControlled) {
        // Slot routes keep wings apart over a whole leg; local avoidance also
        // protects the transition when units cross while taking up new slots.
        sim.spatial.visitNearby(transform.x, transform.z, mover.radius + maxMoverRadius + 3, (other) => {
          if (other === entity || !other.flight || !other.mover || other.destroyed || other.team?.id !== entity.team?.id) return;
          let dx = transform.x - other.transform.x;
          let dz = transform.z - other.transform.z;
          const minimum = mover.radius + other.mover.radius + 2;
          let distance = Math.hypot(dx, dz);
          if (distance >= minimum || Math.abs((transform.y ?? 0) - (other.transform.y ?? 0)) > minimum) return;
          if (distance < 0.001) { dx = entity.id < other.id ? -1 : 1; dz = 0; distance = 1; }
          const correction = (minimum - distance) * 0.8;
          transform.x = clamp(transform.x + dx / distance * correction, -sim.nav.size / 2, sim.nav.size / 2);
          transform.z = clamp(transform.z + dz / distance * correction, -sim.nav.size / 2, sim.nav.size / 2);
        });
      }
      continue;
    }

    // Repair old parked pileups on a staggered one-second pulse. Normal
    // formation spacing and actively executing routes are left alone.
    if (mover.holdPosition && !mover.target && !entity.playerControlled && (sim.tick+entity.id)%30===0) {
      let overlapping=false;
      sim.spatial.visitNearby(transform.x,transform.z,mover.radius+maxMoverRadius,other=>{
        if(other===entity || other.destroyed || other.flight || !other.mover) return;
        if(Math.hypot(transform.x-other.transform.x,transform.z-other.transform.z)<(mover.radius+other.mover.radius)*0.5) overlapping=true;
      });
      if(overlapping) {
        const parking=reserveUnitPosition(sim,entity,transform);
        if(Math.hypot(parking.x-transform.x,parking.z-transform.z)>1) issueMoveOrder(sim,[entity],parking.x,parking.z,false);
      }
    }

    // A new foundation (or an older saved match) may enclose a ground unit.
    // Move it to the nearest free cell rather than trapping it inside the mesh.
    const occupiedCell = sim.nav.worldToCell(transform.x, transform.z);
    if (!sim.nav.isWalkableCell(occupiedCell.x, occupiedCell.y) && hf.walkable[sim.nav.index(occupiedCell.x, occupiedCell.y)] !== 0) {
      const escape = sim.nav.nearestWalkableCellGlobal(transform.x, transform.z);
      if (escape) {
        const point = sim.nav.cellCenter(escape.x, escape.y);
        transform.x = point.x;
        transform.z = point.z;
        entity.previousTransform.x = point.x;
        entity.previousTransform.z = point.z;
        mover.holdPosition = undefined;
        velocity.x = velocity.z = 0;
      }
    }
    if (mover.target) {
      const finalX = mover.target.x + (mover.formationOffset?.x ?? 0);
      const finalZ = mover.target.z + (mover.formationOffset?.z ?? 0);
      const targetCell = sim.nav.worldToCell(finalX, finalZ);
      if (!sim.nav.isWalkableCell(targetCell.x, targetCell.y)) {
        const nearest = sim.nav.nearestWalkableCellGlobal(finalX, finalZ);
        if (nearest) {
          mover.target = sim.nav.cellCenter(nearest.x, nearest.y);
          mover.formationOffset = undefined;
          mover.flow = sim.nav.flowTo(mover.target.x, mover.target.z);
        }
      }
    }

    if (entity.playerControlled) {
      mover.target = undefined;
      mover.formationOffset = undefined;
      mover.holdPosition = undefined;
      mover.flow = undefined;
      mover.attackMove = false;
      mover.attackThrough = undefined;
      mover.sprint = undefined;
      mover.attackTargetId = undefined;
      mover.tactic = undefined;
      mover.turnaround = undefined;
      const throttle = Math.max(-1, Math.min(1, entity.playerControlled.throttle));
      const turn = Math.max(-1, Math.min(1, entity.playerControlled.turn));
      const boost = entity.playerControlled.boost ? POSSESSION_BOOST_MULTIPLIER : 1;
      const driveSpeed = mover.speed * boost * (throttle < 0 ? 0.62 : 0.9) * combatRankSpeedMultiplier(entity);
      const turnRate = throttle === 0 ? 1.85 : 1.35;
      if (isTrackedGroundVehicle(entity)) {
        // V-mode remains quick, but a tracked chassis now winds its angular
        // velocity up and down over a few frames instead of snapping instantly.
        // This also keeps terrain suspension stable during rapid A/D reversals.
        mover.yawRate = approach(mover.yawRate ?? 0, turn * turnRate, turnRate * 14 * dt);
        transform.rot = normalizeAngle(transform.rot + mover.yawRate * dt);
      } else {
        mover.yawRate = 0;
        transform.rot = normalizeAngle(transform.rot + turn * turnRate * dt);
      }
      desiredX = Math.sin(transform.rot) * driveSpeed * throttle;
      desiredZ = Math.cos(transform.rot) * driveSpeed * throttle;
      if (entity.selectable?.type === 'infantry' && !hasUnitUpgrade(entity, 'combat-bike')) {
        transform.rot = entity.playerControlled.aimYaw;
        const side = clamp(entity.playerControlled.strafe ?? 0, -1, 1);
        const length = Math.max(1, Math.hypot(throttle, side));
        const crouching = (entity.playerControlled.climb ?? 0) < -0.5;
        const footSpeed = mover.speed * (crouching ? 0.5 : boost) * combatRankSpeedMultiplier(entity);
        desiredX = (Math.sin(transform.rot) * throttle + Math.cos(transform.rot) * side) * footSpeed / length;
        desiredZ = (Math.cos(transform.rot) * throttle - Math.sin(transform.rot) * side) * footSpeed / length;
      }
      // real traverse speed — you feel the turret's weight chasing the crosshair
      if (entity.turret) entity.turret.yaw = slewAngle(entity.turret.yaw, entity.playerControlled.aimYaw, entity.turret.turnRate * (isTrackedGroundVehicle(entity) ? 1.45 : 1), dt);
    } else if (mover.target && mover.flow) {
      const finalX = mover.target.x + (mover.formationOffset?.x ?? 0);
      const finalZ = mover.target.z + (mover.formationOffset?.z ?? 0);
      const finalDx = finalX - transform.x;
      const finalDz = finalZ - transform.z;
      const finalDist = Math.hypot(finalDx, finalDz);
      const bikeRoute = hasUnitUpgrade(entity, 'combat-bike');
      const bikeArrival = bikeRoute ? Math.max(1.1, Math.hypot(velocity.x, velocity.z) * dt * 1.6) : 0;
      if (bikeRoute && (mover.tactic?.remaining.length ?? 0) === 0) {
        desiredSpeed = Math.min(desiredSpeed, Math.max(1, Math.sqrt(finalDist * 18)));
      }
      if (finalDist < Math.max(ARRIVAL_EPSILON, mover.radius * 0.72, bikeArrival)) {
        const continueRoute = (mover.tactic?.remaining.length ?? 0) > 0;
        mover.holdPosition = { x: finalX, z: finalZ };
        mover.target = undefined;
        mover.formationOffset = undefined;
        mover.flow = undefined;
        mover.sprint = undefined;
        mover.turnaround = undefined;
        advanceTacticAfterArrival(sim, entity);
        const nextFlow = entity.mover.flow;
        if (continueRoute && entity.mover.target && nextFlow) {
          // Keep momentum at intermediate route points; only the final arrival
          // should stop the unit, regardless of its end action.
          const nextDirection = nextFlow.directionAt(transform.x, transform.z);
          desiredX = nextDirection.x;
          desiredZ = nextDirection.z;
          orientToMovement = true;
        } else {
          mover.yawRate = 0;
          velocity.x = 0;
          velocity.z = 0;
        }
      } else if (finalDist < Math.max(18, Math.hypot(mover.formationOffset?.x ?? 0, mover.formationOffset?.z ?? 0) + 4)
        && sim.nav.isWalkableSegment(transform.x, transform.z, finalX, finalZ)) {
        desiredX = finalDx / finalDist;
        desiredZ = finalDz / finalDist;
        orientToMovement = true;
      } else {
        let dir = mover.flow.directionAt(transform.x, transform.z);
        // A shared field ends at the group anchor, not each formation slot.
        // If a slot lies behind an obstacle, hand off only the stranded unit
        // to its own field instead of rebuilding fields for the whole army.
        if (dir.x === 0 && dir.z === 0 && dir.distance === 0 && mover.formationOffset) {
          mover.target = { x: finalX, z: finalZ };
          mover.formationOffset = undefined;
          mover.flow = sim.nav.flowTo(finalX, finalZ);
          dir = mover.flow.directionAt(transform.x, transform.z);
        }
        desiredX = dir.x;
        desiredZ = dir.z;
        orientToMovement = true;
      }
    } else if (mover.holdPosition && !mover.engage) {
      const dx = mover.holdPosition.x - transform.x;
      const dz = mover.holdPosition.z - transform.z;
      const distance = Math.hypot(dx, dz);
      if (distance > ARRIVAL_EPSILON) {
        desiredX = dx / distance;
        desiredZ = dz / distance;
        desiredSpeed = Math.min(mover.speed * combatRankSpeedMultiplier(entity), Math.max(1.2, distance * 3.2));
      } else {
        transform.x = mover.holdPosition.x;
        transform.z = mover.holdPosition.z;
        velocity.x = 0;
        velocity.z = 0;
        if (mover.faceYaw !== undefined) {
          transform.rot = slewAngle(transform.rot, mover.faceYaw, 2.8, dt);
          if (entity.turret) entity.turret.yaw = slewAngle(entity.turret.yaw, mover.faceYaw, entity.turret.turnRate, dt);
        }
      }
    } else if (mover.engage) {
      // guard response set by combat: advance until back in weapon range
      const dx = mover.engage.x - transform.x;
      const dz = mover.engage.z - transform.z;
      const d = Math.hypot(dx, dz);
      if (d > 2) {
        desiredX = dx / d;
        desiredZ = dz / d;
        orientToMovement = true;
      }
      mover.engage = undefined; // re-issued next combat tick while the foe stays visible
    } else if (mover.faceYaw !== undefined) {
      transform.rot = slewAngle(transform.rot, mover.faceYaw, 2.8, dt);
      if (entity.turret) entity.turret.yaw = slewAngle(entity.turret.yaw, mover.faceYaw, entity.turret.turnRate, dt);
    }

    if (!mover.holdPosition) sim.spatial.visitNearby(
      transform.x,
      transform.z,
      mover.radius + maxMoverRadius + 8,
      (other) => {
        if (entity === other || !other.mover) return;
        if (!!entity.flight !== !!other.flight) return;
        if (other.destroyed) return;
        let dx = transform.x - other.transform.x;
        let dz = transform.z - other.transform.z;
        const minD = mover.radius + other.mover.radius + 1.2;
        let d2 = dx * dx + dz * dz;
        // Exact overlaps used to be ignored forever. Give each pair opposing,
        // deterministic escape directions without introducing random sim state.
        if (d2 <= 0.0001) {
          const angle = ((Math.min(entity.id,other.id) * 73856093 ^ Math.max(entity.id,other.id) * 19349663) >>> 0) / 4294967296 * Math.PI * 2;
          const sign = entity.id < other.id ? -1 : 1;
          dx = Math.cos(angle) * 0.01 * sign; dz = Math.sin(angle) * 0.01 * sign; d2 = 0.0001;
        }
        if (d2 > minD * minD) return;
        const d = Math.sqrt(d2);
        const push = (minD - d) / minD;
        desiredX += (dx / d) * push * 1.35;
        desiredZ += (dz / d) * push * 1.35;
      },
    );

    const desiredLen = Math.hypot(desiredX, desiredZ);
    if (desiredLen > 0 && !entity.playerControlled) {
      const turnaround = isTrackedGroundVehicle(entity) ? mover.turnaround : undefined;
      if (turnaround && orientToMovement && !thrown) {
        const remainingYaw = Math.abs(normalizeAngle(turnaround.targetYaw - transform.rot));
        if (remainingYaw <= TRACKED_TURNAROUND_FINISH_ANGLE) {
          mover.turnaround = undefined;
          mover.yawRate = 0;
          desiredX = (desiredX / desiredLen) * desiredSpeed;
          desiredZ = (desiredZ / desiredLen) * desiredSpeed;
        } else {
          steerTrackedBody(entity, turnaround.direction, desiredSpeed, false, dt);
          desiredX = Math.sin(transform.rot) * desiredSpeed;
          desiredZ = Math.cos(transform.rot) * desiredSpeed;
          orientToMovement = false;
        }
      } else {
        desiredX = (desiredX / desiredLen) * desiredSpeed;
        desiredZ = (desiredZ / desiredLen) * desiredSpeed;
      }
    }
    if (!entity.playerControlled && isTrackedGroundVehicle(entity) && !mover.turnaround) {
      mover.yawRate = approach(mover.yawRate ?? 0, 0, trackedAngularAcceleration(mover.radius) * dt);
    }
    const staggerRemaining = followingAttackRoute ? 0 : entity.impactMomentum?.stagger ?? 0;
    const staggerScale = staggerRemaining > 0 ? Math.max(0, Math.min(1, 1 - staggerRemaining / 0.38)) : 1;
    if (entity.armor?.kind === 'infantry' && staggerScale < 1) {
      desiredX *= staggerScale;
      desiredZ *= staggerScale;
    }
    if (thrown && entity.armor?.kind !== 'infantry') {
      const throwMag = Math.hypot(entity.impactMomentum!.x, entity.impactMomentum!.z);
      const throwScale = Math.min(1, Math.max(0, (throwMag - 0.7) / 1.4));
      desiredX *= 1 - throwScale * 0.88;
      desiredZ *= 1 - throwScale * 0.88;
    }
    const terrainSpeed = groundSpeedMultiplier(hf, entity);
    desiredX *= terrainSpeed; desiredZ *= terrainSpeed;
    const airborneBike = hasUnitUpgrade(entity, 'combat-bike') && (entity.infantryStance?.height ?? 0) > 0.05;
    const movementDamping = airborneBike ? 0.35 : entity.armor?.kind === 'infantry' && staggerScale < 1 ? 14 : hasUnitUpgrade(entity, 'combat-bike') && entity.playerControlled ? 3.5 : 8;
    velocity.x += (desiredX - velocity.x) * Math.min(1, dt * movementDamping);
    velocity.z += (desiredZ - velocity.z) * Math.min(1, dt * movementDamping);

    integrateGroundDisplacement(sim, hf, entity, dt);
    decayImpactMomentum(entity, dt, entity.armor?.kind === 'infantry' ? 3.25 : 2.55);

    const speed = Math.hypot(velocity.x, velocity.z);
    if (!entity.playerControlled && orientToMovement && speed > 0.05 && !thrown) {
      const moveYaw = Math.atan2(velocity.x, velocity.z);
      transform.rot = entity.impactMomentum
        ? slewAngle(transform.rot, moveYaw, 2.8, dt)
        : moveYaw;
    }
    transform.y = sampleHeight(hf, transform.x, transform.z);
    if (hf.townRoofs && entity.selectable?.type === 'infantry' && !hasUnitUpgrade(entity, 'combat-bike')) {
      transform.y += cityInfantrySurface(hf.townRoofs,transform.x,transform.z) ?? 0;
    }
    if (entity.selectable?.type === 'infantry') {
      const stance = entity.infantryStance ??= { height: 0, velocity: 0, jumpHeld: false, crouch: 0 };
      const climb = entity.playerControlled?.climb ?? 0;
      const jump = climb > 0.5;
      const bike = hasUnitUpgrade(entity, 'combat-bike');
      if (bike) {
        // Preserve absolute altitude across terrain changes; gravity is never
        // replaced by a slope-derived velocity while already airborne.
        const previousAltitude = entity.previousTransform.y ?? transform.y;
        if (stance.height > 0) stance.height = Math.max(0, previousAltitude - transform.y);
      }
      if (jump && !stance.jumpHeld && stance.height <= 0) stance.velocity = bike ? 9.5 : 6.2;
      stance.jumpHeld = jump;
      stance.velocity -= (bike ? 14 : 18) * dt;
      if (bike && stance.height > 0.05) {
        const torque = entity.playerControlled?.strafe ?? 0;
        stance.bikeSpin = approach(stance.bikeSpin ?? 0, torque * 6.5, dt * 12);
        stance.bikePitch = (stance.bikePitch ?? 0) + stance.bikeSpin * dt;
      } else if (bike) {
        stance.bikePitch = normalizeAngle(stance.bikePitch ?? 0) * Math.max(0, 1 - dt * 10);
        stance.bikeSpin = 0;
      }
      stance.height = Math.max(0, stance.height + stance.velocity * dt);
      if (stance.height === 0) stance.velocity = 0;
      stance.crouch = approach(stance.crouch, !bike && climb < -0.5 && stance.height === 0 ? 0.65 : 0, dt * 5);
      transform.y += stance.height;
    }
  }

  sim.tick++;
}

function isImpactThrown(entity: Entity): boolean {
  const momentum = entity.impactMomentum;
  return !!momentum && Math.hypot(momentum.x, momentum.z) > 0.12;
}

function decayImpactMomentum(entity: Entity, dt: number, horizontalDecay: number): void {
  const momentum = entity.impactMomentum;
  if (!momentum) return;
  momentum.x *= Math.exp(-horizontalDecay * dt);
  momentum.z *= Math.exp(-horizontalDecay * dt);
  momentum.yaw *= Math.exp(-4.6 * dt);
  momentum.ttl -= dt;
  if (momentum.stagger !== undefined) momentum.stagger = Math.max(0, momentum.stagger - dt);
  if (
    momentum.ttl <= 0 ||
    (Math.hypot(momentum.x, momentum.z) < 0.025 && Math.abs(momentum.yaw) < 0.008 && (momentum.stagger ?? 0) <= 0)
  ) {
    entity.impactMomentum = undefined;
  }
}

function integrateGroundDisplacement(
  sim: GameSim,
  hf: Heightfield,
  entity: With<Entity, 'transform' | 'velocity' | 'mover'>,
  dt: number,
): void {
  const { transform, velocity } = entity;
  const momentum = (entity.mover.attackThrough || entity.mover.aggressive) && entity.mover.target ? undefined : entity.impactMomentum;
  const displacementX = (velocity.x + (momentum?.x ?? 0)) * dt;
  const displacementZ = (velocity.z + (momentum?.z ?? 0)) * dt;
  const steps = Math.max(1, Math.ceil(Math.hypot(displacementX, displacementZ) / (sim.nav.cellSize * 0.45)));
  const roofs = entity.selectable?.type === 'infantry' && !hasUnitUpgrade(entity,'combat-bike') ? hf.townRoofs : undefined;
  const passable = (x:number,z:number):boolean => {
    if (roofs) {
      const from = cityInfantrySurface(roofs,transform.x,transform.z);
      const to = cityInfantrySurface(roofs,x,z);
      if (from !== undefined || to !== undefined) {
        // Only allow entry from the foot of the stairs. A roof edge is not a shortcut to street level.
        return (from !== undefined || !!entity.playerControlled) && Math.abs((to ?? 0)-(from ?? 0)) <= 0.65;
      }
    }
    const cell=sim.nav.worldToCell(x,z);
    return sim.nav.isWalkableCell(cell.x,cell.y) || boostedTerrainPassable(sim,hf,entity,x,z);
  };
  for (let step = 0; step < steps; step++) {
    const nextX = transform.x + displacementX / steps;
    const nextZ = transform.z + displacementZ / steps;
    if (passable(nextX,nextZ)) {
      transform.x = nextX;
      transform.z = nextZ;
      continue;
    }
    if (passable(nextX, transform.z)) {
      transform.x = nextX;
      velocity.z = 0;
      if (momentum) momentum.z = 0;
    } else if (passable(transform.x,nextZ)) {
      transform.z = nextZ;
      velocity.x = 0;
      if (momentum) momentum.x = 0;
    } else {
      velocity.x = 0;
      velocity.z = 0;
      if (momentum) {
        momentum.x = 0;
        momentum.z = 0;
      }
    }
  }
}

function stepDestroyedGroundVehicle(
  sim: GameSim,
  hf: Heightfield,
  entity: With<Entity, 'transform' | 'previousTransform' | 'velocity' | 'mover'>,
  dt: number,
): void {
  const { transform, velocity } = entity;
  const dampVel = Math.exp(-5.2 * dt);
  velocity.x *= dampVel;
  velocity.z *= dampVel;
  const momentum = entity.impactMomentum;
  if (Math.hypot(velocity.x, velocity.z) < 0.02 && Math.hypot(momentum?.x ?? 0, momentum?.z ?? 0) < 0.02) {
    entity.impactMomentum = undefined;
    transform.y = sampleHeight(hf, transform.x, transform.z);
    return;
  }
  integrateGroundDisplacement(sim, hf, entity, dt);
  decayImpactMomentum(entity, dt, 2.55);
  transform.y = sampleHeight(hf, transform.x, transform.z);
}

function isTrackedGroundVehicle(entity: Entity): entity is Entity & { mover: NonNullable<Entity['mover']> } {
  return !!entity.mover && !entity.flight && entity.armor?.kind === 'heavy';
}

function prepareTrackedTurnaround(
  entity: Entity & { mover: NonNullable<Entity['mover']> },
  targetX: number,
  targetZ: number,
): void {
  entity.mover.turnaround = undefined;
  entity.mover.yawRate = 0;
  if (!isTrackedGroundVehicle(entity)) return;
  const dx = targetX - entity.transform.x;
  const dz = targetZ - entity.transform.z;
  if (Math.hypot(dx, dz) <= entity.mover.radius) return;
  const targetYaw = Math.atan2(dx, dz);
  const yawDelta = normalizeAngle(targetYaw - entity.transform.rot);
  if (Math.abs(yawDelta) < TRACKED_TURNAROUND_START_ANGLE) return;
  entity.mover.turnaround = {
    targetYaw,
    direction: yawDelta >= 0 ? 1 : -1,
  };
}

function trackedMinimumTurnRadius(radius: number): number {
  const sizeRatio = Math.max(0.5, radius) / SCOUT_TANK_COLLISION_RADIUS;
  return SCOUT_TANK_TURN_RADIUS * Math.pow(sizeRatio, TRACKED_TURN_SIZE_EXPONENT);
}

function trackedPivotRate(radius: number): number {
  return Math.max(1.25, Math.min(3.8, 3 * Math.pow(2.2 / Math.max(0.5, radius), 1.1)));
}

function trackedAngularAcceleration(radius: number): number {
  // Reach the chassis-specific turn rate promptly; the radius, not input lag,
  // should be what makes a heavy tank's turnaround feel larger.
  return trackedPivotRate(radius) * 9;
}

function steerTrackedBody(
  entity: Entity & { mover: NonNullable<Entity['mover']> },
  turnInput: number,
  travelSpeed: number,
  pivoting: boolean,
  dt: number,
): void {
  const { mover, transform } = entity;
  const input = Math.max(-1, Math.min(1, turnInput));
  const pivotRate = trackedPivotRate(mover.radius);
  const movingRate = Math.min(pivotRate, Math.max(0.12, travelSpeed / trackedMinimumTurnRadius(mover.radius)));
  const targetYawRate = input * (pivoting ? pivotRate : movingRate);
  mover.yawRate = approach(mover.yawRate ?? 0, targetYawRate, trackedAngularAcceleration(mover.radius) * dt);
  transform.rot = normalizeAngle(transform.rot + mover.yawRate * dt);
}

export function stepDestroyedAircraft(
  sim: GameSim,
  hf: Heightfield,
  entity: With<Entity, 'transform' | 'previousTransform' | 'velocity' | 'mover'>,
  dt: number,
): void {
  if (!entity.destroyed || !entity.flight) return;
  let crash = entity.destroyed.aircraftCrash;
  if (!crash) {
    const random = mulberry32((entity.id * 0x9e3779b1) ^ 0xa17c9);
    const side = random() < 0.5 ? -1 : 1;
    const model = FLIGHT_MODELS[entity.flight.model];
    const currentSpeed = Math.hypot(entity.velocity.x, entity.velocity.z);
    const forwardSpeed = Math.max(currentSpeed, model.maxSpeed * (0.34 + random() * 0.12));
    const forwardX = currentSpeed > 2 ? entity.velocity.x / currentSpeed : Math.sin(entity.transform.rot);
    const forwardZ = currentSpeed > 2 ? entity.velocity.z / currentSpeed : Math.cos(entity.transform.rot);
    const lateralSpeed = side * (2.5 + random() * 3.5);
    crash = {
      velocityX: forwardX * forwardSpeed + forwardZ * lateralSpeed,
      velocityZ: forwardZ * forwardSpeed - forwardX * lateralSpeed,
      verticalVelocity: Math.min(entity.flight.verticalVelocity, -2.8 - random() * 2.6),
      yawRate: side * (0.72 + random() * 0.72),
      rollRate: side * (1.05 + random() * 0.85),
      pitchRate: 0.42 + random() * 0.4,
      impacted: false,
    };
    entity.destroyed.aircraftCrash = crash;
  }
  if (crash.impacted) return;

  const drag = Math.exp(-dt * 0.34);
  crash.velocityX *= drag;
  crash.velocityZ *= drag;
  crash.verticalVelocity -= 17.5 * dt;
  entity.velocity.x = crash.velocityX;
  entity.velocity.z = crash.velocityZ;
  entity.flight.verticalVelocity = crash.verticalVelocity;
  entity.transform.x += crash.velocityX * dt;
  entity.transform.z += crash.velocityZ * dt;
  entity.transform.y = (entity.transform.y ?? sampleHeight(hf, entity.transform.x, entity.transform.z)) + crash.verticalVelocity * dt;
  entity.transform.rot = normalizeAngle(entity.transform.rot + crash.yawRate * dt);
  entity.flight.previousPitchAttitude = entity.flight.pitchAttitude;
  entity.flight.previousRollAttitude = entity.flight.rollAttitude;
  entity.flight.pitchAttitude = clamp(entity.flight.pitchAttitude + crash.pitchRate * dt, -0.25, 1.18);
  entity.flight.rollAttitude = normalizeAngle(entity.flight.rollAttitude + crash.rollRate * dt);

  if (sim.tick % 4 === entity.id % 4) {
    sim.events.push({
      kind: 'aircraft-crash-smoke',
      fromX: entity.previousTransform.x,
      fromY: entity.previousTransform.y,
      fromZ: entity.previousTransform.z,
      toX: entity.transform.x,
      toY: entity.transform.y,
      toZ: entity.transform.z,
      sourceTeamId: entity.team?.id,
      targetId: entity.id,
      targetType: 'aircraft',
      damage: 0,
      killed: false,
    });
  }

  const ground = sampleHeight(hf, entity.transform.x, entity.transform.z);
  if ((entity.transform.y ?? ground) > ground + 0.55) return;
  const impactFromY = entity.previousTransform.y;
  entity.transform.y = ground + 0.42;
  entity.previousTransform.y = entity.transform.y;
  entity.velocity.x = 0;
  entity.velocity.z = 0;
  entity.flight.verticalVelocity = 0;
  crash.impacted = true;
  entity.destroyed.remaining = Math.min(entity.destroyed.remaining, 7);
  sim.events.push({
    kind: 'crash',
    fromX: entity.previousTransform.x,
    fromY: impactFromY,
    fromZ: entity.previousTransform.z,
    toX: entity.transform.x,
    toY: entity.transform.y,
    toZ: entity.transform.z,
    sourceTeamId: entity.team?.id,
    targetId: entity.id,
    targetLabel: entity.name,
    targetType: 'aircraft',
    damage: entity.health?.max ?? 999,
    killed: true,
  });
}

function boostedTerrainPassable(sim: GameSim, hf: Heightfield, entity: MovingEntity, x: number, z: number): boolean {
  const controlled = entity.playerControlled;
  if (!controlled?.boost || controlled.throttle < 0.85 || entity.flight) return false;
  const cell = sim.nav.worldToCell(x, z);
  if (!sim.nav.inBounds(cell.x, cell.y)) return false;
  const index = sim.nav.index(cell.x, cell.y);
  if (sim.nav.blocked[index] === 0) return true;
  if (hf.walkable[index] !== 0) return false; // dynamic/building blocker, not a terrain bump

  const targetHeight = sampleHeight(hf, x, z);
  if (targetHeight < hf.waterLevel + 0.55) return false;
  const currentHeight = sampleHeight(hf, entity.transform.x, entity.transform.z);
  if (Math.abs(targetHeight - currentHeight) > BOOSTED_BUMP_MAX_STEP) return false;

  const range = terrainCellHeightRange(hf, cell.x, cell.y);
  if (range > BOOSTED_BUMP_MAX_HEIGHT_RANGE) return false;

  const clearance = (entity.collider?.radius ?? entity.mover.radius) + 1.4;
  for (const building of sim.buildingsQuery) {
    if (building.destroyed) continue;
    const radius = (building.collider?.radius ?? Math.max(building.building.footprint.w, building.building.footprint.h) * hf.cellSize) + clearance;
    if ((building.transform.x - x) ** 2 + (building.transform.z - z) ** 2 < radius ** 2) return false;
  }
  return true;
}

function terrainCellHeightRange(hf: Heightfield, cx: number, cy: number): number {
  if (cx < 0 || cy < 0 || cx >= hf.cells || cy >= hf.cells) return Infinity;
  const i00 = cy * hf.samples + cx;
  const h00 = hf.heights[i00];
  const h10 = hf.heights[i00 + 1];
  const h01 = hf.heights[i00 + hf.samples];
  const h11 = hf.heights[i00 + hf.samples + 1];
  return Math.max(h00, h10, h01, h11) - Math.min(h00, h10, h01, h11);
}

type MovingEntity = With<Entity, 'transform' | 'previousTransform' | 'velocity' | 'mover'>;

interface FlightCommand {
  throttle: number;
  turn: number;
  strafe: number;
  climb: number;
  aimYaw?: number;
}

/**
 * The authored ceiling is absolute, which is fine over the plateau but would
 * bury aircraft inside a mountain taller than it. Always leave cruise room
 * above the ground directly below.
 */
export function flightCeiling(flight: { maxAltitude: number; cruiseAltitude: number }, ground: number): number {
  return Math.max(flight.maxAltitude, ground + flight.cruiseAltitude);
}

/** Adjust terrain-relative cruise height without replacing a route, formation or target. */
export function adjustAircraftAltitude(entities: readonly Entity[], delta: number): void {
  if (!Number.isFinite(delta)) return;
  const step = clamp(delta, -2, 2);
  for (const entity of entities) {
    const flight = entity.flight;
    if (!flight || entity.destroyed || entity.playerControlled) continue;
    flight.cruiseAltitude = clamp(flight.cruiseAltitude + step, flight.minAGL + 2, Math.max(flight.minAGL + 2, flight.maxAltitude));
  }
}

export function aircraftTurnRateAtSpeed(hoverRate: number, cruiseRate: number, speed: number, cruiseSpeed: number): number {
  const fraction = clamp(speed / Math.max(1, cruiseSpeed), 0, 1);
  const base = lerp(hoverRate, cruiseRate, fraction);
  // Boost increases the turn radius, not the angular authority.
  return base * Math.min(1, cruiseSpeed / Math.max(1, speed));
}

function stepAttackThroughFlight(sim: GameSim, hf: Heightfield, entity: MovingEntity, dt: number): void {
  const { transform, velocity, mover } = entity;
  const flight = entity.flight!;
  const model = FLIGHT_MODELS[flight.model];
  const sprintMultiplier = model.routeSprintMultiplier ?? RTS_SPRINT_MULTIPLIER;
  const speed = mover.speed * (mover.sprint ? sprintMultiplier : 1) * combatRankSpeedMultiplier(entity);
  const target = mover.target!;
  const dx = target.x - transform.x;
  const dz = target.z - transform.z;
  const distance = Math.hypot(dx, dz);
  if (mover.formationReforming && !mover.tactic && distance < Math.max(32, mover.radius * 10)) {
    // A stationary wing reshuffles using its hover/strafe authority. Banking
    // cruise turns at these tiny distances can orbit a slot indefinitely.
    const dockSpeed = Math.min(speed * 0.65, distance * 2);
    const blend = damp(8, dt);
    velocity.x += ((distance > 0.001 ? dx / distance * dockSpeed : 0) - velocity.x) * blend;
    velocity.z += ((distance > 0.001 ? dz / distance * dockSpeed : 0) - velocity.z) * blend;
    if (distance <= ARRIVAL_EPSILON) {
      transform.x = target.x;
      transform.z = target.z;
      velocity.x = velocity.z = 0;
      mover.holdPosition = { ...target };
      mover.target = undefined;
      mover.formationReforming = undefined;
    } else {
      transform.x += velocity.x * dt;
      transform.z += velocity.z * dt;
    }
    transform.rot = slewAngle(transform.rot, mover.faceYaw ?? transform.rot, model.yawRateHover * (flight.agility ?? 1), dt);
    const settle = damp(5, dt);
    flight.pitchAttitude *= 1 - settle;
    flight.rollAttitude *= 1 - settle;
    flight.bank = flight.rollAttitude;
    const ground = sampleHeight(hf, transform.x, transform.z);
    const desiredY = Math.min(flightCeiling(flight, ground), ground + flight.cruiseAltitude);
    const currentY = transform.y ?? desiredY;
    flight.verticalVelocity = clamp((desiredY - currentY) * 1.6, -model.climbRate, model.climbRate);
    transform.y = clamp(currentY + flight.verticalVelocity * dt, ground + flight.minAGL, flightCeiling(flight, ground));
    return;
  }
  const heading = Math.atan2(dx, dz);
  const currentSpeed = Math.hypot(velocity.x, velocity.z);
  const agility = flight.agility ?? 1;
  const turnRate = aircraftTurnRateAtSpeed(model.yawRateHover, model.yawRateAtSpeed, currentSpeed, model.maxSpeed) * agility;
  const velocityHeading = currentSpeed > 0.1 ? Math.atan2(velocity.x, velocity.z) : transform.rot;
  const travelHeading = slewAngle(velocityHeading, heading, turnRate, dt);
  const turn = normalizeAngle(travelHeading - velocityHeading);
  const headingError = Math.abs(normalizeAngle(heading - velocityHeading));
  const nextWaypoint = mover.tactic?.remaining[0];
  const intermediate = Boolean(nextWaypoint);
  // Route points guide a continuous flight arc. Cruise through the leg and
  // allow a wider turn, rather than braking hard to touch every drawn corner.
  const turnSpeed = speed * (1 - 0.35 * clamp((headingError - Math.PI / 3) / (Math.PI * 2 / 3), 0, 1));
  let cruise = intermediate ? turnSpeed : Math.min(turnSpeed, Math.sqrt(distance * model.tiltAccel), Math.max(0.5, distance * turnRate * 0.7));
  const fastBomber = flight.model === 'bomber' && mover.sprint;
  if (fastBomber) {
    // Brake before a reversal or a sharp bend. Straight legs can use the full sprint speed.
    const exitHeading = nextWaypoint ? Math.atan2(nextWaypoint.x - target.x, nextWaypoint.z - target.z) : heading;
    const bend = Math.max(headingError, Math.abs(normalizeAngle(exitHeading - heading)));
    const cornerSpeed = lerp(speed, model.maxSpeed * 0.5, clamp((bend - 0.2) / 1.2, 0, 1));
    cruise = Math.min(cruise, Math.sqrt(cornerSpeed ** 2 + 2 * model.tiltAccel * distance));
    if (headingError > 1) cruise = Math.min(cruise, model.maxSpeed * 0.5);
  }
  const travelSpeed = approach(currentSpeed, cruise, model.tiltAccel * agility * dt);
  const arrivalRadius = intermediate
    ? Math.max(3, travelSpeed * dt, Math.min(fastBomber ? 32 : Infinity, travelSpeed / Math.max(0.1, turnRate) * (headingError > 1 ? 1.15 : 0.45)))
    : Math.max(ARRIVAL_EPSILON, travelSpeed * dt);
  if (distance <= arrivalRadius) {
    if (intermediate) {
      transform.x += Math.sin(travelHeading) * travelSpeed * dt;
      transform.z += Math.cos(travelHeading) * travelSpeed * dt;
    } else {
      transform.x = target.x;
      transform.z = target.z;
    }
    mover.holdPosition = { ...target };
    mover.target = undefined;
    advanceTacticAfterArrival(sim, entity);
    if (!mover.target && !mover.tactic) {
      const parking = reserveUnitPosition(sim, entity, target);
      if (Math.hypot(parking.x - target.x, parking.z - target.z) > 0.01) issueMoveOrder(sim, [entity], parking.x, parking.z);
    }
    velocity.x = mover.target ? Math.sin(travelHeading) * travelSpeed : 0;
    velocity.z = mover.target ? Math.cos(travelHeading) * travelSpeed : 0;
  } else {
    velocity.x = Math.sin(travelHeading) * travelSpeed;
    velocity.z = Math.cos(travelHeading) * travelSpeed;
    transform.x += velocity.x * dt;
    transform.z += velocity.z * dt;
  }
  transform.rot = slewAngle(transform.rot, travelHeading, turnRate, dt);
  const attitudeT = damp(model.attitudeLag, dt);
  flight.pitchAttitude += ((mover.target ? -model.maxTiltPitch * 0.7 : 0) - flight.pitchAttitude) * attitudeT;
  flight.rollAttitude += (clamp(-turn / Math.max(dt, 0.001) * travelSpeed * 0.012, -model.maxTiltRoll, model.maxTiltRoll) - flight.rollAttitude) * attitudeT;
  flight.bank = flight.rollAttitude;
  const ground = sampleHeight(hf, transform.x, transform.z);
  const desiredY = Math.min(flightCeiling(flight, ground), ground + flight.cruiseAltitude);
  const currentY = transform.y ?? desiredY;
  flight.verticalVelocity = clamp((desiredY - currentY) * 1.6, -model.climbRate, model.climbRate);
  transform.y = clamp(currentY + flight.verticalVelocity * dt, ground + flight.minAGL, flightCeiling(flight, ground));
}

function stepFlightEntity(sim: GameSim, hf: Heightfield, entity: MovingEntity, maxMoverRadius: number, dt: number): void {
  const { transform, velocity, mover } = entity;
  const flight = entity.flight;
  if (!flight) return;

  flight.previousPitchAttitude = flight.pitchAttitude;
  flight.previousRollAttitude = flight.rollAttitude;
  if (flight.launch) {
    const age=Math.max(0,(sim.tick-flight.launch.startedTick)/30);
    if(age<2.5 && !entity.playerControlled) {
      velocity.x=velocity.z=0;flight.verticalVelocity=0;
      const lift=Math.max(0,Math.min(1,(age-1)/1.5));
      const targetY=sampleHeight(hf,transform.x,transform.z)+flight.cruiseAltitude;
      transform.y=flight.launch.fromY+(targetY-flight.launch.fromY)*lift*lift*(3-2*lift);
      return;
    }
    delete flight.launch;
  }

  if (!entity.playerControlled && mover.target) {
    stepAttackThroughFlight(sim, hf, entity, dt);
    return;
  }

  if (!entity.playerControlled && !mover.engage) {
    // Parking is a stable hover, not another throttle/yaw pursuit loop.
    mover.holdPosition ??= { x: transform.x, z: transform.z };
    transform.x = mover.holdPosition.x;
    transform.z = mover.holdPosition.z;
    velocity.x = velocity.z = 0;
    const ground = sampleHeight(hf, transform.x, transform.z);
    const desiredY = Math.min(flightCeiling(flight, ground), ground + flight.cruiseAltitude);
    const currentY = transform.y ?? desiredY;
    flight.verticalVelocity = clamp((desiredY - currentY) * 1.6, -flight.climbRate, flight.climbRate);
    transform.y = clamp(currentY + flight.verticalVelocity * dt, ground + flight.minAGL, flightCeiling(flight, ground));
    const settle = damp(6, dt);
    flight.pitchAttitude *= 1 - settle;
    flight.rollAttitude *= 1 - settle;
    flight.bank = flight.rollAttitude;
    if (mover.faceYaw !== undefined) transform.rot = slewAngle(transform.rot, mover.faceYaw, 2, dt);
    return;
  }

  const model = FLIGHT_MODELS[flight.model];
  const boost = entity.playerControlled?.boost
    ? POSSESSION_BOOST_MULTIPLIER
    : mover.sprint
      ? RTS_SPRINT_MULTIPLIER
      : 1;
  const rankSpeed = combatRankSpeedMultiplier(entity);
  const maxSpeed = model.maxSpeed * boost * rankSpeed;
  const maxReverse = model.maxReverse * boost * rankSpeed;
  const maxStrafe = model.maxStrafe * boost * rankSpeed;
  const speed = Math.hypot(velocity.x, velocity.z);
  const command = entity.playerControlled ? possessedFlightCommand(entity) : aiFlightCommand(sim, entity);
  const yawSpeedT = clamp(speed / maxSpeed, 0, 1);
  const yawRate = lerp(model.yawRateHover, model.yawRateAtSpeed, yawSpeedT) * (flight.agility ?? 1);
  let yawApplied = command.turn * yawRate * dt;
  let aimDeltaForVane = 0;

  if (command.aimYaw !== undefined) {
    const aimDelta = normalizeAngle(command.aimYaw - transform.rot);
    aimDeltaForVane = aimDelta;
    if (entity.playerControlled) {
      const absAim = Math.abs(aimDelta);
      const hardTurnBoost = absAim > Math.PI * 0.62 ? 2.05 : absAim > Math.PI * 0.34 ? 1.55 : 1.1;
      yawApplied += Math.sign(aimDelta) * Math.min(absAim, model.mouseFollowRate * hardTurnBoost * (flight.agility ?? 1) * dt);
    } else {
      const outsideGimbal = Math.max(0, Math.abs(aimDelta) - model.gimbalHalfAngle);
      if (outsideGimbal > 0) yawApplied += Math.sign(aimDelta) * Math.min(outsideGimbal, model.mouseFollowRate * dt);
    }
    if (entity.turret) entity.turret.yaw = slewAngle(entity.turret.yaw, command.aimYaw, entity.turret.turnRate, dt);
  }

  if (speed > maxSpeed * 0.4) {
    const velocityYaw = Math.atan2(velocity.x, velocity.z);
    const vaneDelta = normalizeAngle(velocityYaw - transform.rot);
    const playerTurnSuppression = entity.playerControlled ? clamp(Math.abs(aimDeltaForVane) / Math.PI + Math.abs(command.turn) * 0.65, 0, 0.95) : 0;
    const vaneStep = model.weathervane * (1 - playerTurnSuppression) * yawRate * dt;
    yawApplied += clamp(vaneDelta, -vaneStep, vaneStep);
  }

  const turnLimit = aircraftTurnRateAtSpeed(model.yawRateHover, model.yawRateAtSpeed, speed, model.maxSpeed) * (flight.agility ?? 1) * dt;
  yawApplied = clamp(yawApplied, -turnLimit, turnLimit);
  transform.rot = normalizeAngle(transform.rot + yawApplied);

  // A powered, banked turn redirects momentum rather than shedding it against
  // the body-axis speed limiter. Keep some slip for the heavier gunships.
  if (entity.playerControlled && command.throttle > 0 && speed > 1) {
    const grip = (flight.model === 'jet' || flight.model === 'bomber') ? 0.96 : (flight.model === 'drone' || flight.model === 'reaper') ? 0.9 : 0.82;
    const arc = yawApplied * grip * clamp(speed / 8, 0, 1);
    const vx = velocity.x;
    velocity.x = vx * Math.cos(arc) + velocity.z * Math.sin(arc);
    velocity.z = velocity.z * Math.cos(arc) - vx * Math.sin(arc);
  }

  const noInput = Math.abs(command.throttle) < 0.001 && Math.abs(command.strafe) < 0.001 && Math.abs(command.turn) < 0.001 && Math.abs(command.climb) < 0.001;
  const brakingFromSpeed = command.throttle <= 0 && speed > 8;
  let pitchCmd = command.throttle >= 0 ? -command.throttle * model.maxTiltPitch : -command.throttle * model.maxTiltPitch * 0.38;
  if (brakingFromSpeed) pitchCmd = Math.max(pitchCmd, model.maxTiltPitch * 0.3);
  const turnLean = -(yawApplied / Math.max(0.0001, dt)) * speed * 0.01;
  const rollCmd = clamp(command.strafe * model.maxTiltRoll + turnLean, -model.maxTiltRoll, model.maxTiltRoll);
  const attitudeT = damp(model.attitudeLag, dt);
  flight.pitchAttitude += (pitchCmd - flight.pitchAttitude) * attitudeT;
  flight.rollAttitude += (rollCmd - flight.rollAttitude) * attitudeT;
  flight.bank = flight.rollAttitude;

  const forwardX = Math.sin(transform.rot);
  const forwardZ = Math.cos(transform.rot);
  const rightX = Math.cos(transform.rot);
  const rightZ = -Math.sin(transform.rot);
  const powerScale = Math.abs(command.climb) > 0.5 ? 0.75 : 1;
  const pitchDenom = Math.max(0.001, Math.sin(model.maxTiltPitch));
  const rollDenom = Math.max(0.001, Math.sin(model.maxTiltRoll));
  const accelBoost = boost * (flight.agility ?? 1);
  const accelFwd = (-Math.sin(flight.pitchAttitude) / pitchDenom) * model.tiltAccel * powerScale * accelBoost;
  // Visual turn bank must not generate thrust away from the turn. Pilot
  // strafe is an independent lateral command; AI retains its existing model.
  const sideInput = entity.playerControlled ? command.strafe : Math.sin(flight.rollAttitude) / rollDenom;
  const accelSide = sideInput * model.strafeAccel * powerScale * accelBoost;
  let accelX = accelFwd * forwardX + accelSide * rightX;
  let accelZ = accelFwd * forwardZ + accelSide * rightZ;
  const currentSpeed = Math.hypot(velocity.x, velocity.z);
  const dragK = boost > 1 ? model.dragK / (boost * boost) : model.dragK;
  accelX -= velocity.x * dragK * currentSpeed;
  accelZ -= velocity.z * dragK * currentSpeed;

  velocity.x += accelX * dt;
  velocity.z += accelZ * dt;

  if (noInput) {
    const hoverT = damp(model.hoverDamp, dt);
    velocity.x += (0 - velocity.x) * hoverT;
    velocity.z += (0 - velocity.z) * hoverT;
  }

  limitBodyFlightVelocity(velocity, transform.rot, maxSpeed, maxReverse, maxStrafe);

  if (!mover.holdPosition) sim.spatial.visitNearby(
    transform.x,
    transform.z,
    mover.radius + maxMoverRadius + 8,
    (other) => {
      if (entity === other || !other.mover || !other.flight) return;
      const dx = transform.x - other.transform.x;
      const dz = transform.z - other.transform.z;
      const minD = mover.radius + other.mover.radius + 2.2;
      const d2 = dx * dx + dz * dz;
      if (d2 <= 0.0001 || d2 > minD * minD) return;
      const d = Math.sqrt(d2);
      const push = ((minD - d) / minD) * 8.5 * dt;
      velocity.x += (dx / d) * push;
      velocity.z += (dz / d) * push;
    },
  );

  transform.x = clamp(transform.x + velocity.x * dt, -sim.nav.size / 2, sim.nav.size / 2);
  transform.z = clamp(transform.z + velocity.z * dt, -sim.nav.size / 2, sim.nav.size / 2);

  const ground = sampleHeight(hf, transform.x, transform.z);
  const lookahead = Math.min(2.4, Math.max(0.8, Math.hypot(velocity.x, velocity.z) * 0.08));
  const ahead = sampleHeight(hf, transform.x + velocity.x * lookahead, transform.z + velocity.z * lookahead);
  const currentY = transform.y ?? ground + flight.cruiseAltitude;
  const climbRate = model.climbRate * boost;
  const climbAccel = model.climbAccel * boost;
  let targetVy = command.climb * climbRate;
  if (!entity.playerControlled) {
    const desiredY = Math.min(flightCeiling(flight, Math.max(ground, ahead)), Math.max(ground + flight.cruiseAltitude, ahead + flight.minAGL));
    targetVy = clamp((desiredY - currentY) * 1.6, -climbRate, climbRate);
  } else if (currentY < ahead + flight.minAGL + 0.5) {
    targetVy = Math.max(targetVy, climbRate * 0.7);
  }
  flight.verticalVelocity = approach(flight.verticalVelocity, targetVy, climbAccel * dt);
  const agl = currentY - ground;
  let appliedVy = flight.verticalVelocity;
  if (agl < 8 && appliedVy < 0) appliedVy *= model.groundEffect;
  transform.y = currentY + appliedVy * dt;

  const minFlightY = ground + flight.minAGL;
  if (transform.y < minFlightY) {
    // Flight controls have a safety floor, including over rising terrain. A
    // descent order is never a crash or a source of damage to a living aircraft.
    transform.y = minFlightY;
    flight.verticalVelocity = Math.max(0, flight.verticalVelocity);
  }
  transform.y = Math.min(transform.y, flightCeiling(flight, ground));
}

function possessedFlightCommand(entity: MovingEntity): FlightCommand {
  const controlled = entity.playerControlled;
  const mover = entity.mover;
  mover.target = undefined;
  mover.formationOffset = undefined;
  mover.holdPosition = undefined;
  mover.flow = undefined;
  mover.attackMove = false;
  mover.attackThrough = undefined;
  mover.sprint = undefined;
  mover.attackTargetId = undefined;
  mover.defenseAlert = undefined;
  mover.tactic = undefined;
  return {
    throttle: clamp(controlled?.throttle ?? 0, -1, 1),
    turn: clamp(controlled?.turn ?? 0, -1.65, 1.65),
    strafe: clamp(controlled?.strafe ?? 0, -1, 1),
    climb: clamp(controlled?.climb ?? 0, -1, 1),
    aimYaw: controlled?.aimYaw ?? entity.transform.rot,
  };
}

function aiFlightCommand(sim: GameSim, entity: MovingEntity): FlightCommand {
  const { transform, velocity, mover } = entity;
  const command: FlightCommand = { throttle: 0, turn: 0, strafe: 0, climb: 0 };
  const target = mover.target ?? mover.engage ?? mover.holdPosition;
  if (target) {
    const dx = target.x - transform.x;
    const dz = target.z - transform.z;
    const dist = Math.hypot(dx, dz);
    const arrivalRadius = mover.faceYaw !== undefined ? Math.max(0.8, mover.radius * 0.35) : mover.radius * 2.2;
    if (dist < arrivalRadius) {
      if (mover.target) {
        mover.holdPosition = { x: mover.target.x, z: mover.target.z };
        mover.target = undefined;
        mover.sprint = undefined;
        advanceTacticAfterArrival(sim, entity);
      }
      velocity.x *= 0.9;
      velocity.z *= 0.9;
      command.throttle = mover.holdPosition ? 0 : -0.35;
    } else if (dist > 0.001) {
      const dirX = dx / dist;
      const dirZ = dz / dist;
      const forwardX = Math.sin(transform.rot);
      const forwardZ = Math.cos(transform.rot);
      const rightX = Math.cos(transform.rot);
      const rightZ = -Math.sin(transform.rot);
      const desiredYaw = Math.atan2(dx, dz);
      const yawDelta = normalizeAngle(desiredYaw - transform.rot);
      const slow = clamp(dist / 44, 0.25, 1);
      const forwardDot = dirX * forwardX + dirZ * forwardZ;
      const sideDot = dirX * rightX + dirZ * rightZ;
      command.throttle = clamp(Math.max(0.18, forwardDot) * slow, -0.35, 1);
      command.strafe = clamp(sideDot * 1.15 * slow, -1, 1);
      command.turn = clamp(yawDelta * 1.2, -1, 1);
    }
    mover.engage = undefined;
  } else if (mover.faceYaw !== undefined) {
    const yawDelta = normalizeAngle(mover.faceYaw - transform.rot);
    command.turn = clamp(yawDelta * 1.2, -1, 1);
    command.aimYaw = mover.faceYaw;
  }
  return command;
}

function limitBodyFlightVelocity(velocity: { x: number; z: number }, yaw: number, maxSpeed: number, maxReverse: number, maxStrafe: number): void {
  const forwardX = Math.sin(yaw);
  const forwardZ = Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  let fwd = velocity.x * forwardX + velocity.z * forwardZ;
  let side = velocity.x * rightX + velocity.z * rightZ;
  if (fwd > maxSpeed) fwd = maxSpeed;
  if (maxReverse >= 0 && fwd < -maxReverse) fwd = -maxReverse;
  side = clamp(side, -maxStrafe, maxStrafe);
  velocity.x = forwardX * fwd + rightX * side;
  velocity.z = forwardZ * fwd + rightZ * side;
  const speed = Math.hypot(velocity.x, velocity.z);
  const cap = maxSpeed * 1.12;
  if (speed > cap) {
    const scale = cap / speed;
    velocity.x *= scale;
    velocity.z *= scale;
  }
}

function formationWidth(count: number, faceYaw?: number): number {
  if (count <= 1) return 1;
  if (faceYaw === undefined) return Math.max(1, Math.ceil(Math.sqrt(count)));
  return Math.min(count, Math.max(2, Math.ceil(Math.sqrt(count) * 1.8)));
}

function formationBaseSpacing(entities: Entity[]): number {
  return entities.reduce((spacing, entity) => Math.max(spacing, (entity.mover?.radius ?? 2) * 2 + 2.4), 5.2);
}

function formationSpacing(baseSpacing: number, count: number, formationSpread?: number): number {
  if (formationSpread === undefined || count <= 1) return baseSpacing;
  return clamp(formationSpread / Math.max(1, count - 1), baseSpacing * 0.75, baseSpacing * 3.5);
}

function formationOffset(col: number, row: number, width: number, count: number, spacing: number, faceYaw?: number): { x: number; z: number } {
  const rows = Math.ceil(count / width);
  const localX = (col - (width - 1) / 2) * spacing;
  const localZ = (row - (rows - 1) / 2) * spacing;
  if (faceYaw === undefined) return { x: localX, z: localZ };
  const rightX = Math.cos(faceYaw);
  const rightZ = -Math.sin(faceYaw);
  const backX = -Math.sin(faceYaw);
  const backZ = -Math.cos(faceYaw);
  return {
    x: rightX * localX + backX * localZ,
    z: rightZ * localX + backZ * localZ,
  };
}

function attackCenterDistance(attackers: Entity[], target: Entity): number {
  const targetRadius = target.collider?.radius ?? target.selectable?.radius ?? 2.5;
  const ranges: number[] = [];
  for (const attacker of attackers) {
    for (const weapon of attackWeapons(attacker)) {
      if (!target.armor) continue;
      const def = WEAPONS[weapon.kind as WeaponKind];
      if (!def || !def.targetTypes.includes(target.armor.kind)) continue;
      ranges.push(weapon.range || def.range);
    }
  }
  const shortestRange = ranges.length > 0 ? Math.min(...ranges) : 48;
  const minimumEdgeGap = targetRadius + 10;
  const preferred = Math.max(targetRadius + 18, shortestRange * 0.76);
  const maximum = Math.max(minimumEdgeGap, shortestRange * 0.88);
  return clamp(preferred, minimumEdgeGap, maximum);
}

function attackWeapons(entity: Entity) {
  if (entity.weapons) return [entity.weapons.primary, entity.weapons.secondary].filter((weapon): weapon is NonNullable<typeof weapon> => weapon !== undefined);
  return entity.weapon ? [entity.weapon] : [];
}

// Stable numeric codes for enum values — hashing by string length collided
// equal-length states (e.g. 'seeking' vs 'to-node'), masking desyncs.
const HARVESTER_STATE_CODE: Record<string, number> = {
  seeking: 1,
  'to-node': 2,
  gathering: 3,
  'to-refinery': 4,
  depositing: 5,
};
const PROJECTILE_KIND_CODE: Record<string, number> = {
  bomb: 1,
  grenade: 2,
  atRocket: 3,
  agMissile: 4,
  aaMissile: 5,
  scoutMissile: 6,
  tankMissile: 7,
  siegeMissile: 8,
  tankBomb: 9,
  kineticShell: 10,
  artilleryShell: 11,
};

export function hashSim(sim: GameSim): number {
  let h = 0x811c9dc5 >>> 0;
  const mix = (v: number) => {
    h = Math.imul(h ^ v, 0x01000193) >>> 0;
  };
  const mixText = (value?: string): void => {
    if (!value) {
      mix(0);
      return;
    }
    mix(value.length);
    for (let index = 0; index < value.length; index++) mix(value.charCodeAt(index));
  };
  const entities = Array.from(sim.world.entities).sort((a, b) => a.id - b.id);
  for (const entity of entities) {
    mix(entity.id);
    mix(entity.terrainRevealedUntilTick ?? 0);
    if(entity.campaign){
      mix(entity.campaign.phase==='quiet'?1:entity.campaign.phase==='attack'?2:entity.campaign.phase==='victory'?3:4);
      mix(entity.campaign.strikeCount);entity.campaign.targetIds.forEach(mix);entity.campaign.nextStrikeTicks.forEach(mix);
    }
    mix(entity.mover?.objectiveDuty ?? 0);
    if (entity.objective) {
      const o = entity.objective;
      mix(o.kind === 'radar' ? 1 : o.kind === 'oil' ? 2 : 3);
      mix(o.ownerTeam ?? 0); mix(o.capturingTeam ?? 0);
      mix(o.captureTicks); mix(o.contested ? 1 : 0); mix(o.rewardTicks); mix(o.lastIncomeTick ?? -1);
    }
    if(entity.fpvDive){mix(Math.round(entity.fpvDive.x*100));mix(Math.round(entity.fpvDive.z*100));mix(entity.fpvDive.targetId??0);mix(Math.round(entity.fpvDive.remaining*1000));}
    if(entity.battleRecord)for(const kind of ['dealt','received'] as const){const teams=Object.keys(entity.battleRecord[kind]).map(Number).sort((a,b)=>a-b);mix(kind==='dealt'?0xd1:0xd2);mix(teams.length);for(const team of teams){mix(team);mix(Math.round(entity.battleRecord[kind][team]*100));}}
    if(entity.aiDeterrence)for(const team of Object.keys(entity.aiDeterrence).map(Number).sort((a,b)=>a-b)){const memory=entity.aiDeterrence[team];mix(team);mix(memory.failures);mix(memory.tick);mix(Math.round(memory.requiredHp*100));}
    mix(entity.team?.id ?? 0);
    if (entity.artillery) { mixText(entity.artillery.phase); mix(Math.round(entity.artillery.elapsed*1000)); mix(entity.artillery.deploy?1:0); }
    mix(Math.round(entity.transform.x * 100));
    mix(Math.round((entity.transform.y ?? 0) * 100));
    mix(Math.round(entity.transform.z * 100));
    mix(Math.round(entity.transform.rot * 10000));
    if (entity.velocity) {
      mix(Math.round(entity.velocity.x * 100));
      mix(Math.round(entity.velocity.z * 100));
    }
    if (entity.impactMomentum) {
      mix(Math.round(entity.impactMomentum.x * 1000));
      mix(Math.round(entity.impactMomentum.z * 1000));
      mix(Math.round(entity.impactMomentum.yaw * 1000));
      mix(Math.round(entity.impactMomentum.ttl * 1000));
      mix(Math.round((entity.impactMomentum.stagger ?? 0) * 1000));
    }
    if (entity.turret) mix(Math.round(entity.turret.yaw * 10000));
    if (entity.building) {
      mixText(entity.building.kind);
      mix(Math.round(entity.building.buildProgress * 1000));
      mix(entity.building.repair ? 1 : 0);
      if (entity.building.repair) mix(Math.round(entity.building.repair.elapsed * 1000));
      mix(entity.building.complete ? 1 : 0);
    }
    if (entity.producer) {
      const active = entity.producer.active;
      mix(active ? 1 : 0);
      if (active) {
        mixText(active.kind);
        mix(Math.round(active.remaining * 1000));
      }
      mix(entity.producer.queue.length);
      for (const job of entity.producer.queue) {
        mixText(job.kind);
        mix(Math.round(job.remaining * 1000));
      }
      mix(entity.producer.rally ? Math.round(entity.producer.rally.x * 10) : 0);
      mix(entity.producer.rally ? Math.round(entity.producer.rally.z * 10) : 0);
    }
    if (entity.mover) {
      mix(entity.mover.target ? Math.round(entity.mover.target.x * 10) : 0);
      mix(entity.mover.target ? Math.round(entity.mover.target.z * 10) : 0);
      mix(entity.mover.engage ? Math.round(entity.mover.engage.x * 10) : 0);
      mix(entity.mover.engage ? Math.round(entity.mover.engage.z * 10) : 0);
      mix(entity.mover.holdPosition ? Math.round(entity.mover.holdPosition.x * 10) : 0);
      mix(entity.mover.holdPosition ? Math.round(entity.mover.holdPosition.z * 10) : 0);
      mix(entity.mover.attackTargetId ?? 0);
      mix(Math.round((entity.mover.yawRate ?? 0) * 10000));
      mix(entity.mover.turnaround ? Math.round(entity.mover.turnaround.targetYaw * 10000) : 0);
      mix(entity.mover.turnaround?.direction ?? 0);
      mix(entity.mover.attackMove ? 1 : 0);
      mix(entity.mover.attackThrough ? 1 : 0);
      mix(entity.mover.aggressive ? 1 : 0);
      mix(entity.mover.formationReforming ? 1 : 0);
      mix(['tight', 'spread', 'wedge'].indexOf(entity.mover.formationPreset ?? '') + 1);
      mix(Math.round((entity.mover.formationSlot?.x ?? 0) * 100));
      mix(Math.round((entity.mover.formationSlot?.z ?? 0) * 100));
      mix(entity.mover.faceYaw === undefined ? 0 : Math.round(entity.mover.faceYaw * 10000));
      mix(entity.mover.defenseAlert?.targetId ?? 0);
      mix(entity.mover.defenseAlert ? Math.round(entity.mover.defenseAlert.ttl * 1000) : 0);
      mix(entity.mover.sprint ? 1 : 0);
      mix(entity.mover.artilleryEscort ?? 0);
      if (entity.mover.tactic) {
        const priorities = entity.mover.tactic.targetPriorities ?? [];
        mix(priorities.length);
        for (const priority of priorities) for (let i = 0; i < priority.length; i++) mix(priority.charCodeAt(i));
        mix(entity.mover.tactic.startAtTick ?? 0);
        mix(entity.mover.tactic.remaining.length);
        for (const point of entity.mover.tactic.remaining) {
          mix(Math.round(point.x * 10));
          mix(Math.round(point.z * 10));
        }
        const end = entity.mover.tactic.endAction;
        mix(end.kind === 'hold' ? 1 : end.kind === 'attack-move' ? 2 : end.kind === 'attack-through' ? 4 : 3);
        if (end.kind === 'attack') mix(end.targetId);
      }
    }
    if (entity.aiCombat) mix(entity.aiCombat.nextAcquireTick ?? 0);
    if (entity.infantryStance) {
      mix(Math.round(entity.infantryStance.height * 10000));
      mix(Math.round(entity.infantryStance.velocity * 10000));
      mix(Math.round(entity.infantryStance.crouch * 10000));
      mix(entity.infantryStance.jumpHeld ? 1 : 0);
      mix(Math.round((entity.infantryStance.bikePitch ?? 0) * 10000));
      mix(Math.round((entity.infantryStance.bikeSpin ?? 0) * 10000));
    }
    if (entity.playerControlled) {
      mix(Math.round(entity.playerControlled.throttle * 1000));
      mix(Math.round(entity.playerControlled.turn * 1000));
      mix(Math.round(entity.playerControlled.aimYaw * 10000));
      mix(Math.round((entity.playerControlled.climb ?? 0) * 1000));
      mix(Math.round((entity.playerControlled.strafe ?? 0) * 1000));
      mix(entity.playerControlled.boost ? 1 : 0);
    }
    if (entity.weapon) {
      mix(Math.round(entity.weapon.cooldown * 1000));
      mix(entity.weapon.targetId ?? 0);
    }
    if (entity.building) {
      mix(entity.building.defenseLevel ?? 0);
      mix(Math.round((entity.building.airDefenseWeapon?.cooldown ?? 0) * 1000));
      mix(entity.building.airDefenseWeapon?.targetId ?? 0);
    }
    if (entity.weapons?.secondary) {
      mix(Math.round(entity.weapons.secondary.cooldown * 1000));
      mix(entity.weapons.secondary.targetId ?? 0);
    }
    if (entity.specialWeapon) {
      mix(Math.round(entity.specialWeapon.cooldown * 1000));
      mix(entity.specialWeapon.targetId ?? 0);
    }
    if (entity.unitUpgrades) {
      for (const id of entity.unitUpgrades.ids) for (let i = 0; i < id.length; i++) mix(id.charCodeAt(i));
      if (entity.unitUpgrades.escortDrone) {
        mix(Math.round(entity.unitUpgrades.escortDrone.cooldown * 1000));
        mix(entity.unitUpgrades.escortDrone.targetId ?? 0);
        mix(Math.round(entity.unitUpgrades.escortDrone.orbitAngle * 10000));
      }
    }
    if (entity.flight) {
      mix(Math.round(entity.flight.cruiseAltitude * 1000));
      mix(entity.flight.launch?.startedTick ?? -1);
      mix(Math.round((entity.flight.launch?.fromY ?? 0)*1000));
      mix(Math.round((entity.flight.agility ?? 1) * 1000));
      mix(Math.round(entity.flight.pitchAttitude * 1000));
      mix(Math.round(entity.flight.rollAttitude * 1000));
      mix(Math.round(entity.flight.verticalVelocity * 1000));
    }
    if (entity.destroyed?.aircraftCrash) {
      mix(Math.round(entity.destroyed.aircraftCrash.velocityX * 1000));
      mix(Math.round(entity.destroyed.aircraftCrash.velocityZ * 1000));
      mix(Math.round(entity.destroyed.aircraftCrash.verticalVelocity * 1000));
      mix(Math.round(entity.destroyed.aircraftCrash.yawRate * 1000));
      mix(Math.round(entity.destroyed.aircraftCrash.rollRate * 1000));
      mix(Math.round(entity.destroyed.aircraftCrash.pitchRate * 1000));
      mix(entity.destroyed.aircraftCrash.impacted ? 1 : 0);
    }
    if (entity.structureDamage) {
      mix(entity.structureDamage.cols);
      mix(entity.structureDamage.rows);
      mix(entity.structureDamage.tiers);
      mix(entity.structureDamage.version);
      for (const cell of entity.structureDamage.cells) mix(cell);
    }
    if (entity.health) mix(Math.round(entity.health.current * 100));
    mix(entity.destroyed ? Math.round(entity.destroyed.remaining * 1000) : 0);
    if (entity.cargo) {
      mix(entity.cargo.capacity);
      mix(Math.round(entity.cargo.amount * 100));
    }
    if (entity.harvester) {
      mix(HARVESTER_STATE_CODE[entity.harvester.state] ?? 0);
      mix(entity.harvester.nodeId ?? 0);
      mix(entity.harvester.refineryId ?? 0);
      mix(Math.round(entity.harvester.timer * 1000));
      mix(Math.round((entity.harvester.threatTimer ?? 0) * 1000));
      mix(Math.round((entity.harvester.lastHealth ?? 0) * 100));
    }
  }
  for (const projectile of sim.projectiles) {
    mix(PROJECTILE_KIND_CODE[projectile.kind] ?? 0);
    mix(Math.round((projectile.x ?? projectile.toX) * 100));
    mix(Math.round((projectile.y ?? 0) * 100));
    mix(Math.round((projectile.z ?? projectile.toZ) * 100));
    mix(Math.round(projectile.toX * 100));
    mix(Math.round(projectile.toZ * 100));
    mix(Math.round(projectile.elapsed * 1000));
    mix(Math.round((projectile.launchDelay ?? 0) * 1000));
    mix(projectile.manualAim ? 1 : 0);
    mix(projectile.strategic ? 1 : 0);
    mix(projectile.strategicProfile === 'ballistic' ? 1 : projectile.strategicProfile === 'drone' ? 2 : 0);
    mix(projectile.directTargetId ?? 0);
    mix(projectile.homing?.targetId ?? 0);
    mix(Math.round((projectile.homing?.remainingLifetime ?? 0) * 1000));
    mix(Math.round((projectile.homing?.traveledDistance ?? 0) * 100));
    mix(Math.round((projectile.homing?.directionX ?? 0) * 10000));
    mix(Math.round((projectile.homing?.directionY ?? 0) * 10000));
    mix(Math.round((projectile.homing?.directionZ ?? 0) * 10000));
    mix(Math.round((projectile.strategicSeeker?.radius ?? 0) * 100));
    mix(Math.round((projectile.strategicSeeker?.fallbackX ?? 0) * 100));
    mix(Math.round((projectile.strategicSeeker?.fallbackY ?? 0) * 100));
    mix(Math.round((projectile.strategicSeeker?.fallbackZ ?? 0) * 100));
    mix(projectile.strategicSeeker?.fallbackTargetTeamId ?? 0);
    mix(projectile.strategicSeeker?.lockedTargetId ?? 0);
    mix(Math.round((projectile.strategicLift ?? 0) * 100));
    mix(projectile.strategicId ?? 0);
    mix(projectile.strategicTargetTeamId ?? 0);
    mix(Math.round((projectile.strategicHealth ?? 0) * 100));
    mix(Math.round((projectile.strategicMaxHealth ?? 0) * 100));
    mix(projectile.strategicInterceptor?.targetStrategicId ?? 0);
    mix(Math.round((projectile.strategicInterceptor?.damage ?? 0) * 100));
    mix(projectile.strategicInterceptor?.sourceKind === 'tower' ? 1 : projectile.strategicInterceptor?.sourceKind === 'aircraft' ? 2 : 0);
    mix(projectile.attackerId);
  }
  for (const node of sim.resourceNodes) {
    mix(node.id);
    mix(Math.round(node.x * 100));
    mix(Math.round(node.z * 100));
    mix(Math.round(node.radius * 100));
    mix(node.capacity);
    mix(Math.round(node.remaining));
  }
  mix(sim.rules.autoCombat ? 1 : 0);
  mix(sim.rules.autoDefense ? 1 : 0);
  return h >>> 0;
}

// First-person movement can accumulate tiny cross-engine floating-point
// differences even when both players see the same combat outcome. This compact
// hash intentionally ignores transforms and weapon interpolation while keeping
// the authoritative facts that must never disagree: which entities exist,
// their team, health, and whether they are dead. It lets multiplayer verify the
// tank-death state every second without repeatedly pausing to correct harmless
// sub-centimetre motion differences.
export function hashCriticalSimState(sim: GameSim): number {
  let h = 0x811c9dc5 >>> 0;
  const mix = (value: number): void => {
    h = Math.imul(h ^ value, 0x01000193) >>> 0;
  };
  const entities = Array.from(sim.world.entities).sort((a, b) => a.id - b.id);
  for (const entity of entities) {
    mix(entity.id);
    mix(entity.terrainRevealedUntilTick ?? 0);
    if(entity.campaign){
      mix(entity.campaign.phase==='quiet'?1:entity.campaign.phase==='attack'?2:entity.campaign.phase==='victory'?3:4);
      mix(entity.campaign.strikeCount);entity.campaign.targetIds.forEach(mix);entity.campaign.nextStrikeTicks.forEach(mix);
    }
    mix(entity.mover?.objectiveDuty ?? 0);
    if (entity.objective) {
      const o = entity.objective;
      mix(o.kind === 'radar' ? 1 : o.kind === 'oil' ? 2 : 3);
      mix(o.ownerTeam ?? 0); mix(o.capturingTeam ?? 0);
      mix(o.captureTicks); mix(o.contested ? 1 : 0); mix(o.rewardTicks); mix(o.lastIncomeTick ?? -1);
    }
    mix(entity.team?.id ?? 0);
    mix(entity.health ? Math.round(entity.health.current * 100) : -1);
    mix(entity.destroyed ? 1 : 0);
    mix(entity.building?.defenseLevel ?? 0);
    mix(Math.round((entity.flight?.cruiseAltitude ?? 0) * 1000));
  }
  return h >>> 0;
}
