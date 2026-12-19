import { prewarmMissileExplosion } from './render/missileExplosion';
import { applyUSAProfile, spawnUSSpecialist, USA_SPECIALISTS } from './content/usa';
import { applyUkraineProfile } from './content/ukraine';
import { stageTerrainPreview } from './sim/terrainPreview';
import { createConnectionRecovery, promptToRejoin } from './net/recoveryUi';
import { setArtilleryDeployment } from './sim/artillery';
import { applyGraphicsPreference, createGraphicsControl } from './render/graphicsPreference';
import { createLandingCapture } from './dev/landingCapture';
import { showSinglePlayerModes } from './campaign/modeSelect';
import { CampaignHud } from './campaign/campaignHud';
import { seedFirstLight, campaignState, stepFirstLight } from './campaign/firstLight';
import { seedObjectives } from './sim/objectives';
import { ObjectiveView } from './render/objectiveView';
import './ui/objectives.css';
import { StrategicIntelFeed } from './ui/strategicIntelFeed';
import { strategicWarningAudience } from './ui/strategicReports';
import { createStructureDamage } from './sim/structureDamage';
import { threatBearing } from './ui/threatBearing';
import { applyArmyNations, armyName, armyTag, NATIONS, nationsForDoctrines } from './content/nations';
import { applyLocalSideLabels, structureLabel } from './content/sideLabels';
import { CodeRedAlert } from './ui/codeRedAlert';
import { sanitizeTerrainLayout, type TerrainLayout } from './sim/heightfield';
import { Color, Fog, MeshStandardMaterial } from 'three';
import { betaPlayerName, fadeOutLandingMusic, showLandingScreen, startLandingMusic, type LandingIntent } from './landing';
import { createCommanderChip, currentCommander, renderLobbyAvatar } from './identity/commander';
import { enlistedCommander } from './identity/enlist';
import type { FeedbackMatchMetadata } from './backoffice';
import { sendTelemetryEvent, trackMatchTelemetry, approximatePathLength, summarizeUnitKinds, type MatchTelemetry } from './telemetry';
import { secureRandomUuid } from './crypto';
import { summarizeCombatRankShares } from './sim/combatRank';
import { installActiveMatchExitGuard, type ActiveMatchExitGuard } from './activeMatchExitGuard';
import { configureHowToPlayLifecycle, hideHowToPlayWidget, openHowToPlay, showHowToPlayWidget } from './howToPlay';
import { showMissionBriefing } from './missionBriefing';
import { markOpeningBriefingSeen, shouldShowOpeningBriefing } from './openingBriefing';
import { NARRATIVE_CHARACTERS_ENABLED } from './experienceFlags';
import './setup.css';
import './ui/gameTheme.css';
import './mobile.css';
import './mobilePortrait.css';
import './durabilityPreview.css';
import './smokePreview.css';
import './outcomeScreen.css';
import './ui/menuTheme.css';
import './ui/roomLobby.css';
import { EnemyCommander } from './ai/commander';
import { stageWallPerformancePreview } from './match/wallPerformancePreview';
import { stageCoordinationPreview } from './match/coordinationPreview';
import { AudioDirector } from './audio/audioDirector';
import { showSfxPreview } from './audio/sfxPreview';
import { installStandaloneButtonSounds } from './audio/uiMenuSounds';
import { UnitVoiceDirector } from './audio/unitVoiceDirector';
import {
  DEFAULT_ORE_AMOUNT,
  DEFAULT_MAP_ID,
  DEFAULT_MAP_SIZE,
  MAP_PRESETS,
  MAP_SIZE_IDS,
  MAP_SIZE_PRESETS,
  ORE_AMOUNT_MAX,
  ORE_AMOUNT_MIN,
  ORE_AMOUNT_STEP,
  TERRAIN_RELIEF_MAX,
  TERRAIN_RELIEF_MIN,
  TERRAIN_RELIEF_STEP,
  defaultTerrainRelief,
  mapConfig,
  oreFieldCount,
  sanitizeMapId,
  sanitizeMapSize,
  sanitizeOreAmount,
  sanitizeTerrainRelief,
  type MapId,
  type MapSize,
  type MapAtmosphere,
} from './content/maps';
import { STRUCTURES, type StructureKind, type UnitKind } from './content/phase3';
import {
  ARMY_DOCTRINE_IDS,
  ARMY_DOCTRINES,
  doctrineAllows,
  defaultArmyDoctrines,
  sanitizeArmyDoctrine,
  sanitizeArmyDoctrines,
  type ArmyDoctrineAssignments,
} from './content/armyDoctrines';
import { WEAPONS, type WeaponKind } from './content/phase4';
import { arsenalForUnit } from './content/unitArsenal';
import { isFortressTower } from './content/fortress';
import { AI_DIFFICULTY, type Difficulty, type Personality } from './content/phase6';
import { COMBAT_MODE_DESCRIPTIONS, COMBAT_MODES, type CombatMode } from './content/rules';
import {
  armyStartPosition,
  sanitizeSpawnPoints,
  spawnPointsFromSlots,
  type ArmySpawnPoints,
  type SpawnPoint,
} from './content/startPositions';
import { Input } from './engine/input';
import { AccumulatorTickDriver, GameLoop, NetworkTickDriver, SIM_HZ } from './engine/loop';
import { FirstContactGate, findFirstVisibleHostileEntity } from './firstContact';
import { advanceTick } from './match/advanceTick';
import { BattleDebriefTracker, type MatchSnapshot } from './match/battleDebrief';
import {
  openingFormationBasis,
  openingFormationPoint,
  openingStagingDepth,
  type OpeningFormationBasis,
} from './match/openingDeployment';
import { aiControlledTeams, ensureOpposingSides, formatArmyMatchup, isVictoryFromHostileBuildingCounts, shouldAutostartFromUrl } from './match/startup';
import { spawnStressBase, spawnStressInfantry } from './match/stressScenario';
import { createDestructionPreviewPanel, isDestructionPreviewQuery } from './match/destructionPreview';
import { FirstPersonController } from './modes/firstPersonController';
import { RtsCameraRig } from './modes/rtsCamera';
import { RtsController } from './modes/rtsController';
import { createMapSelector } from './ui/mapSelector';
import { MobileGameControls } from './mobile/gameControls';
import { isMobileTouchDevice, MobileAppViewport } from './mobile/platform';
import { LockstepRuntime } from './net/commands';
import { clearActiveMultiplayerMatch, readActiveMultiplayerMatch, rememberActiveMultiplayerMatch } from './net/activeMatch';
import { multiplayerInviteUrl, roomFromInvite } from './net/invite';
import { MultiplayerClient, normalizeRoomCode, normalizedBaseUrl, shouldLaunchLocalSkirmish, waitForMultiplayerServer, type MultiplayerEvent, type MultiplayerRoom, type MultiplayerSession, type TacticalPingKind } from './net/multiplayer';
import { AssetPipeline } from './render/assets';
import { BattlefieldAtmosphere } from './render/atmosphere';
import { BuildingView } from './render/buildingView';
import { CombatView } from './render/combatView';
import { EconomyFxView } from './render/economyFxView';
import { FogView } from './render/fogView';
import { GroundTrailView } from './render/groundTrailView';
import { InstancedMeshRegistry } from './render/instancing';
import { OrderMarkerView } from './render/orderMarkerView';
import { applyArmyFactionColors, armyFactionPalettes, colorCss } from './render/palette';
import { isExplicitQualityTier, qualityTierFromQuery, RenderContext } from './render/renderer';
import { buildScatter } from './render/scatter';
import { TerrainView } from './render/terrainMesh';
import { UnitView } from './render/unitView';
import { WaterView } from './render/water';
import { WeatherView } from './render/weatherView';
import { AtmosphereTransition, weatherDensityFor, type AtmosphereSnapshot } from './render/atmosphereTransition';
import {
  resolveAtmosphere,
  sanitizeTimeOfDay,
  sanitizeWeather,
  TIME_OF_DAY_IDS,
  TIME_OF_DAY_LABELS,
  WEATHER_IDS,
  WEATHER_LABELS,
  type TimeOfDay,
  type Weather,
} from './content/atmosphereVariants';
import { SnowfallView } from './render/weather';
import {
  buildings,
  cancelStructureBuild,
  cancelUnitQueue,
  createEconomy,
  createInitialBase,
  enterReadyStructurePlacement,
  isStructureReady,
  placeStructure,
  queueUnit,
  recomputePower,
  setPrimaryProducer,
  setProducerRally,
  spawnInfantryAt,
  startBuildingRepair,
  startStructureBuild,
  stepEconomy,
  upgradeEmberDroneQuantity,
  upgradeEmberDroneWarhead,
  upgradeStrategicAccuracy,
  upgradeStrategicMissile,
  updatePlacement,
} from './sim/economy';
import {
  emberScatterRadius,
  emberLaunchReadiness,
  launchEmberDroneAt,
  launchStrategicMissileAt,
  strategicAccuracy,
  strategicLaunchReadiness,
  strategicMissileAccuracyLevel,
} from './sim/strategicWarfare';
import { generateHeightfield, sampleHeight } from './sim/heightfield';
import { chooseStrategicSeed } from './sim/strategicSeed';
import { damageForArmor, issueAttackOrder } from './sim/combat';
import { directionalImpactResponse } from './sim/impactModel';
import { restoreEconomyState, restoreSerializedSim, serializeMatchState, type SerializedMatchState } from './sim/serialize';
import { purchaseUnitUpgrade, unitKindForUpgrade } from './sim/upgrades';
import { VisibilityGrid } from './sim/visibility';
import {
  createGameSim,
  areTeamsHostile,
  entityById,
  issueMoveOrder,
  selectedEntities,
  setSelected,
  setAggressiveMode,
  setFormationPreset,
  spawnHammerheadAt,
  spawnScoutTankAt,
  spawnSiegeTankAt,
  spawnArtilleryAt,
  spawnTankAt,
  spawnVultureAt,
  spawnWaspAt,
  type CombatEvent,
} from './sim/world';
import { issueTacticOrder } from './sim/tactics';
import type { Entity } from './sim/components';
import { BaseUnderAttackGate, findFriendlyBuildingUnderAttack } from './ui/baseUnderAttack';
import { Hud } from './ui/hud';
import { MissionComms } from './ui/missionComms';
import { showOutcomeScreen } from './ui/outcomeScreen';
import { SelectionBar } from './ui/selectionBar';
import { Sidebar } from './ui/sidebar';
import { TacticPlanner, type TacticExecutePayload } from './ui/tacticPlanner';
import { QuickTactic } from './ui/quickTactic';
import { renderTacticalMap, type TacticalMapDeployment } from './ui/tacticalMap';
import { unitDisplayName } from './ui/unitDisplayName';
import { defenseLevel, purchaseDefenseUpgrade } from './sim/defenseUpgrades';
import { UnitLossFeed, installUnitLossTest } from './ui/unitLossFeed';

const nextFrame = (): Promise<number> => new Promise((resolve) => requestAnimationFrame(resolve));
const SKIRMISH_STORAGE_KEY = 'iron-dominion.skirmish.v1';
const AUTOSTART_STORAGE_KEY = 'iron-dominion.autostart.v1';
const SAVE_STORAGE_KEY = 'iron-dominion.save.v1';
const LOAD_SAVE_STORAGE_KEY = 'iron-dominion.load-save.v1';
const MULTIPLAYER_SERVER_STORAGE_KEY = 'iron-dominion.multiplayer.server.v1';
const MULTIPLAYER_PLAYER_STORAGE_KEY = 'iron-dominion.multiplayer.players.v1';
const MULTIPLAYER_REMATCH_STORAGE_KEY = 'iron-dominion.multiplayer.rematch.v1';
const MATCH_HISTORY_STORAGE_KEY = 'iron-dominion.match-history.v1';
let activeMatchExitGuard: ActiveMatchExitGuard | undefined;

interface SkirmishSettings {
  campaign?: 'first-light';
  mapId: MapId;
  mapSize: MapSize;
  seed: number;
  oreAmount: number;
  terrainRelief: number;
  terrainLayout?: TerrainLayout;
  timeOfDay: TimeOfDay;
  weather: Weather;
  ai: Difficulty;
  aiStyle: Personality;
  debug: boolean;
  combatMode: CombatMode;
  armyDoctrines: ArmyDoctrineAssignments;
  armyCount: ArmyCount;
  armySides: ArmySides;
  spawnSlots: ArmySpawnSlots;
  spawnPoints: ArmySpawnPoints;
}

type ArmyCount = 2 | 3 | 4 | 5 | 6 | 7;
type ArmySides = number[];
type ArmySpawnSlots = number[];

interface ArmyRuntime {
  team: number;
  side: number;
  economy: ReturnType<typeof createEconomy>;
  base: ReturnType<typeof createInitialBase>;
  vision: VisibilityGrid;
  commander?: EnemyCommander;
}

interface SmokePreviewStage {
  focus: { x: number; z: number };
  forward: { x: number; z: number };
  right: { x: number; z: number };
  points: {
    missile: { x: number; z: number };
    tank: { x: number; z: number };
    strategic: { x: number; z: number };
  };
}

type CinematicShot = 'overview' | 'frontline' | 'base' | 'air';
type ImpactPreview = 'side' | 'top' | 'salvo' | 'near';

interface CinematicWarScene {
  units: Entity[];
  localAircraft: Entity[];
  focus: { x: number; z: number };
  friendlyBase: { x: number; z: number };
  forward: { x: number; z: number };
  right: { x: number; z: number };
}

interface ImpactMovementDemoScene {
  units: Entity[];
  tanks: Entity[];
  infantry: Entity[];
  aircraft: Entity[];
  focus: { x: number; z: number };
  routeA: { x: number; z: number };
  routeB: { x: number; z: number };
  forward: { x: number; z: number };
  right: { x: number; z: number };
}

interface DurabilityPreviewSquad {
  kind: 'jackal' | 'm17' | 'mauler';
  label: string;
  weaponKind: WeaponKind;
  units: Entity[];
}

interface DurabilityPreviewScene {
  units: Entity[];
  squads: DurabilityPreviewSquad[];
  targets: Entity[];
  focus: { x: number; z: number };
  forward: { x: number; z: number };
  right: { x: number; z: number };
}

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard', 'extra-hard'];
const PERSONALITIES: Personality[] = ['turtle', 'rusher', 'balanced'];
const DIFFICULTY_DESCRIPTIONS: Record<Difficulty, string> = {
  easy: 'Slower reactions, weaker economy, delayed first attack, and less accurate combat. Good for learning and V-mode fights.',
  normal: 'Baseline public match pacing. Honest income, fair reactions, pressure after the opening.',
  hard: 'Faster reactions, stronger economy, early air power, interception and coordinated ground assaults.',
  'extra-hard': 'Relentless combined-arms pressure: larger air wings, defense strikes and multi-front assaults. 2× ore income; no hidden-unit vision.',
};
const PERSONALITY_DESCRIPTIONS: Record<Personality, string> = {
  turtle: 'Builds up, defends longer, then sends heavier pressure.',
  rusher: 'Cuts economy corners and attacks early with smaller squads.',
  balanced: 'Mixes economy, tech, and attacks for the default skirmish rhythm.',
};

const MAP_SIZE_DESCRIPTIONS: Record<MapSize, string> = Object.fromEntries(
  MAP_SIZE_IDS.map((id) => [id, MAP_SIZE_PRESETS[id].description]),
) as Record<MapSize, string>;
const ORE_AMOUNT_LABELS: Record<number, string> = {
  50: 'SPARSE',
  75: 'LOW',
  100: 'STANDARD',
  125: 'HIGH',
  150: 'RICH',
  175: 'ABUNDANT',
  200: 'MAXIMUM',
};
const LOBBY_COLORS = {
  jade: '#67d59b',
  crimson: '#ed6a5c',
  azure: '#67b8ef',
  amber: '#e8b854',
} as const;

function escapeLobbyText(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}


function renderLobbyMapPreview(
  root: HTMLDivElement,
  map: (typeof MAP_PRESETS)[MapId],
  seed: number,
  mapSize: MapSize,
  oreAmount: number,
  terrainRelief: number,
  deployments: TacticalMapDeployment[] = [],
  onDeploymentMove?: (army: number, point: SpawnPoint) => void,
  terrainLayout: TerrainLayout = 'classic',
): void {
  renderTacticalMap(root, { mapId: map.id, mapSize, seed, oreAmount, terrainRelief, terrainLayout, deployments, onDeploymentMove });
}

function oreAmountLabel(value: unknown): string {
  const amount = sanitizeOreAmount(value) ?? DEFAULT_ORE_AMOUNT;
  return ORE_AMOUNT_LABELS[amount] ?? `${amount}%`;
}

function terrainReliefLabel(value: unknown): string {
  const relief = sanitizeTerrainRelief(value) ?? 100;
  if (relief <= 50) return 'GENTLE';
  if (relief <= 75) return 'ROLLING';
  if (relief <= 100) return 'TACTICAL';
  if (relief <= 125) return 'DEEP';
  return 'EXTREME';
}

function setupMapDeployments(
  armyCount: ArmyCount,
  armySides: ArmySides,
  armyDoctrines: ArmyDoctrineAssignments,
  spawnPoints: ArmySpawnPoints,
): TacticalMapDeployment[] {
  const palettes = armyFactionPalettes(armyDoctrines.slice(0, armyCount), armySides.slice(0, armyCount));
  const nations = nationsForDoctrines(armyDoctrines.slice(0, armyCount));
  return Array.from({ length: armyCount }, (_, offset) => {
    const army = offset + 1;
    return {
      army,
      side: armySides[offset] ?? army,
      color: palettes[offset] ? colorCss(palettes[offset].accent) : '#d7dde0',
      label: army === 1 ? `${NATIONS[nations[offset]].tag} · YOU` : NATIONS[nations[offset]].tag,
      detail: army === 1 ? 'COMMAND' : 'AI START',
      isLocal: army === 1,
      point: spawnPoints[offset],
    };
  });
}

function createMatchHistoryPanel(): HTMLDivElement {
  const root = document.createElement('div');
  root.style.cssText = 'display:grid;gap:7px;padding:11px;border:1px solid #303936;background:rgba(9,13,13,.7);';
  const title = document.createElement('div');
  title.textContent = 'RECENT MATCHES';
  title.style.cssText = 'color:#9de5c4;font-size:10px;letter-spacing:.12em;';
  const history = readMatchHistory();
  if (history.length === 0) {
    const empty = document.createElement('div');
    empty.textContent = 'Your completed matches will appear here.';
    empty.style.cssText = 'color:#7f8a85;font-size:10px;';
    root.append(title, empty);
    return root;
  }
  const rows = document.createElement('div');
  rows.style.cssText = 'display:grid;gap:4px;';
  for (const match of history) {
    const row = document.createElement('div');
    row.style.cssText = 'display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;padding:6px 7px;background:#101514;color:#aebbc4;font-size:10px;';
    const result = document.createElement('div');
    result.textContent = match.outcome.toUpperCase();
    result.style.color = match.outcome === 'victory' ? '#7df27d' : '#ff8a72';
    const details = document.createElement('div');
    details.textContent = `${MAP_PRESETS[match.mapId].shortLabel} · ${match.multiplayer ? 'ONLINE' : 'SKIRMISH'}`;
    details.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    const duration = document.createElement('div');
    duration.textContent = formatDuration(match.duration);
    row.append(result, details, duration);
    rows.appendChild(row);
  }
  root.append(title, rows);
  return root;
}

interface StoredMatchSave {
  savedAt: number;
  settings: SkirmishSettings;
  state: SerializedMatchState;
}

interface StoredMultiplayerRematch {
  server: string;
  roomCode: string;
  playerId: string;
}

interface MatchHistoryEntry {
  playedAt: number;
  outcome: 'victory' | 'defeat';
  mapId: MapId;
  seed: number;
  duration: number;
  multiplayer: boolean;
}

let pendingMultiplayer: { client: MultiplayerClient; session: MultiplayerSession } | undefined;

function randomSeed(): number {
  return Math.floor(100000 + Math.random() * 900000000);
}

function strategicRandomSeed(mapId: MapId, mapSize: MapSize, oreAmount: number, terrainRelief: number, terrainLayout: TerrainLayout = 'classic'): number {
  return chooseStrategicSeed(
    { mapId, mapSize, oreAmount, terrainRelief, terrainLayout },
    Array.from({ length: 7 }, () => randomSeed()),
  );
}

function defaultArmySides(): ArmySides {
  return [1, 2, 3, 4, 5, 6, 7];
}

function sanitizeArmyCount(value: unknown): ArmyCount | undefined {
  const count = Math.floor(Number(value));
  if (count >= 2 && count <= 7) return count as ArmyCount;
  return undefined;
}

function sanitizeArmySides(value: unknown): ArmySides | undefined {
  const raw = Array.isArray(value) ? value : [];
  if (raw.length === 0) return undefined;
  return [0, 1, 2, 3, 4, 5, 6].map((index) => {
    const side = Math.floor(Number(raw[index]));
    return Number.isFinite(side) ? Math.max(1, Math.min(7, side)) : index + 1;
  }) as ArmySides;
}

function defaultSpawnSlots(): ArmySpawnSlots {
  return [1, 2, 3, 4, 5, 6, 7];
}

function sanitizeSpawnSlots(value: unknown): ArmySpawnSlots | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const used = new Set<number>();
  return [0, 1, 2, 3, 4, 5, 6].map((index) => {
    const requested = Math.max(1, Math.min(7, Math.floor(Number(value[index]) || index + 1)));
    const slot = used.has(requested) ? [1, 2, 3, 4, 5, 6, 7].find((candidate) => !used.has(candidate)) ?? index + 1 : requested;
    used.add(slot);
    return slot;
  }) as ArmySpawnSlots;
}

function activeTeams(settings: Pick<SkirmishSettings, 'armyCount'>): number[] {
  return Array.from({ length: settings.armyCount }, (_, index) => index + 1);
}

function loadStoredSettings(): Partial<SkirmishSettings> {
  try {
    const raw = window.localStorage.getItem(SKIRMISH_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<SkirmishSettings>;
    return {
      campaign: parsed.campaign === 'first-light' ? 'first-light' : undefined,
      mapId: sanitizeMapId(parsed.mapId),
      mapSize: sanitizeMapSize(parsed.mapSize),
      seed: Number.isFinite(parsed.seed) ? Math.floor(Number(parsed.seed)) : undefined,
      oreAmount: sanitizeOreAmount(parsed.oreAmount),
      terrainRelief: sanitizeTerrainRelief(parsed.terrainRelief),
      terrainLayout: sanitizeTerrainLayout(parsed.terrainLayout),
      timeOfDay: sanitizeTimeOfDay(parsed.timeOfDay),
      weather: sanitizeWeather(parsed.weather),
      ai: DIFFICULTIES.includes(parsed.ai as Difficulty) ? parsed.ai : undefined,
      aiStyle: PERSONALITIES.includes(parsed.aiStyle as Personality) ? parsed.aiStyle : undefined,
      debug: parsed.debug === true,
      combatMode: COMBAT_MODES.includes(parsed.combatMode as CombatMode) ? parsed.combatMode : undefined,
      // The retired global faction choice cannot express independent armies,
      // so old local settings fall back to the new Aegis-vs-Vesper defaults.
      armyDoctrines: sanitizeArmyDoctrines(parsed.armyDoctrines),
      armyCount: sanitizeArmyCount(parsed.armyCount),
      armySides: sanitizeArmySides(parsed.armySides),
      spawnSlots: sanitizeSpawnSlots(parsed.spawnSlots),
      spawnPoints: sanitizeSpawnPoints(parsed.spawnPoints),
    };
  } catch {
    return {};
  }
}

function saveSkirmishSettings(settings: SkirmishSettings): void {
  window.localStorage.setItem(SKIRMISH_STORAGE_KEY, JSON.stringify(settings));
}

function settingsFromUrl(params: URLSearchParams): Partial<SkirmishSettings> {
  const seed = Number(params.get('seed'));
  const mapId = sanitizeMapId(params.get('map'));
  const mapSize = sanitizeMapSize(params.get('size'));
  const oreAmount = sanitizeOreAmount(params.get('ore'));
  const terrainRelief = sanitizeTerrainRelief(params.get('relief'));
  const terrainLayout = params.has('layout') ? sanitizeTerrainLayout(params.get('layout')) : undefined;
  const timeOfDay = sanitizeTimeOfDay(params.get('tod'));
  const weather = sanitizeWeather(params.get('weather'));
  const ai = params.get('ai');
  const aiStyle = params.get('ai-style');
  const combat = params.get('combat');
  const legacyArmyDoctrine = sanitizeArmyDoctrine(params.get('army'));
  const armyDoctrines = sanitizeArmyDoctrines(params.get('doctrines')?.split(','), legacyArmyDoctrine);
  const armyCount = sanitizeArmyCount(params.get('armies'));
  const sides = params.get('sides');
  const spawns = params.get('spawns');
  return {
    mapId,
    mapSize,
    seed: Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : undefined,
    oreAmount,
    terrainRelief,
    terrainLayout,
    timeOfDay,
    weather,
    ai: DIFFICULTIES.includes(ai as Difficulty) ? (ai as Difficulty) : undefined,
    aiStyle: PERSONALITIES.includes(aiStyle as Personality) ? (aiStyle as Personality) : undefined,
    debug: params.get('debug') === 'armies' ? true : undefined,
    combatMode: COMBAT_MODES.includes(combat as CombatMode) ? (combat as CombatMode) : undefined,
    armyDoctrines,
    armyCount,
    armySides: sides ? sanitizeArmySides(sides.split(',')) : undefined,
    spawnSlots: spawns ? sanitizeSpawnSlots(spawns.split(',')) : undefined,
    spawnPoints: parseSpawnPointsParam(params.get('spawnpts')),
  };
}

/** Spawn points travel in the share link as percentage pairs: `x,z,x,z,...`. */
function parseSpawnPointsParam(value: string | null): ArmySpawnPoints | undefined {
  if (!value) return undefined;
  const parts = value.split(',').map(Number);
  if (parts.length < 8 || parts.some((part) => !Number.isFinite(part))) return undefined;
  return sanitizeSpawnPoints([0, 1, 2, 3, 4, 5, 6].map((index) => ({
    x: parts[index * 2] / 100,
    z: parts[index * 2 + 1] / 100,
  })));
}

function serializeSpawnPoints(points: ArmySpawnPoints, armyCount: number): string {
  return points
    .slice(0, armyCount)
    .flatMap((point) => [Math.round(point.x * 100), Math.round(point.z * 100)])
    .join(',');
}

function initialSettings(params: URLSearchParams): SkirmishSettings {
  const stored = loadStoredSettings();
  const fromUrl = settingsFromUrl(params);
  const armyCount = fromUrl.armyCount ?? stored.armyCount ?? 2;
  const armySides = fromUrl.armySides ?? stored.armySides ?? defaultArmySides();
  const mapId = fromUrl.mapId ?? stored.mapId ?? DEFAULT_MAP_ID;
  const spawnSlots = fromUrl.spawnSlots ?? stored.spawnSlots ?? defaultSpawnSlots();
  return {
    campaign: params.get('campaign') === 'first-light' ? 'first-light' : stored.campaign,
    mapId,
    mapSize: fromUrl.mapSize ?? stored.mapSize ?? DEFAULT_MAP_SIZE,
    seed: fromUrl.seed ?? stored.seed ?? randomSeed(),
    oreAmount: fromUrl.oreAmount ?? stored.oreAmount ?? DEFAULT_ORE_AMOUNT,
    terrainLayout: fromUrl.terrainLayout ?? stored.terrainLayout ?? 'classic',
    terrainRelief: fromUrl.terrainRelief ?? stored.terrainRelief ?? defaultTerrainRelief(mapId),
    timeOfDay: fromUrl.timeOfDay ?? stored.timeOfDay ?? 'day',
    weather: fromUrl.weather ?? stored.weather ?? 'clear',
    ai: fromUrl.ai ?? stored.ai ?? 'normal',
    aiStyle: fromUrl.aiStyle ?? stored.aiStyle ?? 'balanced',
    debug: fromUrl.debug ?? stored.debug ?? false,
    combatMode: fromUrl.combatMode ?? stored.combatMode ?? 'assisted',
    armyDoctrines: Array.from({ length: 7 }, (_, i) => (fromUrl.armyDoctrines ?? stored.armyDoctrines ?? defaultArmyDoctrines())[i] ?? (i % 2 === 0 ? 'iron-legion' : 'missile-command')),
    armyCount,
    armySides: ensureOpposingSides(armyCount, armySides),
    spawnSlots,
    // Falling back to the slot layout keeps the corner starts for anyone who
    // has never dragged a marker.
    spawnPoints: fromUrl.spawnPoints ?? stored.spawnPoints ?? spawnPointsFromSlots(spawnSlots),
  };
}

function firstLightSettings(settings: SkirmishSettings): SkirmishSettings {
  const spawnSlots: ArmySpawnSlots = [4,1,2,3];
  return { ...settings, campaign:'first-light', mapId:'highlands', mapSize:'medium', seed:41, terrainRelief:50, terrainLayout:'classic', oreAmount:150,
    timeOfDay:'day', weather:'clear', ai:'normal', aiStyle:'balanced', debug:false, combatMode:'assisted',
    armyCount:3, armyDoctrines:['iron-legion','missile-command','missile-command','iron-legion'], armySides:[1,2,2,4],spawnSlots,spawnPoints:spawnPointsFromSlots(spawnSlots) };
}

function reloadWithSettings(settings: SkirmishSettings, autostart: boolean): void {
  if(import.meta.env.DEV && !autostart && new URLSearchParams(location.search).get('start')==='town'){
    history.replaceState(null,'',location.pathname+'?setup-preview=1');
  }
  saveSkirmishSettings(settings);
  clearActiveMultiplayerMatch(window.sessionStorage);
  if (autostart) window.sessionStorage.setItem(AUTOSTART_STORAGE_KEY, '1');
  else window.sessionStorage.removeItem(AUTOSTART_STORAGE_KEY);
  activeMatchExitGuard?.allowNextUnload();
  window.location.reload();
}

function restartMultiplayerMatch(client: MultiplayerClient, session: MultiplayerSession): void {
  const state: StoredMultiplayerRematch = { server: client.baseUrl, roomCode: session.room.code, playerId: session.player.id };
  window.sessionStorage.setItem(MULTIPLAYER_REMATCH_STORAGE_KEY, JSON.stringify(state));
  activeMatchExitGuard?.allowNextUnload();
  window.location.reload();
}

function consumeMultiplayerRematch(): StoredMultiplayerRematch | undefined {
  const raw = window.sessionStorage.getItem(MULTIPLAYER_REMATCH_STORAGE_KEY);
  window.sessionStorage.removeItem(MULTIPLAYER_REMATCH_STORAGE_KEY);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredMultiplayerRematch>;
    if (typeof parsed.server !== 'string' || typeof parsed.roomCode !== 'string' || typeof parsed.playerId !== 'string') return undefined;
    return { server: normalizedBaseUrl(parsed.server), roomCode: normalizeRoomCode(parsed.roomCode), playerId: parsed.playerId };
  } catch {
    return undefined;
  }
}

function readMatchHistory(): MatchHistoryEntry[] {
  try {
    const rows = JSON.parse(window.localStorage.getItem(MATCH_HISTORY_STORAGE_KEY) ?? '[]');
    return Array.isArray(rows) ? rows.filter(isMatchHistoryEntry).slice(0, 6) : [];
  } catch {
    return [];
  }
}

function recordMatchHistory(entry: MatchHistoryEntry): void {
  const history = [entry, ...readMatchHistory()].slice(0, 6);
  window.localStorage.setItem(MATCH_HISTORY_STORAGE_KEY, JSON.stringify(history));
}

function isMatchHistoryEntry(value: unknown): value is MatchHistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<MatchHistoryEntry>;
  return (entry.outcome === 'victory' || entry.outcome === 'defeat') && !!sanitizeMapId(entry.mapId) && Number.isFinite(entry.playedAt) && Number.isFinite(entry.duration);
}

function readStoredMatchSave(): StoredMatchSave | undefined {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as StoredMatchSave;
    if (!parsed?.state || !parsed.settings) return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

function requestLoadStoredMatch(): boolean {
  const save = readStoredMatchSave();
  if (!save) return false;
  if(import.meta.env.DEV && new URLSearchParams(location.search).get('start')==='town'){
    history.replaceState(null,'',location.pathname);
  }
  saveSkirmishSettings(save.settings);
  window.sessionStorage.setItem(AUTOSTART_STORAGE_KEY, '1');
  window.sessionStorage.setItem(LOAD_SAVE_STORAGE_KEY, '1');
  activeMatchExitGuard?.allowNextUnload();
  window.location.reload();
  return true;
}

function consumeLoadStoredMatch(): StoredMatchSave | undefined {
  if (window.sessionStorage.getItem(LOAD_SAVE_STORAGE_KEY) !== '1') return undefined;
  window.sessionStorage.removeItem(LOAD_SAVE_STORAGE_KEY);
  return readStoredMatchSave();
}

function showLoadingOverlay(): HTMLDivElement {
  const el = document.createElement('div');
  el.style.cssText =
    'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
    'gap:10px;background:#0a0d10;color:#cfd8e3;font:14px ui-monospace,Menlo,monospace;z-index:100;letter-spacing:.2em;';
  el.innerHTML = '<div style="font-size:22px">CODE RED</div><div>generating terrain…</div>';
  document.body.appendChild(el);
  return el;
}

function showSetupScreen(defaults: SkirmishSettings, options: { intent?: LandingIntent } = {}): Promise<SkirmishSettings | undefined> {
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.id = 'iron-setup';
    root.className = 'war-setup';
    const shell = document.createElement('div');
    shell.className = 'war-setup__shell';

    const header = document.createElement('header');
    header.className = 'war-setup__header';
    const multiplayerIntent = options.intent === 'multiplayer';
    const headerCopy = document.createElement('div');
    headerCopy.innerHTML =
      `<div class="war-setup__eyebrow"><span>${multiplayerIntent ? 'MULTIPLAYER' : 'COMMAND CENTRE'}</span><span class="war-setup__signal">SYSTEM ONLINE</span></div>` +
      `<h1 class="war-setup__title">${multiplayerIntent ? 'ONLINE BATTLE' : 'BATTLE SETUP'}</h1>` +
      `<p class="war-setup__intro">${multiplayerIntent
        ? 'Open a room and send the code to a friend, or switch to JOIN if you already have one.'
        : 'Host a battle, prepare a skirmish against the AI, or join another commander\'s room.'}</p>`;
    const betaBadge = document.createElement('div');
    betaBadge.className = 'war-setup__badge';
    betaBadge.innerHTML = '<strong>PUBLIC BETA</strong><span>BUILD 0.1</span>';
    const headerAside = document.createElement('div');
    headerAside.className = 'war-setup__header-aside';
    const commanderIdentity = currentCommander();
    if (commanderIdentity) headerAside.append(createCommanderChip(commanderIdentity, { size: 44 }));
    headerAside.append(createGraphicsControl(), betaBadge);
    header.append(headerCopy, headerAside);

    const params = new URLSearchParams(location.search);
    let mode: 'host' | 'join' = params.has('room') ? 'join' : 'host';
    const tabs = document.createElement('div');
    tabs.className = 'war-tabs';
    tabs.setAttribute('role', 'tablist');
    const hostTab = createSetupTab('HOST', 'Start a skirmish or open an online room');
    const joinTab = createSetupTab('JOIN', 'Enter an existing room');
    tabs.append(hostTab, joinTab);

    const mobileSteps = document.createElement('nav');
    mobileSteps.className = 'war-mobile-steps';
    mobileSteps.setAttribute('aria-label', 'Battle setup sections');

    const layout = document.createElement('div');
    layout.className = 'war-setup__body';
    const config = document.createElement('main');
    config.className = 'war-config';
    const context = document.createElement('aside');
    context.className = 'war-context';
    const configModeNote = document.createElement('div');
    configModeNote.className = 'war-config__mode-note';
    configModeNote.hidden = true;
    config.appendChild(configModeNote);

    let refresh = (): void => {};
    let syncMultiplayerSettings = (): void => {};
    let applyingRoomSettings = false;
    let multiplayerSpawnSlots = defaults.spawnSlots;
    let currentSpawnPoints = defaults.spawnPoints;
    let spawnDragLocked = false;
    let reliefCustomized = false;
    let previousMapId = defaults.mapId;
    const mapChoice = createMapSelector(defaults.mapId, (mapId) => {
      if (mapId !== previousMapId && !reliefCustomized) terrainReliefInput.value = String(defaultTerrainRelief(mapId));
      previousMapId = mapId;
      refresh();
    }, !multiplayerIntent);
    const mapSizeChoice = createSegmentedControl(
      'Map size', MAP_SIZE_IDS, defaults.mapSize, MAP_SIZE_DESCRIPTIONS,
      (size) => MAP_SIZE_PRESETS[size].label, () => refresh(),
    );
    const timeOfDayDescriptions = Object.fromEntries(TIME_OF_DAY_IDS.map((id) => [id, TIME_OF_DAY_LABELS[id]])) as Record<TimeOfDay, string>;
    const weatherDescriptions = Object.fromEntries(WEATHER_IDS.map((id) => [id, WEATHER_LABELS[id]])) as Record<Weather, string>;
    const timeOfDayChoice = createSegmentedControl(
      'Time of day', TIME_OF_DAY_IDS, defaults.timeOfDay ?? 'day', timeOfDayDescriptions, (id) => TIME_OF_DAY_LABELS[id], () => refresh(),
    );
    const weatherChoice = createSegmentedControl(
      'Weather', WEATHER_IDS, defaults.weather ?? 'clear', weatherDescriptions, (id) => WEATHER_LABELS[id], () => refresh(),
    );
    const difficulty = createSegmentedControl('Difficulty', DIFFICULTIES, defaults.ai, DIFFICULTY_DESCRIPTIONS, value => value.replace('-', ' ').toUpperCase(), () => refresh());
    const commander = createSegmentedControl('Enemy commander', PERSONALITIES, defaults.aiStyle, PERSONALITY_DESCRIPTIONS, undefined, () => refresh());
    const combatMode = createSegmentedControl('Combat mode', COMBAT_MODES, defaults.combatMode, COMBAT_MODE_DESCRIPTIONS, undefined, () => refresh());
    const armies = createArmySetupControl(defaults.armyCount, defaults.armySides, defaults.armyDoctrines, () => refresh());

    const mapPreview = document.createElement('div');
    mapPreview.className = 'war-map-preview';
    const battlefieldControls = document.createElement('div');
    battlefieldControls.className = 'war-battlefield__controls';
    const mapSettings = document.createElement('div');
    mapSettings.className = 'war-settings-grid';
    mapSettings.append(mapChoice.root, mapSizeChoice.root, timeOfDayChoice.root, weatherChoice.root);

    const seedRow = document.createElement('div');
    seedRow.className = 'war-seed-row';
    const seedWrap = document.createElement('label');
    seedWrap.className = 'war-input';
    const seedLabel = document.createElement('span');
    seedLabel.className = 'war-input__label';
    seedLabel.textContent = 'MAP SEED';
    const seedInput = document.createElement('input');
    seedInput.type = 'number';
    seedInput.min = '1';
    seedInput.step = '1';
    seedInput.value = String(defaults.seed);
    seedInput.oninput = () => refresh();
    seedWrap.append(seedLabel, seedInput);
    const randomize = document.createElement('button');
    randomize.type = 'button';
    randomize.className = 'war-button war-button--quiet';
    randomize.textContent = 'RANDOMIZE';
    randomize.onclick = async () => {
      randomize.disabled = true;
      randomize.textContent = 'SCOUTING…';
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const mapId = mapChoice.value();
      const seed = strategicRandomSeed(
        mapId,
        mapSizeChoice.value(),
        sanitizeOreAmount(oreAmountInput.value) ?? DEFAULT_ORE_AMOUNT,
        sanitizeTerrainRelief(terrainReliefInput.value) ?? defaultTerrainRelief(mapId),
        sanitizeTerrainLayout(layoutInput.value),
      );
      seedInput.value = String(seed);
      refresh();
      randomize.textContent = 'RANDOMIZE';
      randomize.disabled = false;
      randomize.blur();
    };
    seedRow.append(seedWrap, randomize);
    const oreControl = document.createElement('label');
    oreControl.className = 'war-ore-control';
    const oreHeader = document.createElement('span');
    oreHeader.className = 'war-ore-control__header';
    const oreLabel = document.createElement('span');
    oreLabel.textContent = 'ORE AMOUNT';
    const oreOutput = document.createElement('strong');
    oreHeader.append(oreLabel, oreOutput);
    const oreAmountInput = document.createElement('input');
    oreAmountInput.type = 'range';
    oreAmountInput.min = String(ORE_AMOUNT_MIN);
    oreAmountInput.max = String(ORE_AMOUNT_MAX);
    oreAmountInput.step = String(ORE_AMOUNT_STEP);
    oreAmountInput.value = String(sanitizeOreAmount(defaults.oreAmount) ?? DEFAULT_ORE_AMOUNT);
    oreAmountInput.setAttribute('aria-label', 'Ore amount');
    oreAmountInput.oninput = () => refresh();
    oreControl.append(oreHeader, oreAmountInput);
    const reliefControl = document.createElement('label');
    reliefControl.className = 'war-ore-control war-relief-control';
    const reliefHeader = document.createElement('span');
    reliefHeader.className = 'war-ore-control__header';
    const reliefLabel = document.createElement('span');
    reliefLabel.textContent = 'TERRAIN RELIEF';
    const reliefOutput = document.createElement('strong');
    reliefHeader.append(reliefLabel, reliefOutput);
    const terrainReliefInput = document.createElement('input');
    terrainReliefInput.type = 'range';
    terrainReliefInput.min = String(TERRAIN_RELIEF_MIN);
    terrainReliefInput.max = String(TERRAIN_RELIEF_MAX);
    terrainReliefInput.step = String(TERRAIN_RELIEF_STEP);
    terrainReliefInput.value = String(sanitizeTerrainRelief(defaults.terrainRelief) ?? defaultTerrainRelief(defaults.mapId));
    terrainReliefInput.setAttribute('aria-label', 'Terrain relief');
    terrainReliefInput.oninput = () => {
      reliefCustomized = true;
      refresh();
    };
    reliefControl.append(reliefHeader, terrainReliefInput);
    // Second config row: seed, ore and relief spread horizontally above the map.
    const terrainRow = document.createElement('div');
    terrainRow.className = 'war-terrain-row';
    terrainRow.append(seedRow, oreControl, reliefControl);
    const layoutControl = document.createElement('label');
    layoutControl.className = 'war-layout-control';
    layoutControl.textContent = 'TERRAIN LAYOUT';
    const layoutInput = createTerrainLayoutSelect();
    layoutInput.value = defaults.terrainLayout ?? 'classic';
    layoutInput.onchange = () => refresh();
    const oreHint = document.createElement('small');
    oreHint.textContent = 'Above 200%, deposits contain more resources.';
    layoutControl.append(layoutInput, oreHint);
    battlefieldControls.append(mapSettings, terrainRow, layoutControl);
    const battlefield = document.createElement('div');
    battlefield.className = 'war-battlefield';
    battlefield.append(battlefieldControls, mapPreview);
    const battlefieldSection = createSetupSection('01', 'BATTLEFIELD', '', battlefield);
    battlefieldSection.classList.add('war-section--battlefield');
    config.append(battlefieldSection);

    const rules = document.createElement('div');
    rules.className = 'war-rules-grid';
    rules.append(difficulty.root, commander.root, combatMode.root);
    const rulesSection = createSetupSection('02', 'BATTLE RULES', '', rules);
    rulesSection.classList.add('war-section--rules');

    const forcesSection = createSetupSection(
      '03',
      'FORCES & ALLIANCES',
      '',
      armies.root,
    );
    forcesSection.classList.add('war-section--forces');

    let multiplayerClient: MultiplayerClient | undefined;
    let multiplayerSession: MultiplayerSession | undefined;
    let multiplayerStarted = false;
    const currentSettings = (): SkirmishSettings => ({
      mapId: mapChoice.value(),
      mapSize: mapSizeChoice.value(),
      seed: Math.max(1, Math.floor(Number(seedInput.value) || randomSeed())),
      oreAmount: sanitizeOreAmount(oreAmountInput.value) ?? DEFAULT_ORE_AMOUNT,
      terrainLayout: sanitizeTerrainLayout(layoutInput.value),
      terrainRelief: sanitizeTerrainRelief(terrainReliefInput.value) ?? defaultTerrainRelief(mapChoice.value()),
      timeOfDay: timeOfDayChoice.value(),
      weather: weatherChoice.value(),
      ai: difficulty.value(),
      aiStyle: commander.value(),
      debug: defaults.debug,
      combatMode: combatMode.value(),
      armyDoctrines: armies.armyDoctrines(),
      armyCount: armies.armyCount(),
      armySides: armies.armySides(),
      spawnSlots: multiplayerSpawnSlots,
      spawnPoints: currentSpawnPoints,
    });
    const applyRoomSettings = (room: MultiplayerRoom, playerIndex: number): void => {
      applyingRoomSettings = true;
      difficulty.setValue(room.ai);
      commander.setValue(room.aiStyle);
      combatMode.setValue(room.combatMode ?? 'assisted');
      mapChoice.setValue(sanitizeMapId(room.mapId) ?? DEFAULT_MAP_ID);
      mapSizeChoice.setValue(sanitizeMapSize(room.mapSize) ?? DEFAULT_MAP_SIZE);
      seedInput.value = String(room.seed);
      oreAmountInput.value = String(sanitizeOreAmount(room.oreAmount) ?? DEFAULT_ORE_AMOUNT);
      layoutInput.value = sanitizeTerrainLayout(room.terrainLayout);
      terrainReliefInput.value = String(sanitizeTerrainRelief(room.terrainRelief) ?? defaultTerrainRelief(sanitizeMapId(room.mapId) ?? DEFAULT_MAP_ID));
      timeOfDayChoice.setValue(sanitizeTimeOfDay(room.timeOfDay) ?? 'day');
      weatherChoice.setValue(sanitizeWeather(room.weather) ?? 'clear');
      armies.setState(
        sanitizeArmyCount(room.armyCount) ?? 2,
        sanitizeArmySides(room.armySides) ?? defaultArmySides(),
        sanitizeArmyDoctrines(room.armyDoctrines, room.armyDoctrine) ?? defaultArmyDoctrines(),
      );
      multiplayerSpawnSlots = sanitizeSpawnSlots(room.spawnSlots) ?? defaultSpawnSlots();
      currentSpawnPoints = sanitizeSpawnPoints(room.spawnPoints) ?? spawnPointsFromSlots(multiplayerSpawnSlots);
      const roomPlayer = room.players.find((player) => player.index === playerIndex);
      armies.setPlayerIndex(roomPlayer?.armyId ?? playerIndex);
      const guestLocked = room.hostPlayerId ? roomPlayer?.id !== room.hostPlayerId : playerIndex !== 1;
      difficulty.setDisabled(guestLocked);
      commander.setDisabled(guestLocked);
      combatMode.setDisabled(guestLocked);
      mapChoice.setDisabled(guestLocked);
      mapSizeChoice.setDisabled(guestLocked);
      timeOfDayChoice.setDisabled(guestLocked);
      weatherChoice.setDisabled(guestLocked);
      armies.setDisabled(guestLocked);
      seedInput.disabled = guestLocked;
      randomize.disabled = guestLocked;
      oreAmountInput.disabled = guestLocked;
      terrainReliefInput.disabled = guestLocked;
      layoutInput.disabled = guestLocked;
      config.classList.toggle('is-locked', guestLocked);
      spawnDragLocked = guestLocked;
      refresh();
      applyingRoomSettings = false;
    };
    const beginWithSettings = (settings: SkirmishSettings, matchMode: 'skirmish' | 'multiplayer'): void => {
      if (multiplayerStarted) return;
      multiplayerStarted = true;
      saveSkirmishSettings(settings);
      if (matchMode === 'multiplayer' && multiplayerClient && multiplayerSession) {
        pendingMultiplayer = { client: multiplayerClient, session: multiplayerSession };
        rememberActiveMultiplayerMatch(window.sessionStorage, {
          server: multiplayerClient.baseUrl,
          roomCode: multiplayerSession.room.code,
          playerId: multiplayerSession.player.id,
          room: multiplayerSession.room,
        });
      } else {
        pendingMultiplayer = undefined;
        multiplayerClient?.disconnect();
      }
      document.querySelectorAll('.war-lobby').forEach((lobby) => lobby.remove());
      root.remove();
      resolve(settings);
    };

    if(!multiplayerIntent){
      const back=document.createElement('button');back.type='button';back.className='story-back war-setup__back';back.textContent='← Single Player modes';
      back.onclick=()=>{
        if(multiplayerStarted)return;
        saveSkirmishSettings(currentSettings());
        multiplayerClient?.disconnect();pendingMultiplayer=undefined;
        document.querySelectorAll('.war-lobby').forEach(lobby=>lobby.remove());
        root.remove();resolve(undefined);
      };
      headerCopy.prepend(back);
    }

    const controls = document.createElement('div');
    controls.className = 'war-controls';
    for (const [key, text] of [['SELECT', 'Click or drag'], ['ORDERS', 'Right-click'], ['BUILD', 'Sidebar'], ['GROUND MODE', 'Select + V'], ['FLY', 'W/S · A/D · Q/E']]) {
      const item = document.createElement('div');
      const keyEl = document.createElement('span');
      const valueEl = document.createElement('strong');
      keyEl.textContent = key;
      valueEl.textContent = text;
      item.append(keyEl, valueEl);
      controls.appendChild(item);
    }
    const summaryGrid = document.createElement('div');
    summaryGrid.className = 'war-summary-grid';
    const summaryValues = new Map<string, HTMLElement>();
    for (const label of ['BATTLEFIELD', 'ENEMY', 'FORCES', 'COMBAT']) {
      const item = document.createElement('div');
      const key = document.createElement('span');
      const value = document.createElement('strong');
      key.textContent = label;
      item.append(key, value);
      summaryValues.set(label, value);
      summaryGrid.appendChild(item);
    }
    const history = document.createElement('div');
    history.className = 'war-history';
    history.appendChild(createMatchHistoryPanel());
    const controlsHeading = document.createElement('div');
    controlsHeading.className = 'war-aside__subheading';
    controlsHeading.textContent = 'FIELD CONTROLS';
    const brief = document.createElement('div');
    brief.className = 'war-brief';
    brief.append(summaryGrid, history, controlsHeading, controls);
    const briefSection = createSetupSection('04', 'OPERATION BRIEF', '', brief);
    briefSection.classList.add('war-section--brief');
    config.append(briefSection);

    for (const [label, section] of [
      ['MAP', battlefieldSection],
      ['RULES', rulesSection],
      ['FORCES', forcesSection],
      ['REVIEW', briefSection],
    ] as const) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.onclick = () => {
        for (const candidate of Array.from(mobileSteps.children)) candidate.classList.toggle('is-active', candidate === button);
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        button.blur();
      };
      if (label === 'MAP') button.classList.add('is-active');
      mobileSteps.appendChild(button);
    }

    let multiplayer: ReturnType<typeof createMultiplayerSetupPanel>;
    multiplayer = createMultiplayerSetupPanel(
      currentSettings,
      (settings) => beginWithSettings(settings, 'skirmish'),
      (settings) => beginWithSettings(settings, 'multiplayer'),
      (client, session) => {
        multiplayerClient = client;
        multiplayerSession = session;
        if (session) mode = session.player.index === 1 ? 'host' : 'join';
        renderMode();
      },
      () => multiplayerSession,
      applyRoomSettings,
      () => {
        difficulty.setDisabled(false);
        commander.setDisabled(false);
        combatMode.setDisabled(false);
        mapChoice.setDisabled(false);
        mapSizeChoice.setDisabled(false);
        timeOfDayChoice.setDisabled(false);
        weatherChoice.setDisabled(false);
        armies.setDisabled(false);
        armies.setPlayerIndex(1);
        seedInput.disabled = false;
        randomize.disabled = false;
        oreAmountInput.disabled = false;
        terrainReliefInput.disabled = false;
        layoutInput.disabled = false;
        config.classList.remove('is-locked');
      },
    );
    syncMultiplayerSettings = () => multiplayer.syncHostSettings();
    // Only battle rules + forces live in the command column; seed/ore/relief
    // sit above the map in the main column.
    multiplayer.setConfigControls([rulesSection, forcesSection]);
    context.appendChild(multiplayer.root);

    refresh = (): void => {
      const seed = Math.max(1, Math.floor(Number(seedInput.value) || defaults.seed));
      const map = MAP_PRESETS[mapChoice.value()];
      const fixedCityTerrain = map.id === 'bellavista';
      layoutInput.style.display = fixedCityTerrain ? 'none' : '';
      terrainReliefInput.parentElement!.style.display = fixedCityTerrain ? 'none' : '';
      layoutControl.firstChild!.textContent = fixedCityTerrain ? 'CITY STREET GRID' : 'TERRAIN LAYOUT';
      const oreAmount = sanitizeOreAmount(oreAmountInput.value) ?? DEFAULT_ORE_AMOUNT;
      const terrainRelief = sanitizeTerrainRelief(terrainReliefInput.value) ?? defaultTerrainRelief(map.id);
      const fields = oreFieldCount(map.id, mapSizeChoice.value(), oreAmount);
      oreOutput.textContent = `${oreAmount}%`;
      oreAmountInput.setAttribute('aria-valuetext', `${oreAmountLabel(oreAmount)}, ${fields} ore fields, ${oreAmount} percent`);
      reliefOutput.textContent = `${terrainRelief}%`;
      terrainReliefInput.setAttribute('aria-valuetext', `${terrainReliefLabel(terrainRelief)}, ${terrainRelief} percent terrain relief`);
      renderLobbyMapPreview(
        mapPreview,
        map,
        seed,
        mapSizeChoice.value(),
        oreAmount,
        terrainRelief,
        setupMapDeployments(armies.armyCount(), armies.armySides(), armies.armyDoctrines(), currentSpawnPoints),
        spawnDragLocked
          ? undefined
          : (army, point) => {
              const next = [...currentSpawnPoints] as ArmySpawnPoints;
              next[army - 1] = point;
              currentSpawnPoints = next;
              refresh();
            },
        sanitizeTerrainLayout(layoutInput.value),
      );
      summaryValues.get('BATTLEFIELD')!.textContent = `${map.shortLabel} · ${MAP_SIZE_PRESETS[mapSizeChoice.value()].label} · ${fixedCityTerrain ? 'CITY STREET GRID' : `${terrainLayoutLabel(layoutInput.value)} · ${terrainReliefLabel(terrainRelief)} RELIEF`}`;
      summaryValues.get('ENEMY')!.textContent = `${difficulty.value().toUpperCase()} · ${commander.value().toUpperCase()}`;
      summaryValues.get('FORCES')!.textContent = `${armies.armyCount()} ARMIES`;
      summaryValues.get('COMBAT')!.textContent = combatMode.value().toUpperCase();
      multiplayer.setMobileSummary(`${map.shortLabel} · ${MAP_SIZE_PRESETS[mapSizeChoice.value()].label} · ${armies.armyCount()} armies`);
      if (!applyingRoomSettings) syncMultiplayerSettings();
    };
    function renderMode(): void {
      const sessionRole = multiplayerSession ? multiplayerSession.player.index === 1 ? 'host' : 'join' : undefined;
      if (sessionRole) mode = sessionRole;
      const hosting = mode === 'host';
      const joinEntry = mode === 'join' && !multiplayerSession;
      hostTab.classList.toggle('is-active', hosting);
      joinTab.classList.toggle('is-active', !hosting);
      hostTab.setAttribute('aria-selected', String(hosting));
      joinTab.setAttribute('aria-selected', String(!hosting));
      hostTab.disabled = false;
      joinTab.disabled = false;
      config.hidden = joinEntry;
      layout.classList.toggle('is-join-entry', joinEntry);
      multiplayer.setMode(mode);
      configModeNote.textContent = multiplayerSession
        ? hosting
          ? 'HOST SETTINGS · CHANGES SYNC TO EVERY JOINED COMMANDER'
          : 'HOST CONFIGURATION · VIEW ONLY'
        : 'HOST SETTINGS · LOCAL SKIRMISH READY';
    }
    function setMode(next: 'host' | 'join'): void {
      mode = next;
      multiplayer.setMode(next);
      renderMode();
    }
    hostTab.onclick = () => {
      setMode('host');
      hostTab.blur();
    };
    joinTab.onclick = () => {
      setMode('join');
      joinTab.blur();
    };

    layout.append(config, context);
    shell.append(header, tabs, mobileSteps, layout);
    root.appendChild(shell);
    document.body.appendChild(root);
    installStandaloneButtonSounds(root);
    refresh();
    renderMode();
    if (options.intent === 'multiplayer') {
      shell.classList.add('is-multiplayer-intent');
      multiplayer.focusOnlineRoom();
    }
  });
}

function createSetupTab(title: string, subtitle: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'war-tab';
  button.setAttribute('role', 'tab');
  const heading = document.createElement('span');
  const copy = document.createElement('small');
  heading.textContent = title;
  copy.textContent = subtitle;
  button.append(heading, copy);
  return button;
}

function createSetupSection(index: string, title: string, description: string, content: HTMLElement): HTMLElement {
  const section = document.createElement('section');
  section.className = 'war-section';
  const heading = document.createElement('div');
  heading.className = 'war-section__heading';
  const number = document.createElement('span');
  number.className = 'war-section__index';
  number.textContent = index;
  const copy = document.createElement('div');
  const titleEl = document.createElement('h2');
  const descriptionEl = document.createElement('p');
  titleEl.textContent = title;
  descriptionEl.textContent = description;
  copy.append(titleEl, descriptionEl);
  heading.append(number, copy);
  const body = document.createElement('div');
  body.className = 'war-section__body';
  body.appendChild(content);
  section.append(heading, body);
  return section;
}

function createSegmentedControl<T extends string>(
  label: string,
  values: readonly T[],
  initial: T,
  descriptions: Record<T, string>,
  format: (value: T) => string = (value) => value.toUpperCase(),
  onChange: (value: T) => void = () => {},
): { root: HTMLDivElement; value: () => T; setValue: (value: T) => void; setDisabled: (disabled: boolean) => void } {
  let current = initial;
  let disabled = false;
  const root = document.createElement('div');
  root.className = 'war-field';
  const title = document.createElement('div');
  title.className = 'war-field__label';
  const titleText = document.createElement('span');
  titleText.textContent = label.toUpperCase();
  const info = document.createElement('span');
  info.className = 'war-field__info';
  info.textContent = 'i';
  info.setAttribute('role', 'tooltip');
  const infoText = document.createElement('span');
  infoText.className = 'war-field__info-text';
  info.appendChild(infoText);
  title.append(titleText, info);
  const buttons = document.createElement('div');
  buttons.className = 'war-choice-group';
  buttons.style.setProperty('--option-count', String(values.length));
  const render = (): void => {
    for (const button of Array.from(buttons.children) as HTMLButtonElement[]) {
      const active = button.dataset.value === current;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
      button.disabled = disabled;
    }
    infoText.textContent = descriptions[current];
  };
  for (const value of values) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'war-choice';
    button.dataset.value = value;
    button.textContent = format(value);
    button.onclick = () => {
      current = value;
      render();
      onChange(current);
      button.blur();
    };
    buttons.appendChild(button);
  }
  root.append(title, buttons);
  render();
  return {
    root,
    value: () => current,
    setValue: (value) => {
      if (!values.includes(value)) return;
      current = value;
      render();
      onChange(current);
    },
    setDisabled: (value) => {
      disabled = value;
      render();
    },
  };
}

function createArmySetupControl(
  initialCount: ArmyCount,
  initialSides: ArmySides,
  initialDoctrines: ArmyDoctrineAssignments,
  onChange: () => void = () => {},
): {
  root: HTMLDivElement;
  armyCount: () => ArmyCount;
  armySides: () => ArmySides;
  armyDoctrines: () => ArmyDoctrineAssignments;
  setState: (count: ArmyCount, sides: ArmySides, doctrines: ArmyDoctrineAssignments) => void;
  setPlayerIndex: (playerIndex: number) => void;
  setDisabled: (disabled: boolean) => void;
} {
  let count: ArmyCount = initialCount;
  let playerIndex = 1;
  let disabled = false;
  const sides: ArmySides = ensureOpposingSides(7, Array.from({ length: 7 }, (_, i) => initialSides[i] ?? i + 1));
  const doctrines: ArmyDoctrineAssignments = Array.from({ length: 7 }, (_, i) => initialDoctrines[i] ?? (i % 2 === 0 ? 'iron-legion' : 'missile-command'));
  const root = document.createElement('div');
  root.className = 'war-armies';
  const title = document.createElement('div');
  title.className = 'war-armies__header';
  title.innerHTML = '<span>ARMY COUNT</span><small>SAME SIDE = ALLIES</small>';
  const countButtons = document.createElement('div');
  countButtons.className = 'war-choice-group war-armies__count';
  countButtons.style.setProperty('--option-count', '6');
  const sideRows = document.createElement('div');
  sideRows.className = 'war-armies__rows';
  const tableHead = document.createElement('div');
  tableHead.className = 'war-armies__table-head';
  tableHead.innerHTML = '<span>ARMY</span><span>SIDE</span><span>TYPE</span>';
  const matchup = document.createElement('div');
  matchup.className = 'war-armies__matchup';
  matchup.setAttribute('aria-live', 'polite');

  const normalizeSides = (): void => {
    const normalized = ensureOpposingSides(count, sides);
    for (let index = 0; index < sides.length; index++) sides[index] = normalized[index];
  };

  const render = (): void => {
    const setupNations = nationsForDoctrines(doctrines);
    for (const button of Array.from(countButtons.children) as HTMLButtonElement[]) {
      const active = Number(button.dataset.count) === count;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
      button.disabled = disabled;
    }
    for (const row of Array.from(sideRows.children) as HTMLElement[]) {
      const army = Number(row.dataset.army);
      row.style.display = army <= count ? 'grid' : 'none';
      const label = row.querySelector('.war-army-row__label');
      if (label) label.innerHTML = `<strong>${NATIONS[setupNations[army - 1]].tag}</strong><small>${army === playerIndex ? 'YOU' : 'PLAYER / AI'}</small>`;
      const sideSelect = row.querySelector<HTMLSelectElement>('[data-role="side"]');
      const doctrineSelect = row.querySelector<HTMLSelectElement>('[data-role="doctrine"]');
      if (sideSelect) {
        sideSelect.value = String(sides[army - 1]);
        sideSelect.disabled = disabled;
      }
      if (doctrineSelect) {
        doctrineSelect.value = doctrines[army - 1];
        doctrineSelect.disabled = disabled;
        doctrineSelect.dataset.doctrine = doctrines[army - 1];
        const info = ARMY_DOCTRINES[doctrines[army - 1]];
        doctrineSelect.title = `${info.specialty}. ${info.description} Strength: ${info.strength}. Tradeoff: ${info.limitation}.`;
      }
    }
    matchup.textContent = formatArmyMatchup(count, sides, (army) => NATIONS[setupNations[army - 1]].tag);
  };

  for (const value of [2, 3, 4, 5, 6, 7] as ArmyCount[]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'war-choice';
    button.dataset.count = String(value);
    button.textContent = `${value} ARMIES`;
    button.onclick = () => {
      count = value;
      if (value === 4 && sides.join(',') === '1,2,3,4') {
        sides[0] = 1;
        sides[1] = 1;
        sides[2] = 2;
        sides[3] = 2;
        // Code Red: the default 2v2 pairs Israel with the United States
        // against Iran and Hezbollah instead of allying Israel with Iran.
        if (doctrines.join(',') === defaultArmyDoctrines().join(',')) doctrines[1] = 'iron-legion';
      }
      normalizeSides();
      render();
      onChange();
      button.blur();
    };
    countButtons.appendChild(button);
  }

  for (let army = 1; army <= 7; army++) {
    const row = document.createElement('div');
    row.dataset.army = String(army);
    row.className = 'war-army-row';
    const label = document.createElement('div');
    label.className = 'war-army-row__label';
    row.appendChild(label);
    const sideSelect = document.createElement('select');
    sideSelect.className = 'war-army-row__select war-army-row__select--side';
    sideSelect.dataset.role = 'side';
    sideSelect.setAttribute('aria-label', `Army ${army} side`);
    for (let side = 1; side <= 7; side++) {
      const option = document.createElement('option');
      option.value = String(side);
      option.textContent = String(side);
      sideSelect.appendChild(option);
    }
    sideSelect.onchange = () => {
      const previous = sides[army - 1];
      sides[army - 1] = Math.max(1, Math.min(7, Number(sideSelect.value) || army));
      if (new Set(sides.slice(0, count)).size < 2) sides[army - 1] = previous;
      render();
      onChange();
    };
    const doctrineSelect = document.createElement('select');
    doctrineSelect.className = 'war-army-row__select war-army-row__select--doctrine';
    doctrineSelect.dataset.role = 'doctrine';
    doctrineSelect.setAttribute('aria-label', `Army ${army} type`);
    for (const doctrine of ARMY_DOCTRINE_IDS) {
      const option = document.createElement('option');
      option.value = doctrine;
      option.textContent = doctrine === 'expeditionary-force' ? 'USA · HEAVY STRIKE' : doctrine === 'drone-network' ? 'UKRAINE · DRONES' : doctrine === 'iron-legion' ? 'ISRAEL · AIR FORCE' : 'IRAN · MISSILES';
      doctrineSelect.appendChild(option);
    }
    doctrineSelect.onchange = () => {
      doctrines[army - 1] = sanitizeArmyDoctrine(doctrineSelect.value) ?? doctrines[army - 1];
      render();
      onChange();
    };
    row.append(sideSelect, doctrineSelect);
    sideRows.appendChild(row);
  }

  root.append(title, countButtons, tableHead, sideRows, matchup);
  render();
  return {
    root,
    armyCount: () => count,
    armySides: () => ensureOpposingSides(count, sides),
    armyDoctrines: () => [...doctrines] as ArmyDoctrineAssignments,
    setState: (nextCount, nextSides, nextDoctrines) => {
      count = nextCount;
      for (let index = 0; index < sides.length; index++) sides[index] = nextSides[index] ?? index + 1;
      for (let index = 0; index < doctrines.length; index++) doctrines[index] = nextDoctrines[index] ?? (index % 2 === 0 ? 'iron-legion' : 'missile-command');
      normalizeSides();
      render();
      onChange();
    },
    setPlayerIndex: (nextPlayerIndex) => {
      playerIndex = Math.max(1, Math.min(4, Math.floor(nextPlayerIndex) || 1));
      render();
    },
    setDisabled: (value) => {
      disabled = value;
      render();
    },
  };
}

function createMultiplayerSetupPanel(
  settings: () => SkirmishSettings,
  startSkirmish: (settings: SkirmishSettings) => void,
  startMultiplayerMatch: (settings: SkirmishSettings) => void,
  rememberSession: (client: MultiplayerClient | undefined, session: MultiplayerSession | undefined) => void,
  currentSession: () => MultiplayerSession | undefined,
  applyRoomSettings: (room: MultiplayerRoom, playerIndex: number) => void,
  releaseRoomSettings: () => void,
): {
  root: HTMLDivElement;
  setMode: (mode: 'host' | 'join') => void;
  setMobileSummary: (summary: string) => void;
  focusOnlineRoom: () => void;
  setConfigControls: (controls: HTMLElement[]) => void;
  syncHostSettings: () => void;
} {
  const root = document.createElement('div');
  root.className = 'war-operation';

  // Scrollable config region (sliders etc.) above the pinned action bar.
  const configSlot = document.createElement('div');
  configSlot.className = 'war-operation__config';

  const hostEntry = document.createElement('div');
  hostEntry.className = 'war-operation__entry';

  const hostCard = document.createElement('section');
  hostCard.className = 'war-mode-card war-mode-card--primary war-action-bar';
  // The action bar carries no copy by default so it stays compact; the
  // multiplayer intent fills this in when it needs to explain the room flow.
  const hostCopy = document.createElement('div');
  hostCopy.className = 'war-mode-card__copy';
  hostCopy.hidden = true;

  const joinEntry = document.createElement('div');
  joinEntry.className = 'war-operation__entry war-operation__entry--join';
  joinEntry.innerHTML =
    '<div class="war-aside__kicker">JOIN COMMAND</div>' +
    '<h2>JOIN A BATTLE</h2>' +
    '<p>Enter the room code from the host. Their battlefield configuration will appear here automatically.</p>';

  const serverLabel = setupTextInput('Server', storedMultiplayerServer());
  const codeLabel = setupTextInput('Room', normalizeRoomCode(new URLSearchParams(location.search).get('room') ?? ''));
  codeLabel.input.placeholder = 'ABCD';
  codeLabel.input.maxLength = 8;

  const host = document.createElement('button');
  host.type = 'button';
  host.textContent = 'OPEN ONLINE ROOM';
  host.className = 'war-button war-button--secondary';
  const skirmish = document.createElement('button');
  skirmish.type = 'button';
  skirmish.textContent = 'START SKIRMISH';
  skirmish.className = 'war-button war-button--primary';
  const hostActions = document.createElement('div');
  hostActions.className = 'war-mode-card__actions';
  const mobileDeploySummary = document.createElement('div');
  mobileDeploySummary.className = 'war-mobile-deploy-summary';
  mobileDeploySummary.innerHTML = '<span>READY TO DEPLOY</span><strong></strong>';
  hostActions.append(mobileDeploySummary, skirmish, host);
  hostCard.append(hostCopy, hostActions);
  // Scrollable config sits inside the host entry, above the pinned action bar.
  hostEntry.append(configSlot, hostCard);

  const joinCard = document.createElement('section');
  joinCard.className = 'war-mode-card war-mode-card--primary';
  const join = document.createElement('button');
  join.type = 'button';
  join.textContent = 'JOIN ROOM';
  join.className = 'war-button war-button--primary';
  const joinActions = document.createElement('div');
  joinActions.className = 'war-multiplayer__join';
  joinActions.append(codeLabel.root, join);
  joinCard.appendChild(joinActions);
  joinEntry.appendChild(joinCard);

  const status = document.createElement('div');
  status.className = 'war-multiplayer__status';
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('role', 'status');
  status.textContent = 'Local skirmish ready · no multiplayer connection is active.';

  const setStatus = (message: string, bad = false): void => {
    status.textContent = message;
    status.classList.toggle('is-error', bad);
    status.hidden = false;
  };
  let activeMode: 'host' | 'join' = new URLSearchParams(location.search).has('room') ? 'join' : 'host';
  let activeClient: MultiplayerClient | undefined;
  let activeSession: MultiplayerSession | undefined;
  let openingHostRoom = false;
  let settingsSyncTimer: number | undefined;
  let lobbyView: ReturnType<typeof createRoomLobbyView> | undefined;
  const loading = document.createElement('div');
  loading.className = 'war-room-loading';
  loading.hidden = true;
  loading.setAttribute('role', 'status');
  loading.setAttribute('aria-live', 'polite');
  loading.innerHTML = '<div class="war-room-loading__card"><span class="war-room-loading__spinner" aria-hidden="true"></span><h2>Opening your room</h2><p></p><small>The first connection can take up to a minute. Please keep this window open.</small></div>';
  const showLoading = (message: string, joining = false): void => {
    loading.querySelector('h2')!.textContent = joining ? 'Joining your room' : 'Opening your room';
    loading.querySelector('p')!.textContent = message;
    loading.hidden = false;
    host.setAttribute('aria-busy', 'true');
    join.setAttribute('aria-busy', 'true');
  };
  const hideLoading = (): void => {
    loading.hidden = true;
    host.removeAttribute('aria-busy');
    join.removeAttribute('aria-busy');
  };

  const render = (): void => {
    const connected = Boolean(activeSession);
    hostEntry.hidden = connected || activeMode !== 'host';
    joinEntry.hidden = connected || activeMode !== 'join';
    if (lobbyView) lobbyView.root.hidden = !connected;
    if (connected) status.hidden = true;
  };

  const leaveActiveSession = (): void => {
    const wasHost = activeSession?.player.index === 1;
    const client = activeClient;
    activeClient = undefined;
    activeSession = undefined;
    client?.disconnect();
    lobbyView?.root.remove();
    lobbyView = undefined;
    skirmish.disabled = false;
    host.disabled = false;
    host.textContent = 'OPEN ONLINE ROOM';
    if (wasHost) codeLabel.input.value = '';
    rememberSession(undefined, undefined);
    releaseRoomSettings();
    const url = new URL(location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      history.replaceState(history.state, '', url);
    }
    render();
    setStatus(wasHost
      ? 'Returned to Battle Setup · open a new room when your battlefield is ready.'
      : 'You left the room · choose a battle mode or join another room.');
  };

  const connectSession = (client: MultiplayerClient, session: MultiplayerSession): void => {
    activeClient = client;
    activeSession = session;
    activeMode = session.player.index === 1 ? 'host' : 'join';
    rememberPlayerId(client.baseUrl, session.room.code, session.player.id);
    if (session.player.index === 1) rememberPlayerId(client.baseUrl, 'HOST', session.player.id);
    rememberSession(client, session);
    applyRoomSettings(session.room, session.player.index);
    lobbyView?.root.remove();
    lobbyView = createRoomLobbyView(client, session, settings, startSkirmish, leaveActiveSession);
    document.body.appendChild(lobbyView.root);
    lobbyView.update(session.room, session.player.index);
    codeLabel.input.value = session.room.code;
    renderRoomStatus(session.room, session.player.index, setStatus);
    render();
    client.connect(
      session.room.code,
      session.player.id,
      (event) => {
        if (event.type === 'room-state' || event.type === 'match-start') {
          session.room = event.room;
          const latest = event.room.players.find((player) => player.id === session.player.id);
          if (latest) session.player = latest;
          activeSession = session;
          applyRoomSettings(event.room, session.player.index);
          lobbyView?.update(event.room, session.player.index);
        }
        handleMultiplayerEvent(event, session.player.index, setStatus, startMultiplayerMatch);
      },
      () => {
        if (activeClient === client && activeSession === session) {
          setStatus('Connection interrupted. Check the multiplayer server is still running.', true);
        }
      },
    );
  };

  const openHostRoom = async (): Promise<void> => {
    if (openingHostRoom || activeSession || activeMode !== 'host') return;
    if (settings().mapId==='bellavista'){
      setStatus('Bellavista is available in solo skirmishes. Choose another map for an online room.',true);
      return;
    }
    if (settings().armyCount > 4) {
      setStatus('Five to seven armies are available in skirmish. Choose up to four for an online room.', true);
      return;
    }
    openingHostRoom = true;
    skirmish.disabled = true;
    host.disabled = true;
    host.textContent = 'OPENING ROOM...';
    showLoading('Connecting to the battle server…');
    setStatus('Waking the battle server · first connection can take up to a minute...', false);
    let client: MultiplayerClient | undefined;
    try {
      const server = normalizedBaseUrl(serverLabel.input.value);
      window.localStorage.setItem(MULTIPLAYER_SERVER_STORAGE_KEY, server);
      await waitForMultiplayerServer(server);
      if (activeMode !== 'host' || activeSession) return;
      setStatus('Battle server online · opening your room...', false);
      showLoading('Server connected. Preparing your battlefield…');
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      client = new MultiplayerClient(server);
      const session = await client.host({ ...settings(), name: betaPlayerName() ?? 'Host', playerId: rememberedPlayerId(server, 'HOST') });
      if (activeMode !== 'host' || activeSession) {
        client.disconnect();
        return;
      }
      connectSession(client, session);
    } catch (err) {
      if (activeMode === 'host') setStatus(`Could not open room: ${friendlyMultiplayerError(err)}`, true);
    } finally {
      hideLoading();
      openingHostRoom = false;
      if (!activeSession && activeMode === 'host') {
        skirmish.disabled = false;
        host.disabled = false;
        host.textContent = 'OPEN ONLINE ROOM';
      }
      host.blur();
    }
  };
  host.onclick = () => void openHostRoom();
  skirmish.onclick = () => {
    skirmish.disabled = true;
    startSkirmish(settings());
  };

  const joinRoom = async (): Promise<void> => {
    if (join.disabled || activeSession) return;
    try {
      join.disabled = true;
      const code = normalizeRoomCode(codeLabel.input.value);
      if (!code) throw new Error('enter-room-code');
      showLoading('Connecting to the battle server…', true);
      const server = normalizedBaseUrl(serverLabel.input.value);
      window.localStorage.setItem(MULTIPLAYER_SERVER_STORAGE_KEY, server);
      setStatus('Waking the battle server · first connection can take up to a minute...', false);
      await waitForMultiplayerServer(server);
      if (activeMode !== 'join' || activeSession) return;
      setStatus('Battle server online · joining room...', false);
      showLoading('Server connected. Loading the room…', true);
      const existing = currentSession();
      const client = new MultiplayerClient(server);
      const session = await client.join(code, betaPlayerName() ?? 'Guest', existing?.player.id ?? rememberedPlayerId(server, code));
      connectSession(client, session);
    } catch (err) {
      setStatus(`Could not join room: ${friendlyMultiplayerError(err)}`, true);
    } finally {
      hideLoading();
      join.disabled = false;
      join.blur();
    }
  };
  join.onclick = () => void joinRoom();
  codeLabel.input.onkeydown = (event) => {
    if (event.key === 'Enter') void joinRoom();
  };

  const advanced = document.createElement('details');
  advanced.className = 'war-multiplayer__advanced';
  const advancedSummary = document.createElement('summary');
  advancedSummary.textContent = 'ADVANCED CONNECTION';
  advanced.append(advancedSummary, serverLabel.root);
  root.append(hostEntry, joinEntry, status, advanced, loading);
  if (normalizeRoomCode(new URLSearchParams(location.search).get('room') ?? '') && !currentSession()) {
    setStatus('Joining invitation...');
    void joinRoom();
  }
  render();
  return {
    root,
    setMobileSummary: (summary) => {
      const value = mobileDeploySummary.querySelector('strong');
      if (value) value.textContent = summary;
    },
    focusOnlineRoom: () => {
      // The player asked for multiplayer, so lead with the room actions instead of
      // the local skirmish button they would otherwise reach for first.
      hostEntry.classList.add('is-multiplayer-intent');
      hostCopy.hidden = false;
      hostCopy.innerHTML =
        '<span class="war-multiplayer__step">MULTIPLAYER</span><h3>OPEN A ROOM</h3>' +
        '<p>You get a room code to share. Your friend joins from the JOIN tab or your invite link. Prefer to warm up alone? Start a local skirmish instead.</p>';
      host.textContent = 'OPEN ONLINE ROOM';
      host.classList.remove('war-button--secondary');
      host.classList.add('war-button--primary');
      skirmish.textContent = 'PLAY LOCAL SKIRMISH INSTEAD';
      skirmish.classList.remove('war-button--primary');
      skirmish.classList.add('war-button--secondary');
      hostActions.classList.add('is-multiplayer-first');
      const target = activeMode === 'join' ? join : host;
      target.classList.add('is-intent-highlight');
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (activeMode === 'host') setStatus('Multiplayer ready · open a room to get a code you can share.', false);
    },
    setConfigControls: (controls) => {
      configSlot.append(...controls);
    },
    setMode: (nextMode) => {
      if (activeSession) {
        const currentMode = activeSession.player.index === 1 ? 'host' : 'join';
        if (currentMode === nextMode) return;
        leaveActiveSession();
      }
      activeMode = nextMode;
      render();
      if (nextMode === 'host') setStatus('Local skirmish ready · no multiplayer connection is active.', false);
      else setStatus('Enter the room code shared by the host.', false);
    },
    syncHostSettings: () => {
      if (!activeClient || !activeSession || activeSession.player.index !== 1 || activeSession.room.status !== 'waiting') return;
      if (settingsSyncTimer !== undefined) window.clearTimeout(settingsSyncTimer);
      settingsSyncTimer = window.setTimeout(() => {
        if (!activeClient || !activeSession || activeSession.player.index !== 1 || activeSession.room.status !== 'waiting') return;
        activeClient.updateSettings(activeSession.room.code, activeSession.player.id, settings());
      }, 90);
    },
  };
}

function createRoomLobbyView(
  client: MultiplayerClient,
  session: MultiplayerSession,
  settings: () => SkirmishSettings,
  startSkirmish: (settings: SkirmishSettings) => void,
  returnToSetup: () => void,
): { root: HTMLDivElement; update: (room: MultiplayerRoom, playerIndex: number) => void } {
  const root = document.createElement('div');
  root.className = 'war-lobby';
  const panel = document.createElement('div');
  panel.className = 'war-lobby__panel';

  const heading = document.createElement('div');
  heading.className = 'war-lobby__header';
  const title = document.createElement('div');
  title.className = 'war-lobby__title';
  const headerTools = document.createElement('div');
  headerTools.className = 'war-lobby__header-tools';
  const back = document.createElement('button');
  back.type = 'button';
  back.textContent = '← BATTLE SETUP';
  back.className = 'war-button war-button--quiet war-lobby__back';
  back.setAttribute('aria-label', 'Leave this room and return to Battle Setup');
  back.onclick = returnToSetup;
  const shareCopy = document.createElement('div');
  shareCopy.className = 'war-lobby__room-code';
  shareCopy.innerHTML = '<span>ROOM</span><strong></strong>';
  const canNativeShare = Reflect.has(navigator, 'share') && typeof navigator.share === 'function';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = canNativeShare ? 'SHARE LINK' : 'COPY LINK';
  copy.className = 'war-button war-button--secondary war-lobby__copy';
  headerTools.append(back, shareCopy);
  heading.append(title, headerTools);

  let latestRoom = session.room;
  let selectedArmy = session.player.armyId ?? session.player.index;
  const isCurrentHost = (): boolean => (latestRoom.hostPlayerId ?? latestRoom.players.find((player) => player.index === 1)?.id) === session.player.id;

  const briefing = document.createElement('section');
  briefing.className = 'war-lobby__briefing';
  briefing.innerHTML =
    '<div><span>CODE RED · ONLINE BATTLE</span><strong>BUILD. HARVEST. COMMAND. FIGHT.</strong></div>' +
    '<p>Establish power and production, harvest ore, command your army from above, or enter any unit with <b>V</b>. Destroy every hostile Command HQ to win.</p>';

  const battlefield = document.createElement('section');
  battlefield.className = 'war-lobby__battlefield';
  const battlefieldHeader = document.createElement('div');
  battlefieldHeader.className = 'war-lobby__battlefield-header';
  battlefieldHeader.innerHTML = '<div><span>DEPLOYMENT MAP</span><strong></strong></div><p></p>';
  const battlefieldSettings = document.createElement('div');
  battlefieldSettings.className = 'war-lobby__battlefield-settings';
  const createRoomSetting = (label: string): { root: HTMLDivElement; choices: HTMLDivElement } => {
    const field = document.createElement('div');
    field.className = 'war-lobby__room-setting';
    const title = document.createElement('span');
    title.textContent = label;
    const choices = document.createElement('div');
    choices.className = 'war-lobby__setting-choices';
    field.append(title, choices);
    return { root: field, choices };
  };
  const mapSetting = createRoomSetting('MAP TYPE');
  const sizeSetting = createRoomSetting('MAP SIZE');
  const aiSetting = createRoomSetting('AI STRENGTH');
  const seedSetting = createRoomSetting('MAP SEED');
  seedSetting.root.classList.add('war-lobby__room-setting--seed');
  seedSetting.choices.classList.add('war-lobby__seed-controls');
  const oreSetting = createRoomSetting('ORE AMOUNT');
  oreSetting.root.classList.add('war-lobby__room-setting--ore');
  oreSetting.choices.classList.add('war-lobby__ore-controls');
  const reliefSetting = createRoomSetting('TERRAIN RELIEF');
  reliefSetting.root.classList.add('war-lobby__room-setting--relief');
  reliefSetting.choices.classList.add('war-lobby__ore-controls');
  const combatSetting = createRoomSetting('COMBAT MODE');
  combatSetting.root.classList.add('war-lobby__room-setting--combat');
  const sizeButtons = new Map<MapSize, HTMLButtonElement>();
  const aiButtons = new Map<Difficulty, HTMLButtonElement>();
  const combatButtons = new Map<CombatMode, HTMLButtonElement>();
  const roomMapChoice = createMapSelector(sanitizeMapId(latestRoom.mapId) ?? DEFAULT_MAP_ID, mapId => {
    client.updateSettings(latestRoom.code, session.player.id, {
      ...settings(), mapId, terrainRelief: defaultTerrainRelief(mapId),
    });
  },false);
  mapSetting.root.replaceChildren(roomMapChoice.root);
  for (const mapSize of MAP_SIZE_IDS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = MAP_SIZE_PRESETS[mapSize].label;
    button.onclick = () => client.updateSettings(latestRoom.code, session.player.id, { ...settings(), mapSize });
    sizeButtons.set(mapSize, button);
    sizeSetting.choices.appendChild(button);
  }
  for (const difficulty of DIFFICULTIES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = difficulty === 'normal' ? 'MEDIUM' : difficulty.replace('-', ' ').toUpperCase();
    button.onclick = () => client.updateSettings(latestRoom.code, session.player.id, { ...settings(), ai: difficulty });
    aiButtons.set(difficulty, button);
    aiSetting.choices.appendChild(button);
  }
  aiSetting.root.title = 'Applies to every army slot controlled by AI.';
  const seedInput = document.createElement('input');
  seedInput.type = 'number';
  seedInput.min = '1';
  seedInput.step = '1';
  seedInput.inputMode = 'numeric';
  seedInput.className = 'war-lobby__seed-input';
  seedInput.setAttribute('aria-label', 'Map seed');
  const commitSeed = (): void => {
    if (session.player.index !== 1 || latestRoom.status !== 'waiting') return;
    const seed = Math.max(1, Math.floor(Number(seedInput.value) || latestRoom.seed));
    seedInput.value = String(seed);
    client.updateSettings(latestRoom.code, session.player.id, { ...settings(), seed });
  };
  seedInput.onchange = commitSeed;
  seedInput.onkeydown = (event) => {
    if (event.key === 'Enter') {
      commitSeed();
      seedInput.blur();
    }
  };
  const randomizeSeed = document.createElement('button');
  randomizeSeed.type = 'button';
  randomizeSeed.textContent = 'RANDOMIZE';
  randomizeSeed.setAttribute('aria-label', 'Generate a new random map seed');
  randomizeSeed.onclick = async () => {
    if (session.player.index !== 1 || latestRoom.status !== 'waiting') return;
    randomizeSeed.disabled = true;
    randomizeSeed.textContent = 'SCOUTING…';
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const mapId = sanitizeMapId(latestRoom.mapId) ?? DEFAULT_MAP_ID;
    const mapSize = sanitizeMapSize(latestRoom.mapSize) ?? DEFAULT_MAP_SIZE;
    const seed = strategicRandomSeed(
      mapId,
      mapSize,
      sanitizeOreAmount(latestRoom.oreAmount) ?? DEFAULT_ORE_AMOUNT,
      sanitizeTerrainRelief(latestRoom.terrainRelief) ?? defaultTerrainRelief(mapId),
      sanitizeTerrainLayout(latestRoom.terrainLayout),
    );
    seedInput.value = String(seed);
    client.updateSettings(latestRoom.code, session.player.id, { ...settings(), seed });
    randomizeSeed.textContent = 'RANDOMIZE';
    randomizeSeed.disabled = false;
    randomizeSeed.blur();
  };
  seedSetting.choices.append(seedInput, randomizeSeed);
  const roomOreInput = document.createElement('input');
  roomOreInput.type = 'range';
  roomOreInput.min = String(ORE_AMOUNT_MIN);
  roomOreInput.max = String(ORE_AMOUNT_MAX);
  roomOreInput.step = String(ORE_AMOUNT_STEP);
  roomOreInput.setAttribute('aria-label', 'Ore amount');
  const roomOreOutput = document.createElement('output');
  const updateRoomOreReadout = (): void => {
    const amount = sanitizeOreAmount(roomOreInput.value) ?? DEFAULT_ORE_AMOUNT;
    const mapId = sanitizeMapId(latestRoom.mapId) ?? DEFAULT_MAP_ID;
    const mapSize = sanitizeMapSize(latestRoom.mapSize) ?? DEFAULT_MAP_SIZE;
    const fields = oreFieldCount(mapId, mapSize, amount);
    roomOreOutput.textContent = `${oreAmountLabel(amount)} · ${fields} FIELDS`;
    roomOreInput.setAttribute('aria-valuetext', `${oreAmountLabel(amount)}, ${fields} ore fields, ${amount} percent`);
  };
  roomOreInput.oninput = updateRoomOreReadout;
  roomOreInput.onchange = () => {
    if (session.player.index !== 1 || latestRoom.status !== 'waiting') return;
    const oreAmount = sanitizeOreAmount(roomOreInput.value) ?? DEFAULT_ORE_AMOUNT;
    client.updateSettings(latestRoom.code, session.player.id, { ...settings(), oreAmount });
  };
  oreSetting.choices.append(roomOreInput, roomOreOutput);
  const roomReliefInput = document.createElement('input');
  roomReliefInput.type = 'range';
  roomReliefInput.min = String(TERRAIN_RELIEF_MIN);
  roomReliefInput.max = String(TERRAIN_RELIEF_MAX);
  roomReliefInput.step = String(TERRAIN_RELIEF_STEP);
  roomReliefInput.setAttribute('aria-label', 'Terrain relief');
  const roomReliefOutput = document.createElement('output');
  const updateRoomReliefReadout = (): void => {
    const mapId = sanitizeMapId(latestRoom.mapId) ?? DEFAULT_MAP_ID;
    const relief = sanitizeTerrainRelief(roomReliefInput.value) ?? defaultTerrainRelief(mapId);
    roomReliefOutput.textContent = `${terrainReliefLabel(relief)} · ${relief}%`;
    roomReliefInput.setAttribute('aria-valuetext', `${terrainReliefLabel(relief)}, ${relief} percent terrain relief`);
  };
  roomReliefInput.oninput = updateRoomReliefReadout;
  roomReliefInput.onchange = () => {
    if (session.player.index !== 1 || latestRoom.status !== 'waiting') return;
    const mapId = sanitizeMapId(latestRoom.mapId) ?? DEFAULT_MAP_ID;
    const terrainRelief = sanitizeTerrainRelief(roomReliefInput.value) ?? defaultTerrainRelief(mapId);
    client.updateSettings(latestRoom.code, session.player.id, { ...settings(), terrainRelief });
  };
  reliefSetting.choices.append(roomReliefInput, roomReliefOutput);
  const roomLayoutInput = createTerrainLayoutSelect();
  roomLayoutInput.onchange = () => {
    if (session.player.index !== 1 || latestRoom.status !== 'waiting') return;
    client.updateSettings(latestRoom.code, session.player.id, { ...settings(), terrainLayout: sanitizeTerrainLayout(roomLayoutInput.value) });
  };
  const layoutSetting = createRoomSetting('TERRAIN LAYOUT');
  layoutSetting.choices.appendChild(roomLayoutInput);
  for (const combatMode of COMBAT_MODES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = combatMode.toUpperCase();
    button.title = COMBAT_MODE_DESCRIPTIONS[combatMode];
    button.onclick = () => client.updateSettings(latestRoom.code, session.player.id, { ...settings(), combatMode });
    combatButtons.set(combatMode, button);
    combatSetting.choices.appendChild(button);
  }
  battlefieldSettings.append(mapSetting.root, sizeSetting.root, aiSetting.root, seedSetting.root, oreSetting.root, reliefSetting.root, layoutSetting.root, combatSetting.root);
  const map = document.createElement('div');
  map.className = 'war-lobby__map';
  battlefield.append(battlefieldHeader, battlefieldSettings, map);

  const invite = document.createElement('section');
  invite.className = 'war-lobby__invite';
  const inviteHeading = document.createElement('div');
  inviteHeading.className = 'war-lobby__invite-heading';
  inviteHeading.innerHTML = '<strong>INVITE PLAYERS</strong><span>Send this link. Players join the room automatically — no signup needed.</span>';
  const inviteControls = document.createElement('div');
  inviteControls.className = 'war-lobby__invite-controls';
  const inviteLink = document.createElement('input');
  inviteLink.className = 'war-lobby__invite-link';
  inviteLink.type = 'text';
  inviteLink.readOnly = true;
  inviteLink.setAttribute('aria-label', 'Multiplayer invitation link');
  inviteLink.onclick = () => inviteLink.select();
  inviteControls.append(inviteLink, copy);
  invite.append(inviteHeading, inviteControls);

  const armyBar = document.createElement('div');
  armyBar.className = 'war-lobby__army-bar';
  const armyLabel = document.createElement('div');
  armyLabel.className = 'war-lobby__army-label';
  armyLabel.innerHTML = '<strong>PLAYERS IN BATTLE</strong><span>Empty player positions are controlled by the computer</span>';
  const armyChoices = document.createElement('div');
  armyChoices.className = 'war-lobby__army-choices';
  const armyButtons = new Map<ArmyCount, HTMLButtonElement>();
  for (const count of [2, 3, 4] as ArmyCount[]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'war-lobby__army-choice';
    button.textContent = String(count);
    button.setAttribute('aria-label', `${count} players in battle`);
    button.onclick = () => {
      if (!isCurrentHost() || latestRoom.status !== 'waiting') return;
      const controllerTeams = [...(latestRoom.controllerTeams ?? [1, 2, 3, 4])];
      client.updateSettings(latestRoom.code, session.player.id, {
        ...settings(),
        controllerCount: count,
        controllerTeams,
      });
      button.blur();
    };
    armyButtons.set(count, button);
    armyChoices.appendChild(button);
  }
  armyBar.append(armyLabel, armyChoices);

  const status = document.createElement('div');
  status.className = 'war-lobby__status';
  status.setAttribute('aria-live', 'polite');

  const players = document.createElement('div');
  players.className = 'war-lobby__players';
  const tableHead = document.createElement('div');
  tableHead.className = 'war-lobby__table-head';
  tableHead.innerHTML = '<span>PLAYER</span><span>TEAM</span><span>COLOUR</span>';
  const defaultColors = ['jade', 'crimson', 'azure', 'amber'] as const;
  const playerRows = Array.from({ length: 8 }, (_, offset) => {
    const index = offset + 1;
    const row = document.createElement('div');
    row.className = 'war-lobby__player';
    const slot = document.createElement('div');
    slot.className = 'war-lobby__slot';
    slot.textContent = `P${index}`;
    const avatar = document.createElement('div');
    avatar.className = 'war-lobby__avatar';
    const identity = document.createElement('div');
    identity.className = 'war-lobby__identity';
    const nameInput = document.createElement('input');
    nameInput.className = 'war-lobby__name-input';
    nameInput.maxLength = 28;
    nameInput.setAttribute('aria-label', `Player ${index} commander name`);
    const nameText = document.createElement('div');
    nameText.className = 'war-lobby__player-name';
    const connection = document.createElement('div');
    connection.className = 'war-lobby__connection';
    identity.append(nameInput, nameText, connection);
    const assignmentCell = document.createElement('div');
    assignmentCell.className = 'war-lobby__assignment-cell';
    const assignment = document.createElement('select');
    assignment.className = 'war-lobby__team-select';
    assignment.setAttribute('aria-label', `Player ${index} team`);
    for (let team = 1; team <= 4; team++) {
      const option = document.createElement('option');
      option.value = String(team);
      option.textContent = `TEAM ${team}`;
      assignment.appendChild(option);
    }
    assignment.onchange = () => {
      if (!isCurrentHost() || latestRoom.status !== 'waiting') return;
      const controllerTeams = [...(latestRoom.controllerTeams ?? [1, 2, 3, 4])];
      controllerTeams[index - 1] = Math.max(1, Math.min(4, Number(assignment.value) || index));
      let controllerCount = latestRoom.controllerCount ?? latestRoom.armyCount;
      if (new Set(controllerTeams.slice(0, controllerCount)).size < 2 && controllerCount < 4) {
        const alliedTeam = controllerTeams[0] ?? 1;
        controllerTeams[controllerCount] = alliedTeam === 1 ? 2 : 1;
        controllerCount += 1;
      }
      client.updateSettings(latestRoom.code, session.player.id, {
        ...settings(),
        controllerCount,
        controllerTeams,
      });
    };
    assignmentCell.append(assignment);
    const colorPicker = document.createElement('div');
    colorPicker.className = 'war-lobby__color-picker';
    const colorButtons = new Map<keyof typeof LOBBY_COLORS, HTMLButtonElement>();
    for (const [color, value] of Object.entries(LOBBY_COLORS) as [keyof typeof LOBBY_COLORS, string][]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'war-lobby__color';
      button.title = color;
      button.setAttribute('aria-label', `Player ${index} colour ${color}`);
      button.style.background = value;
      button.onclick = () => {
        const player = latestRoom.players.find((candidate) => candidate.index === index);
        if (player?.id === session.player.id && player.role === 'commander') {
          client.updatePlayerProfile(latestRoom.code, session.player.id, { color });
        }
      };
      colorButtons.set(color, button);
      colorPicker.appendChild(button);
    }
    const colorDisplay = document.createElement('div');
    colorDisplay.className = 'war-lobby__color-display';
    let nameSaveTimer: number | undefined;
    const saveName = (): void => {
      if (nameSaveTimer !== undefined) window.clearTimeout(nameSaveTimer);
      nameSaveTimer = undefined;
      client.updatePlayerProfile(latestRoom.code, session.player.id, { name: nameInput.value });
    };
    nameInput.oninput = () => {
      if (nameSaveTimer !== undefined) window.clearTimeout(nameSaveTimer);
      nameSaveTimer = window.setTimeout(saveName, 250);
    };
    nameInput.onchange = saveName;
    row.onclick = (event) => {
      if (session.player.index !== 1 || latestRoom.status !== 'waiting') return;
      if ((event.target as HTMLElement).closest('input,button,select')) return;
      const player = latestRoom.players.find((candidate) => candidate.index === index);
      selectedArmy = player?.armyId ?? selectedArmy;
      update(latestRoom, session.player.index);
    };
    row.append(slot, avatar, identity, assignmentCell, colorPicker, colorDisplay);
    return { row, slot, avatar, nameInput, nameText, connection, assignment, colorPicker, colorButtons, colorDisplay, defaultColor: defaultColors[offset % defaultColors.length] };
  });
  players.append(tableHead, ...playerRows.map((view) => view.row));

  const actions = document.createElement('div');
  actions.className = 'war-lobby__actions';
  copy.onclick = async () => {
    const inviteUrl = multiplayerInviteUrl(location.href, latestRoom.code);
    try {
      if (canNativeShare) {
        await navigator.share({
          title: 'Join my Code Red battle',
          text: `Join room ${latestRoom.code}. The battlefield is already configured.`,
          url: inviteUrl,
        });
        status.textContent = `Invitation ready · room ${latestRoom.code}`;
      } else {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(inviteUrl);
        } else {
          const fallback = document.createElement('textarea');
          fallback.value = inviteUrl;
          fallback.style.cssText = 'position:fixed;left:-9999px;top:0;';
          document.body.appendChild(fallback);
          fallback.select();
          const copied = document.execCommand('copy');
          fallback.remove();
          if (!copied) throw new Error('clipboard-unavailable');
        }
        status.textContent = `Invite link copied · room ${latestRoom.code}`;
      }
    } catch (error) {
      if ((error as DOMException)?.name !== 'AbortError') {
        status.textContent = 'Could not share the invitation. Copy the room code instead.';
      }
    }
    copy.blur();
  };
  const ready = document.createElement('button');
  ready.type = 'button';
  ready.className = 'war-button war-button--primary war-lobby__cta';
  ready.onclick = () => client.setReady(latestRoom.code, session.player.id, !session.player.ready);
  const launch = document.createElement('button');
  launch.type = 'button';
  launch.className = 'war-button war-button--primary war-lobby__cta';
  launch.onclick = () => {
    if (session.player.index !== 1) return;
    if (shouldLaunchLocalSkirmish(latestRoom, session.player.id)) {
      launch.disabled = true;
      launch.textContent = 'STARTING SKIRMISH...';
      status.textContent = 'No guest connected · closing the room and starting locally.';
      startSkirmish(settingsFromRoom(latestRoom));
      return;
    }
    client.startMatch(latestRoom.code, session.player.id);
    launch.disabled = true;
    launch.textContent = 'STARTING MATCH...';
  };
  actions.append(ready, launch);

  const roster = document.createElement('div');
  roster.className = 'war-lobby__roster';
  const rosterTitle = document.createElement('div');
  rosterTitle.className = 'war-lobby__section-title';
  rosterTitle.textContent = 'PLAYERS';
  roster.append(rosterTitle, players);
  const command = document.createElement('section');
  command.className = 'war-lobby__command';
  command.append(invite, armyBar, roster, actions, status);
  const roomGrid = document.createElement('div');
  roomGrid.className = 'war-lobby__grid';
  roomGrid.append(battlefield, command);
  panel.append(heading, briefing, roomGrid);
  root.appendChild(panel);

  let lastDeploymentSignature = '';
  const renderDeploymentMap = (room: MultiplayerRoom, isHost: boolean): void => {
    const mapId = sanitizeMapId(room.mapId) ?? DEFAULT_MAP_ID;
    const mapSize = sanitizeMapSize(room.mapSize) ?? DEFAULT_MAP_SIZE;
    const signature = JSON.stringify({
      mapId,
      mapSize,
      seed: room.seed,
      oreAmount: room.oreAmount,
      terrainRelief: room.terrainRelief,
      terrainLayout: sanitizeTerrainLayout(room.terrainLayout),
      armyCount: room.armyCount,
      controllerCount: room.controllerCount,
      controllerTeams: room.controllerTeams,
      armySides: room.armySides,
      armyDoctrines: room.armyDoctrines,
      spawnSlots: room.spawnSlots,
      spawnPoints: room.spawnPoints,
      selectedArmy,
      players: room.players.map((player) => [player.index, player.armyId, player.role, player.name, player.color, player.connected]),
    });
    if (signature === lastDeploymentSignature) return;
    lastDeploymentSignature = signature;
    const oreAmount = sanitizeOreAmount(room.oreAmount) ?? DEFAULT_ORE_AMOUNT;
    const terrainRelief = sanitizeTerrainRelief(room.terrainRelief) ?? defaultTerrainRelief(mapId);
    const slots = sanitizeSpawnSlots(room.spawnSlots) ?? defaultSpawnSlots();
    const points = sanitizeSpawnPoints(room.spawnPoints) ?? spawnPointsFromSlots(slots);
    const roomHost = room.players.find((candidate) => candidate.id === room.hostPlayerId)
      ?? room.players.find((candidate) => candidate.index === 1);
    const hostArmyId = roomHost?.armyId ?? 1;
    const controllerCount = room.controllerCount ?? room.armyCount;
    const controllerTeams = room.controllerTeams ?? [1, 2, 3, 4];
    const teamLabels = Array.from(new Set(controllerTeams.slice(0, controllerCount)));
    const canPlace = isHost && room.status === 'waiting';
    const armyPalettes = armyFactionPalettes(
      (room.armyDoctrines ?? defaultArmyDoctrines()).slice(0, room.armyCount),
      (room.armySides ?? [1, 2, 3, 4]).slice(0, room.armyCount),
    );
    const deployments: TacticalMapDeployment[] = Array.from({ length: room.armyCount }, (_, offset) => {
      const armyIndex = offset + 1;
      const lobbyTeam = teamLabels[offset];
      const controllerSlots = Array.from({ length: controllerCount }, (_, index) => index + 1)
        .filter((index) => controllerTeams[index - 1] === lobbyTeam);
      const controllerNames = controllerSlots.map((index) => (
        room.players.find((candidate) => candidate.index === index)?.name ?? `COMPUTER ${index}`
      ));
      return {
        army: armyIndex,
        side: room.armySides?.[offset] ?? armyIndex,
        color: armyPalettes[offset] ? colorCss(armyPalettes[offset].accent) : '#d7dde0',
        label: controllerNames.join(' + ') || `ARMY ${armyIndex}`,
        detail: `${controllerSlots.length > 1 ? 'SHARED · ' : ''}${armyIndex === hostArmyId ? 'YOUR FORCE' : 'ENEMY FORCE'}`,
        isLocal: armyIndex === hostArmyId,
        point: points[offset],
      };
    });
    renderLobbyMapPreview(
      map,
      MAP_PRESETS[mapId],
      room.seed,
      mapSize,
      oreAmount,
      terrainRelief,
      deployments,
      canPlace
        ? (army, point) => {
            const next = [...points] as ArmySpawnPoints;
            next[army - 1] = point;
            client.updateSettings(room.code, session.player.id, { ...settings(), spawnPoints: next });
          }
        : undefined,
      sanitizeTerrainLayout(room.terrainLayout),
    );
    const mapTitle = battlefieldHeader.querySelector('strong');
    const mapHelp = battlefieldHeader.querySelector('p');
    if (mapTitle) mapTitle.textContent = `${MAP_PRESETS[mapId].label} · ${MAP_SIZE_PRESETS[mapSize].label} · ${oreFieldCount(mapId, mapSize, oreAmount)} ORE FIELDS`;
    if (mapHelp) mapHelp.textContent = canPlace
      ? 'Drag a deployment marker to choose where each army starts.'
      : 'The host controls deployment positions. Your assigned army is highlighted.';
  };

  const update = (room: MultiplayerRoom, playerIndex: number): void => {
    latestRoom = room;
    session.room = room;
    selectedArmy = Math.max(1, Math.min(room.armyCount, selectedArmy));
    const isHost = isCurrentHost();
    title.textContent = isHost ? 'COMMAND WAR ROOM' : 'BATTLE BRIEFING';
    const roomCode = shareCopy.querySelector('strong');
    if (roomCode) roomCode.textContent = room.code;
    invite.hidden = !isHost || room.status !== 'waiting';
    inviteLink.value = multiplayerInviteUrl(location.href, room.code);
    for (const [count, button] of armyButtons) {
      const selected = (room.controllerCount ?? room.armyCount) === count;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', String(selected));
      button.disabled = !isHost || room.status !== 'waiting';
    }
    const roomMapId = sanitizeMapId(room.mapId) ?? DEFAULT_MAP_ID;
    const roomMapSize = sanitizeMapSize(room.mapSize) ?? DEFAULT_MAP_SIZE;
    roomMapChoice.setValue(roomMapId);
    roomMapChoice.setDisabled(!isHost || room.status !== 'waiting');
    for (const [mapSize, button] of sizeButtons) {
      button.classList.toggle('is-active', mapSize === roomMapSize);
      button.disabled = !isHost || room.status !== 'waiting';
    }
    for (const [difficulty, button] of aiButtons) {
      button.classList.toggle('is-active', difficulty === room.ai);
      button.disabled = !isHost || room.status !== 'waiting';
    }
    if (document.activeElement !== seedInput) seedInput.value = String(room.seed);
    seedInput.disabled = !isHost || room.status !== 'waiting';
    randomizeSeed.disabled = !isHost || room.status !== 'waiting';
    if (document.activeElement !== roomOreInput) roomOreInput.value = String(sanitizeOreAmount(room.oreAmount) ?? DEFAULT_ORE_AMOUNT);
    roomOreInput.disabled = !isHost || room.status !== 'waiting';
    updateRoomOreReadout();
    if (document.activeElement !== roomReliefInput) {
      roomReliefInput.value = String(sanitizeTerrainRelief(room.terrainRelief) ?? defaultTerrainRelief(roomMapId));
    }
    roomReliefInput.disabled = !isHost || room.status !== 'waiting';
    roomLayoutInput.disabled = !isHost || room.status !== 'waiting';
    roomLayoutInput.value = sanitizeTerrainLayout(room.terrainLayout);
    updateRoomReliefReadout();
    for (const [combatMode, button] of combatButtons) {
      const selected = combatMode === room.combatMode;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', String(selected));
      button.disabled = !isHost || room.status !== 'waiting';
    }
    const controllerCount = room.controllerCount ?? room.armyCount;
    const controllerTeams = room.controllerTeams ?? [1, 2, 3, 4];
    const activeTeamLabels = Array.from(new Set(controllerTeams.slice(0, controllerCount)));
    for (let offset = 0; offset < playerRows.length; offset++) {
      const index = offset + 1;
      const view = playerRows[offset];
      const player = room.players.find((candidate) => candidate.index === index);
      const isLocal = player?.id === session.player.id;
      const lobbyTeam = player?.lobbyTeam ?? controllerTeams[index - 1] ?? index;
      const armyId = player?.armyId ?? Math.max(1, activeTeamLabels.indexOf(lobbyTeam) + 1);
      const roomHost = room.players.find((candidate) => candidate.id === room.hostPlayerId) ?? room.players.find((candidate) => candidate.index === 1);
      const commander = room.players.find((candidate) => candidate.armyId === armyId && candidate.role === 'commander');
      const color = commander?.color ?? player?.color ?? view.defaultColor;
      const isAi = !player;
      view.row.hidden = index > controllerCount;
      view.row.classList.toggle('is-local', isLocal);
      view.row.classList.toggle('is-open', isAi || !player?.connected);
      view.row.classList.toggle('is-ai', isAi);
      view.row.classList.toggle('is-selected', isHost && selectedArmy === armyId);
      view.row.style.setProperty('--army-color', LOBBY_COLORS[color]);
      view.slot.style.color = LOBBY_COLORS[color];
      view.nameInput.hidden = !isLocal;
      view.nameText.hidden = isLocal;
      if (isLocal && document.activeElement !== view.nameInput) view.nameInput.value = player?.name ?? session.player.name;
      view.nameInput.disabled = room.status !== 'waiting';
      const rowName = player?.name ?? `COMPUTER ${index}`;
      view.nameText.textContent = rowName;
      // A verified badge is only meaningful once the relay checks membership, so it
      // is driven by the relay's flag rather than by anything the client asserts.
      renderLobbyAvatar(view.avatar, {
        name: rowName,
        seed: player?.id ?? `ai-${index}`,
        isAi,
        verified: player?.verifiedMember === true,
      });
      view.connection.textContent = player?.connected
        ? `${player.role === 'field-officer' ? 'FIELD OFFICER' : 'COMMANDER'} · ${player.ready ? 'READY' : `${player.pingMs ?? '...'}ms · NOT READY`}`
        : player ? 'DISCONNECTED · RECONNECT RESERVED' : `${room.ai.toUpperCase()} AI · READY`;
      view.connection.style.color = player?.ready ? '#7df27d' : player?.connected ? '#9de5c4' : isAi ? '#9aa6a1' : '#6f7b78';
      view.assignment.value = String(lobbyTeam);
      view.assignment.disabled = !isHost || room.status !== 'waiting';
      view.assignment.title = `Assign ${player?.name ?? `Computer ${index}`} to Team ${lobbyTeam}`;
      view.colorPicker.hidden = !isLocal || player?.role !== 'commander';
      view.colorDisplay.hidden = isLocal && player?.role === 'commander';
      view.colorDisplay.style.background = LOBBY_COLORS[color];
      view.colorDisplay.title = color;
      for (const [buttonColor, button] of view.colorButtons) {
        const selected = buttonColor === color;
        button.classList.toggle('is-active', selected);
        button.disabled = !isLocal || player?.role !== 'commander' || room.status !== 'waiting';
      }
    }
    const localPlayer = room.players.find((player) => player.id === session.player.id) ?? session.player;
    session.player = localPlayer;
    const connectedPlayers = room.players.filter((player) => player.connected);
    const connected = connectedPlayers.length;
    const computerPlayers = Math.max(0, controllerCount - connected);
    const allConnectedReady = connected > 0 && connectedPlayers.every((player) => player.ready);
    const engines = new Set(room.players.map((player) => player.engine).filter(Boolean));
    renderDeploymentMap(room, isHost);
    if (room.status === 'starting') status.textContent = 'Launching · synchronizing commanders and AI forces...';
    else if (engines.size > 1) status.textContent = 'Different browsers detected · matching browsers are recommended.';
    else if (!allConnectedReady) {
      const notReady = connectedPlayers.filter((player) => !player.ready).length;
      status.textContent = `${notReady} ${notReady === 1 ? 'player must' : 'players must'} confirm READY before deployment.`;
    }
    else if (computerPlayers > 0) status.textContent = isHost
      ? shouldLaunchLocalSkirmish(room, session.player.id)
        ? 'No guest connected · Start launches a local skirmish with AI.'
        : `${computerPlayers} computer ${computerPlayers === 1 ? 'player is' : 'players are'} ready · invite more players or start now.`
      : `${computerPlayers} computer ${computerPlayers === 1 ? 'player is' : 'players are'} ready · waiting for host.`;
    else status.textContent = isHost ? 'All players ready.' : 'Ready · waiting for host.';
    ready.hidden = false;
    launch.hidden = !isHost;
    ready.disabled = room.status !== 'waiting';
    ready.classList.toggle('is-confirmed', Boolean(localPlayer.ready));
    ready.textContent = localPlayer.ready ? 'READY CONFIRMED · CLICK TO CANCEL' : 'CONFIRM READY';
    const canLaunch = isHost && allConnectedReady && room.status === 'waiting';
    launch.disabled = !canLaunch;
    launch.textContent = room.status === 'starting'
      ? 'STARTING GAME...'
      : !allConnectedReady
        ? 'WAITING FOR READY'
        : shouldLaunchLocalSkirmish(room, session.player.id)
          ? 'START SKIRMISH'
          : 'START MULTIPLAYER GAME';
  };

  return { root, update };
}

function handleMultiplayerEvent(
  event: MultiplayerEvent,
  playerIndex: number,
  setStatus: (message: string, bad?: boolean) => void,
  startMatch: (settings: SkirmishSettings) => void,
): void {
  if (event.type === 'room-state') {
    renderRoomStatus(event.room, playerIndex, setStatus);
    if (event.room.status === 'in-game') startMatch(settingsFromRoom(event.room));
  } else if (event.type === 'match-start') {
    renderRoomStatus(event.room, playerIndex, setStatus);
    startMatch(settingsFromRoom(event.room));
  } else if (event.type === 'room-closed') {
    setStatus(`Room closed: ${event.reason}`, true);
  }
}

function renderRoomStatus(room: MultiplayerRoom, playerIndex: number, setStatus: (message: string, bad?: boolean) => void): void {
  const connectedPlayers = room.players.filter((player) => player.connected);
  const connected = connectedPlayers.length;
  const openSlots = Math.max(0, room.armyCount - connected);
  const player = room.players.find((candidate) => candidate.index === playerIndex);
  const armyId = player?.armyId ?? playerIndex;
  const role = player?.role === 'field-officer' ? 'field officer' : 'commander';
  const team = `army ${armyId} / side ${room.armySides[armyId - 1] ?? armyId} / ${role}`;
  const map = MAP_PRESETS[sanitizeMapId(room.mapId) ?? DEFAULT_MAP_ID].shortLabel;
  const mapSize = MAP_SIZE_PRESETS[sanitizeMapSize(room.mapSize) ?? DEFAULT_MAP_SIZE].label;
  const countdown =
    room.status === 'starting' && room.startsAt ? `starting in ${Math.max(1, Math.ceil((room.startsAt - Date.now()) / 1000))}s` : undefined;
  const waiting = countdown ?? (room.status === 'waiting'
    ? playerIndex === 1
      ? connectedPlayers.every((player) => player.ready)
        ? openSlots > 0 ? `ready to launch · ${openSlots} AI ${openSlots === 1 ? 'slot' : 'slots'}` : 'host can launch'
        : 'waiting for joined commanders to ready'
      : 'waiting for host'
    : room.status);
  const combat = room.combatMode === 'manual' ? 'manual combat' : 'assisted combat';
  const ore = `${sanitizeOreAmount(room.oreAmount) ?? DEFAULT_ORE_AMOUNT}% ore`;
  const pings = room.players.map((player) => player.pingMs).filter((ping): ping is number => Number.isFinite(ping));
  const ping = pings.length ? `${Math.max(...pings)}ms` : 'measuring ping';
  const engines = new Set(room.players.map((player) => player.engine).filter(Boolean));
  const engineWarning = engines.size > 1 ? ' · different browsers — desync likely, best played on the same browser' : '';
  setStatus(
    `Room ${room.code} · ${map} ${mapSize} · ${ore} · you are ${team} · ${connected}/${room.armyCount} connected · ${combat} · ${waiting} · ping ${ping} · delay ${room.inputDelay ?? 8}t${engineWarning}`,
    engines.size > 1,
  );
}

function settingsFromRoom(room: MultiplayerRoom): SkirmishSettings {
  return {
    mapId: sanitizeMapId(room.mapId) ?? DEFAULT_MAP_ID,
    mapSize: sanitizeMapSize(room.mapSize) ?? DEFAULT_MAP_SIZE,
    seed: room.seed,
    oreAmount: sanitizeOreAmount(room.oreAmount) ?? DEFAULT_ORE_AMOUNT,
    terrainLayout: sanitizeTerrainLayout(room.terrainLayout),
    terrainRelief: sanitizeTerrainRelief(room.terrainRelief) ?? defaultTerrainRelief(sanitizeMapId(room.mapId) ?? DEFAULT_MAP_ID),
    timeOfDay: sanitizeTimeOfDay(room.timeOfDay) ?? 'day',
    weather: sanitizeWeather(room.weather) ?? 'clear',
    ai: room.ai,
    aiStyle: room.aiStyle,
    debug: false,
    combatMode: room.combatMode ?? 'assisted',
    armyDoctrines: sanitizeArmyDoctrines(room.armyDoctrines, room.armyDoctrine) ?? defaultArmyDoctrines(),
    armyCount: sanitizeArmyCount(room.armyCount) ?? 2,
    armySides: sanitizeArmySides(room.armySides) ?? defaultArmySides(),
    spawnSlots: sanitizeSpawnSlots(room.spawnSlots) ?? defaultSpawnSlots(),
    spawnPoints: sanitizeSpawnPoints(room.spawnPoints)
      ?? spawnPointsFromSlots(sanitizeSpawnSlots(room.spawnSlots) ?? defaultSpawnSlots()),
  };
}

function storedMultiplayerServer(): string {
  const fallback = defaultMultiplayerServer();
  const stored = window.localStorage.getItem(MULTIPLAYER_SERVER_STORAGE_KEY);
  if (!stored) return fallback;
  if (isPublicHost(window.location.hostname) && isLoopbackServer(stored)) {
    window.localStorage.removeItem(MULTIPLAYER_SERVER_STORAGE_KEY);
    return fallback;
  }
  return stored;
}

function defaultMultiplayerServer(): string {
  return normalizedBaseUrl(import.meta.env.VITE_MULTIPLAYER_SERVER_URL ?? 'http://127.0.0.1:8787');
}

function isPublicHost(hostname: string): boolean {
  return hostname !== 'localhost' && hostname !== '127.0.0.1' && hostname !== '[::1]';
}

function isLoopbackServer(server: string): boolean {
  try {
    const hostname = new URL(normalizedBaseUrl(server)).hostname;
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  } catch {
    return false;
  }
}

function playerStorageKey(server: string, roomCode: string): string {
  return `${normalizedBaseUrl(server)}:${normalizeRoomCode(roomCode)}`;
}

function rememberedPlayerId(server: string, roomCode: string): string | undefined {
  const storage = normalizeRoomCode(roomCode) === 'HOST' ? window.localStorage : window.sessionStorage;
  const stored = storage.getItem(MULTIPLAYER_PLAYER_STORAGE_KEY);
  if (!stored) return undefined;
  try {
    const map = JSON.parse(stored) as Record<string, string>;
    return map[playerStorageKey(server, roomCode)];
  } catch {
    return undefined;
  }
}

function rememberPlayerId(server: string, roomCode: string, playerId: string): void {
  const storage = normalizeRoomCode(roomCode) === 'HOST' ? window.localStorage : window.sessionStorage;
  const stored = storage.getItem(MULTIPLAYER_PLAYER_STORAGE_KEY);
  let map: Record<string, string> = {};
  if (stored) {
    try {
      map = JSON.parse(stored) as Record<string, string>;
    } catch {
      map = {};
    }
  }
  map[playerStorageKey(server, roomCode)] = playerId;
  if (Object.keys(map).length > 24) map = Object.fromEntries(Object.entries(map).slice(-24));
  storage.setItem(MULTIPLAYER_PLAYER_STORAGE_KEY, JSON.stringify(map));
}

function friendlyMultiplayerError(err: unknown): string {
  const message = String((err as Error).message ?? err);
  if (message === 'Failed to fetch') return 'server unreachable. Check the relay URL and that the Node server is awake.';
  if (message === 'server-unreachable' || message === 'connection-closed' || message === 'request-timeout') {
    return 'the battle server did not wake in time. Please retry in a moment.';
  }
  if (message === 'room-not-found') return 'room not found or expired. Ask the host for a fresh code.';
  if (message === 'room-full') return 'room is full. Start a new room for another match.';
  if (message === 'match-in-progress') return 'this match has already started. Ask the host for a new room.';
  if (message === 'enter-room-code') return 'enter a room code first.';
  if (message === 'unknown-player') return 'player session expired. Join the room again.';
  if (message === 'origin-not-allowed') return 'relay rejected this site origin. Add this site URL to ALLOWED_ORIGINS.';
  return message;
}

function setupTextInput(label: string, value: string): { root: HTMLLabelElement; input: HTMLInputElement } {
  const root = document.createElement('label');
  root.className = 'war-input';
  const title = document.createElement('span');
  title.className = 'war-input__label';
  title.textContent = label;
  const input = document.createElement('input');
  input.value = value;
  root.append(title, input);
  return { root, input };
}

function applyMapAtmosphere(
  ctx: RenderContext,
  atmosphere: MapAtmosphere,
): void {
  const sky = new Color(atmosphere.sky);
  ctx.scene.background = sky;
  if (ctx.scene.fog instanceof Fog) {
    ctx.scene.fog.color.copy(sky);
    ctx.scene.fog.near = atmosphere.fogNear;
    ctx.scene.fog.far = atmosphere.fogFar;
  }
  ctx.hemisphere.color.setHex(atmosphere.hemisphereSky);
  ctx.hemisphere.groundColor.setHex(atmosphere.hemisphereGround);
  ctx.hemisphere.intensity = atmosphere.hemisphereIntensity;
  ctx.setEnvironmentLight(
    atmosphere.sunDirection,
    atmosphere.sunColor,
    atmosphere.sunStrength,
    atmosphere.exposure,
  );
}

async function boot(settings: SkirmishSettings, flightPreview?: 'bomber' | 'hammerhead'): Promise<void> {
  document.body.classList.add('in-match');
  hideHowToPlayWidget();
  const multiplayer = pendingMultiplayer;
  pendingMultiplayer = undefined;
  const multiplayerMode = multiplayer !== undefined;
  if (multiplayer) settings = settingsFromRoom(multiplayer.session.room);
  const storyMode = !multiplayerMode && settings.campaign === 'first-light';
  if (storyMode) settings = firstLightSettings(settings);
  applyArmyFactionColors(
    settings.armyDoctrines.slice(0, settings.armyCount),
    settings.armySides.slice(0, settings.armyCount),
  );
  applyArmyNations(settings.armyDoctrines.slice(0, settings.armyCount), storyMode ? {1:'israel',2:'iran',3:'iran'} : undefined);
  const localTeam = multiplayer?.session.player.armyId ?? multiplayer?.session.player.index ?? 1;
  applyLocalSideLabels(settings.armyDoctrines[localTeam - 1] ?? 'iron-legion');
  const humanTeams = multiplayer
    ? Array.from(new Set(multiplayer.session.room.players.map((player) => player.armyId ?? player.index)))
    : [localTeam];
  const aiTeams = new Set(aiControlledTeams(settings.armyCount, humanTeams));
  const app = document.getElementById('app');
  if (!app) throw new Error('#app missing');
  if(import.meta.env.DEV&&!isPublicHost(location.hostname)&&new URLSearchParams(location.search).get('start')==='cinematic'&&new URLSearchParams(location.search).get('landing-capture')==='1'&&!multiplayerMode){app.style.width='1280px';app.style.height='720px';app.style.position='fixed';app.style.inset='0 auto auto 0';}
  const overlay = showLoadingOverlay();
  await nextFrame();
  await nextFrame();

  const t0 = performance.now();
  const selectedMap = MAP_PRESETS[settings.mapId] ?? MAP_PRESETS[DEFAULT_MAP_ID];
  const hf = generateHeightfield({
    ...mapConfig(settings.mapId, settings.mapSize, settings.oreAmount, settings.terrainRelief, settings.terrainLayout),
    seed: settings.seed,
    armyCount: settings.armyCount,
  });
  console.info(`[map] ${selectedMap.label} · ${MAP_SIZE_PRESETS[settings.mapSize].label} · seed ${settings.seed} · ${hf.oreFields.length} ore fields · ${hf.cells}×${hf.cells} cells generated in ${(performance.now() - t0).toFixed(0)} ms`);

  const params = new URLSearchParams(location.search);
  const groundRealism = params.get('ground-realism') !== '0';
  const mobileTouch = isMobileTouchDevice();
  const requestedQuality = params.get('quality');
  const initialQualityTier = qualityTierFromQuery(requestedQuality) ?? (mobileTouch ? 0 as const : undefined);
  const ctx = new RenderContext(app, {
    multiplayer: multiplayerMode,
    initialQualityTier,
    mobileSafeMode: mobileTouch,
    // Explicit URL quality modes are visual test controls and must remain
    // stable long enough to compare FULL/BALANCED/PERFORMANCE side by side.
    lockQualityTier: isExplicitQualityTier(requestedQuality),
  });
  let activeTimeOfDay: TimeOfDay = settings.timeOfDay ?? 'day';
  let activeWeather: Weather = settings.weather ?? 'clear';
  const resolvedStart = resolveAtmosphere(selectedMap.atmosphere, activeTimeOfDay, activeWeather);
  applyMapAtmosphere(ctx, resolvedStart.atmosphere);
  const atmosphere = new BattlefieldAtmosphere(
    hf,
    resolvedStart.atmosphere,
    settings.seed,
    ctx.sunDirection,
    mobileTouch ? 0.55 : 1,
  );
  ctx.scene.add(atmosphere.group);
  const weatherView = new WeatherView(hf, mobileTouch);
  weatherView.setWeather(activeWeather);
  weatherView.setDensity(weatherDensityFor(activeWeather));
  if (ctx.scene.fog instanceof Fog) weatherView.setFogTint(ctx.scene.fog.color);
  ctx.scene.add(weatherView.rain, weatherView.snow);
  const atmosphereTransition = new AtmosphereTransition();
  let liveAtmosphereSnapshot: AtmosphereSnapshot = {
    atmosphere: resolvedStart.atmosphere,
    accentEmissiveMul: resolvedStart.extras.accentEmissiveMul,
  };
  const input = new Input(mobileTouch);
  input.attach(ctx.renderer.domElement);

  // GLB/KTX2/Draco pipeline — no models yet, but wired for the content phases.
  const assets = new AssetPipeline(ctx.renderer);
  void assets;

  const town = hf.kind==='bellavista' ? await import('./render/bellavista') : undefined;
  const townMaps = await town?.loadTownTextures(mobileTouch || ctx.visualQuality!==0 || !groundRealism).catch(error=>{
    console.warn('Using procedural Bellavista surfaces',error);
    return undefined;
  });
  const terrain = new TerrainView(hf, ctx.csm, ctx.maxAnisotropy, settings.seed, groundRealism, townMaps);
  if(town)ctx.scene.add(town.buildBellavista(ctx,sampleHeight(hf,0,0),townMaps,hf.townLots,hf.size));
  ctx.scene.add(terrain.group);

  const water = new WaterView(hf, ctx.sunDirection, ctx.scene.fog as Fog, {
    deepColor: selectedMap.atmosphere.waterDeep,
    shallowColor: selectedMap.atmosphere.waterShallow,
    profile: settings.mapId === 'highlands' ? 'highlands-reservoir' : 'classic',
  });
  water.refreshAtmosphere(ctx.sunDirection, ctx.scene.fog instanceof Fog ? ctx.scene.fog : undefined);
  ctx.scene.add(water.mesh);

  const registry = new InstancedMeshRegistry();
  const scatterMaterial = ctx.setupLitMaterial(
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true }),
  );
  const scatter = buildScatter(hf, registry, scatterMaterial, settings.seed ^ 0x5eed, {
    macroTint: terrain.macroTint,
    groundRealism,
    enableGroundClutter: !mobileTouch,
  });
  ctx.scene.add(scatter.group);
  const snowfall = settings.mapId === 'frostbite-pass' ? new SnowfallView(hf, settings.seed) : undefined;
  if (snowfall) {
    // Map flavor snow only while weather is clear so rain/snow overlays don't double up.
    snowfall.points.visible = activeWeather === 'clear';
    ctx.scene.add(snowfall.points);
  }

  const startMode = params.get('start');
  const wallPerformancePreview = params.get('wall-performance-test') === '1' && !multiplayerMode && !isPublicHost(location.hostname);
  const deterrencePreview=import.meta.env.DEV && params.get('deterrence-test')==='1' && !multiplayerMode;
  const aiCoordinationPreview = (params.get('ai-coordination-test') === '1' || deterrencePreview) && !multiplayerMode && !isPublicHost(location.hostname);
  const infantryCombatTest = params.get('infantry-combat-test') === '1';
  const tankCombatTest = params.get('tank-combat-test') === '1';
  const combatReadabilityTest = params.get('combat-readability-test') === '1';
  const terrainTest=params.get('terrain-test')==='1' && !multiplayerMode && !isPublicHost(location.hostname);
  const artilleryTest=params.get('artillery-test')==='1';
  const aircraftRouteTest = (artilleryTest || params.get('aircraft-route-test') === '1' || tankCombatTest || infantryCombatTest || combatReadabilityTest) && !multiplayerMode && !isPublicHost(location.hostname);
  const weaponsLab = startMode === 'weapons-lab' && !multiplayerMode && !isPublicHost(location.hostname);
  const lineupStart = startMode === 'lineup' || weaponsLab;
  const soundBattlePreview =
    startMode === 'sound-test' && !multiplayerMode && !isPublicHost(location.hostname);
  const impactMovementDemo =
    startMode === 'impact-demo' && !multiplayerMode && !isPublicHost(location.hostname);
  const missileDoctrinePreview =
    startMode === 'missile-test' && !multiplayerMode && !isPublicHost(location.hostname);
  const smokePreview =
    startMode === 'smoke-preview' && !multiplayerMode && !isPublicHost(location.hostname);
  if (smokePreview) document.documentElement.classList.add('smoke-preview-mode');
  const debriefPreview =
    startMode === 'debrief-preview' && !multiplayerMode && !isPublicHost(location.hostname);
  const performanceTest = params.get('performance-test') === '1' && !multiplayerMode && !isPublicHost(location.hostname);
  const cinematicWar =
    startMode === 'cinematic' && !multiplayerMode && !isPublicHost(location.hostname);
  const battleStaging =
    (startMode === 'battle-test' || performanceTest) && !multiplayerMode && !isPublicHost(location.hostname);
  const largeBattleScenario = cinematicWar || battleStaging;
  const durabilityPreview =
    !multiplayerMode &&
    !isPublicHost(location.hostname) &&
    params.get('durability-preview') === '1';
  const destructionPreview =
    !multiplayerMode &&
    !isPublicHost(location.hostname) &&
    isDestructionPreviewQuery(params);
  const cinematicShot = cinematicWar ? sanitizeCinematicShot(params.get('cinematic-shot')) : 'overview';
  if (cinematicWar && params.get('cinematic-ui') === 'clean') {
    document.documentElement.classList.add('cinematic-clean');
  }
  const collectorPreview =
    lineupStart && !multiplayerMode && !isPublicHost(location.hostname) && params.get('collector-preview') === '1';
  const testStart = startMode === 'test' || startMode === 'sandbox' || largeBattleScenario || durabilityPreview || impactMovementDemo || debriefPreview || missileDoctrinePreview || smokePreview || soundBattlePreview;
  const debugArmies = startMode === 'armies' || startMode === 'debug-armies';
  const hitJuicePreview = !multiplayerMode && !isPublicHost(location.hostname) && params.get('hit-juice-preview') === '1';
  const impactPreview =
    !multiplayerMode && !isPublicHost(location.hostname)
      ? sanitizeImpactPreview(params.get('impact-preview'))
      : undefined;
  const buildingShowcaseParam = params.get('building-showcase');
  const buildingShowcase =
    !multiplayerMode &&
    !isPublicHost(location.hostname) &&
    (buildingShowcaseParam === '1' || buildingShowcaseParam === 'industry' || buildingShowcaseParam === 'defense');
  const aircraftCrashPreview =
    !multiplayerMode && !isPublicHost(location.hostname) && params.get('aircraft-crash-preview') === '1';
  const fortressPreviewParam = params.get('fortress-preview');
  const fortressPreview =
    !multiplayerMode &&
    !isPublicHost(location.hostname) &&
    (fortressPreviewParam === '1' ||
      fortressPreviewParam === 'guard' ||
      fortressPreviewParam === 'aa' ||
      fortressPreviewParam === 'lead');
  let nextHitJuicePreviewTick = 0;
  let impactPreviewSequence = 0;
  let impactPreviewSalvoRemaining = 0;
  let nextImpactPreviewSalvoTick = 0;
  let impactDemoSequence = 0;
  let nextImpactDemoTick = 24;
  let impactDemoFollow: Entity | undefined;
  let impactDemoCameraReleased = false;
  let impactDemoPending:
    | { atTick: number; target: Entity; sequence: number; fromX: number; fromY: number; fromZ: number }
    | undefined;
  const aiDifficulty: Difficulty = settings.ai;
  const aiPersonality: Personality = settings.aiStyle;
  const savedMatch = multiplayerMode || flightPreview ? undefined : consumeLoadStoredMatch();

  const sim = createGameSim(hf);
  sim.rules.autoCombat = settings.combatMode !== 'manual';
  sim.rules.autoDefense = settings.combatMode !== 'manual';
  if (durabilityPreview || buildingShowcase) {
    sim.rules.autoCombat = false;
    sim.rules.autoDefense = false;
  }
  if (destructionPreview) {
    sim.rules.autoCombat = true;
    sim.rules.autoDefense = false;
  }
  const teams = activeTeams(settings);
  sim.rules.allianceSides = Object.fromEntries(teams.map((team) => [team, settings.armySides[team - 1] ?? team]));
  const defendedFlightPreview = flightPreview === 'bomber' && params.get('defended') === '1';
  const previewTargetTeam = flightPreview === 'bomber'
    ? teams.find((team) => areTeamsHostile(sim, localTeam, team))
    : undefined;
  const armies: ArmyRuntime[] = teams.map((team) => {
    const isLocal = team === localTeam;
    const credits = largeBattleScenario
      ? 30000
      : isLocal && (testStart || lineupStart)
        ? 15000
        : aiTeams.has(team)
          ? AI_DIFFICULTY[aiDifficulty].startCredits
          : 4600;
    const doctrine = (missileDoctrinePreview || soundBattlePreview) && team === localTeam
      ? 'missile-command'
      : soundBattlePreview
        ? 'iron-legion'
        : settings.armyDoctrines[team - 1] ?? defaultArmyDoctrines()[team - 1];
    const economy = createEconomy(team, credits, doctrine);
    const targetDistance = defendedFlightPreview ? Math.min(255, hf.size / 2 - 65) : 75;
    const start = team === previewTargetTeam
      ? { x: targetDistance, z: targetDistance }
      : armyStartPosition(hf.size, team, settings.spawnPoints);
    const base = createInitialBase(sim, hf, economy, start.x, start.z);
    const vision = new VisibilityGrid(hf, team);
    return { team, side: sim.rules.allianceSides[team] ?? team, economy, base, vision };
  });
  const localArmy = armies.find((army) => army.team === localTeam) ?? armies[0];
  const economy = localArmy.economy;
  let localBase = localArmy.base;
  const playerVision = localArmy.vision;
  let loadedFromSave = false;
  if (savedMatch) {
    try {
      restoreSerializedSim(sim, hf, savedMatch.state.sim);
      for (const state of savedMatch.state.economies) {
        const army = armies.find((candidate) => candidate.team === state.team);
        if (army) restoreEconomyState(army.economy, sim, state);
      }
      for (const army of armies) {
        const restoredBase = commandBaseForTeam(sim, army.team);
        if (restoredBase) army.base = restoredBase;
        army.vision.update(sim);
      }
      localBase = localArmy.base;
      loadedFromSave = true;
      console.info(`[save] loaded match from ${new Date(savedMatch.savedAt).toLocaleString()}`);
    } catch (err) {
      console.warn('[save] failed to load saved match', err);
    }
  }
  const campaignUnits = storyMode && !loadedFromSave ? seedFirstLight(sim,hf,armies) : [];
  const storyState = storyMode ? campaignState(sim) : undefined;
  if (storyMode && !storyState) throw new Error('Campaign mission state is missing');
  if (aiCoordinationPreview && !loadedFromSave) {
    for (const army of armies) seedCinematicBase(sim, hf, army.economy, army.base);
  } else if ((missileDoctrinePreview || soundBattlePreview) && !loadedFromSave) {
    for (const army of armies) seedTestStartBase(sim, hf, army.economy, army.base);
    seedMissileDoctrinePreview(sim, hf, armies, localTeam);
    if (soundBattlePreview) seedSoundBattleDefenses(sim, hf, armies, localTeam);
  } else if (largeBattleScenario && !loadedFromSave) {
    for (const army of armies) seedCinematicBase(sim, hf, army.economy, army.base);
  } else if ((durabilityPreview || destructionPreview) && !loadedFromSave) {
    const hostileArmy = armies.find((army) => areTeamsHostile(sim, localTeam, army.team));
    if (hostileArmy) seedTestStartBase(sim, hf, hostileArmy.economy, hostileArmy.base);
  } else if ((testStart || buildingShowcase) && !multiplayerMode && !loadedFromSave) {
    seedTestStartBase(sim, hf, economy, localBase);
  }
  const smokePreviewStage = smokePreview ? createSmokePreviewStage(sim, armies, localTeam) : undefined;
  const isVisibleToPlayer = cinematicWar || lineupStart || destructionPreview || smokePreview || soundBattlePreview || aircraftRouteTest || performanceTest || aiCoordinationPreview || wallPerformancePreview
    ? () => true
    : (x: number, z: number, entity?: Entity): boolean => entity ? playerVision.isEntityVisible(entity,sim.tick) : playerVision.isVisibleWorld(x, z);
  for (const army of armies) {
    if (flightPreview || storyMode || wallPerformancePreview || durabilityPreview || impactMovementDemo || battleStaging || buildingShowcase || destructionPreview || smokePreview || !aiTeams.has(army.team)) continue;
    const hints = armies
      .filter((candidate) => areTeamsHostile(sim, army.team, candidate.team))
      .map((candidate) => ({ x: candidate.base.transform.x, z: candidate.base.transform.z, team: candidate.team }));
    const strategicDefenseNeeded = armies.some(
      (candidate) => areTeamsHostile(sim, army.team, candidate.team) && candidate.economy.doctrine === 'missile-command',
    );
    army.commander = new EnemyCommander(sim, hf, army.economy, army.vision, aiPersonality, aiDifficulty, hints, strategicDefenseNeeded);
  }
  const commanders = armies.map((army) => army.commander).filter((commander): commander is EnemyCommander => !!commander);
  const debriefTracker = new BattleDebriefTracker(
    sim,
    armies.map((army) => {
      const roomPlayers = multiplayer?.session.room.players.filter((player) => (player.armyId ?? player.index) === army.team) ?? [];
      return {
        team: army.team,
        side: army.side,
        economy: army.economy,
        commander: army.commander,
        label: roomPlayers.length > 0
          ? roomPlayers.map((player) => player.name).join(' + ')
          : army.team === localTeam ? `${armyTag(army.team)} · YOU` : armyTag(army.team),
      };
    }),
    localTeam,
  );
  const matchSnapshot = (): MatchSnapshot => debriefTracker.snapshot(sim.tick / SIM_HZ);

  const loadedUnits = loadedFromSave ? Array.from(sim.world.entities).filter((entity) => entity.selectable && !entity.building) : [];
  const lineupUnits = !loadedFromSave && lineupStart ? spawnLineupUnits(sim, hf, economy, localBase.transform.x, localBase.transform.z) : [];
  const collectorPreviewEntity = collectorPreview
    ? lineupUnits.find((entity) => entity.harvester && entity.team?.id === localTeam)
    : undefined;
  if (collectorPreview) {
    const collectors = lineupUnits.filter((entity) => entity.harvester);
    for (const [index, collector] of collectors.entries()) {
      if (collector.cargo) collector.cargo.amount = collector.cargo.capacity * (index === 0 ? 0.78 : 0.48);
      if (collector.harvester) collector.harvester.state = 'gathering';
      if (collector.selectable) collector.selectable.selected = index === 0;
    }
    if (collectorPreviewEntity) {
      collectorPreviewEntity.transform.z -= 55;
      collectorPreviewEntity.previousTransform.z = collectorPreviewEntity.transform.z;
    }
  }
  const cinematicScene = largeBattleScenario && !loadedFromSave
    ? spawnCinematicWar(sim, hf, armies, localTeam, battleStaging)
    : undefined;
  const terrainTrials=terrainTest && !loadedFromSave ? stageTerrainPreview(sim,hf,localTeam,armies.find(a=>areTeamsHostile(sim,localTeam,a.team))?.team ?? 2) : [];
  const performanceUnits: Entity[] = terrainTrials.flatMap(trial=>trial.units);
  if (performanceTest && !loadedFromSave) {
    for (const army of armies) {
      performanceUnits.push(...spawnStartingTanks(sim, hf, army.base.transform.x, army.base.transform.z, army.team, 60));
      for (let i = 0; i < 9; i++) {
        performanceUnits.push([spawnWaspAt, spawnVultureAt, spawnHammerheadAt][i % 3](sim, hf, army.base.transform.x + (i % 3 - 1) * 16, army.base.transform.z + 70 + Math.floor(i / 3) * 16, `Stress aircraft ${i}`, army.team));
      }
      // Late-game scale: `&stress-bases=24&stress-infantry=40` per army.
      spawnStressBase(sim, hf, army.economy, army.base, Math.min(60, Number(params.get('stress-bases')) || 0));
      performanceUnits.push(...spawnStressInfantry(sim, army.base, army.team, Math.min(200, Number(params.get('stress-infantry')) || 0)));
    }
  }
  const durabilityScene = (durabilityPreview || destructionPreview) && !loadedFromSave
    ? spawnDurabilityPreview(sim, hf, armies, localTeam)
    : undefined;
  const impactDemoScene = impactMovementDemo && !loadedFromSave
    ? spawnImpactMovementDemo(sim, hf, armies, localTeam)
    : undefined;
  const soundBattleUnits = soundBattlePreview && !loadedFromSave
    ? armies.flatMap((army) => spawnSoundBattleUnits(sim, hf, army.economy, army.base))
    : [];
  const aircraftRouteUnits: Entity[] = [];
  const routeStage = { x: localBase.transform.x * 0.45, z: localBase.transform.z * 0.45 };
  if (aircraftRouteTest && !loadedFromSave) {
    const hostileTeam = armies.find((army) => areTeamsHostile(sim, localTeam, army.team))?.team;
    const aircraftTypes = [spawnWaspAt, spawnVultureAt, spawnHammerheadAt];
    for (let i = 0; i < (artilleryTest?2:6); i++) {
      const aircraft = artilleryTest
        ? spawnArtilleryAt(sim,routeStage.x-90,routeStage.z-25+i*35,`Artillery trial ${i+1}`,localTeam)
        : infantryCombatTest
        ? spawnInfantryAt(sim, routeStage.x - 70, routeStage.z - 40 + i * 8, localTeam, (['infantry', 'grenadier', 'sniper', 'rocket-infantry', 'infantry', 'sniper'] as const)[i])
        : combatReadabilityTest
        ? i < 3
          ? aircraftTypes[i](sim, hf, routeStage.x - 70, routeStage.z - 40 + i * 16, `Combat aircraft ${i + 1}`, localTeam)
          : [spawnScoutTankAt, spawnTankAt, spawnSiegeTankAt][i - 3](sim, routeStage.x - 70, routeStage.z - 40 + i * 16, `Combat tank ${i - 2}`, localTeam)
        : tankCombatTest
        ? [spawnScoutTankAt, spawnTankAt, spawnSiegeTankAt][Math.floor(i / 2)](sim, routeStage.x - 70, routeStage.z - 40 + i * 16, `Tank trial ${i + 1}`, localTeam)
        : aircraftTypes[Math.floor(i / 2)](sim, hf, routeStage.x - 70, routeStage.z - 40 + i * 16, `Route test ${i + 1}`, localTeam);
      if (combatReadabilityTest) {
        aircraft.mover!.aggressive = true;
        aircraft.health!.current = aircraft.health!.max = 5000;
      }
      if (infantryCombatTest && params.get('bike-test') === '1') {
        purchaseUnitUpgrade(sim, economy, [aircraft.id], 'combat-bike', localTeam);
      }
      aircraftRouteUnits.push(aircraft);
      if (tankCombatTest) {
        // Park a rifleman beside each tank for an immediate scale comparison.
        const escort = spawnInfantryAt(sim, aircraft.transform.x + 6, aircraft.transform.z, localTeam, 'infantry');
        escort.transform.rot = aircraft.transform.rot;
      }
    }
    if (hostileTeam !== undefined) {
      if (artilleryTest) {
        const cell=sim.nav.nearestWalkableCellGlobal(routeStage.x+150,routeStage.z+80);
        if (cell) { const point=sim.nav.cellCenter(cell.x,cell.y); aircraftRouteUnits.push(spawnArtilleryAt(sim,point.x,point.z,'Raad artillery trial',hostileTeam)); }
      }
      for (let i = 0; i < 8; i++) {
        const x = routeStage.x - 15 + (i % 4) * 35;
        const z = routeStage.z + (i < 4 ? -55 : 55);
        const cell = sim.nav.nearestWalkableCellGlobal(x, z);
        const point = cell ? sim.nav.cellCenter(cell.x, cell.y) : { x, z };
        const target = infantryCombatTest
          ? spawnInfantryAt(sim, point.x, point.z, hostileTeam, i % 2 ? 'grenadier' : 'infantry')
          : spawnTankAt(sim, point.x, point.z, `Aircraft target ${i + 1}`, hostileTeam);
        target.weapon = undefined;
        target.weapons = undefined;
        if ((params.get('incoming-fire') === '1' || combatReadabilityTest) && (i === 1 || i === 5)) {
          target.name = `Anti-aircraft defender ${i}`;
          target.weapon = { kind: 'aaMissile', range: 165, cooldown: 0 };
          target.mover!.attackMove = true;
        }
        // Use real combat durability by default so salvo damage is meaningful.
        // Opt in to durable targets when repeatedly testing flight and aiming.
        if (infantryCombatTest || combatReadabilityTest || params.get('durable-targets') === '1') {
          target.health!.current = target.health!.max = infantryCombatTest ? 100 : 3000;
        }
        aircraftRouteUnits.push(target);
      }
    }
  }
  if (import.meta.env.DEV && aircraftRouteTest && params.get('target-priority-test') === '1' && !loadedFromSave) {
    const enemy = armies.find(army => areTeamsHostile(sim, localTeam, army.team));
    if (enemy) {
      const sites: Array<{kind:StructureKind;x:number;z:number}> = [
        {kind:'refinery',x:5,z:0}, {kind:'power-plant',x:55,z:0},
        {kind:'strategic-silo',x:105,z:0}, {kind:'intelligence-center',x:155,z:0},
        {kind:'guard-tower',x:45,z:95}, {kind:'aa-tower',x:105,z:95},
      ];
      for (const site of sites) {
        const cell = sim.nav.nearestWalkableCellGlobal(routeStage.x+site.x,routeStage.z+site.z);
        if (!cell) continue;
        const point = sim.nav.cellCenter(cell.x,cell.y);
        enemy.economy.readyStructure = site.kind;
        const building = placeStructure(sim,hf,enemy.economy,{kind:site.kind,...point,valid:true,reason:''});
        if (building?.building) building.building.buildProgress=1;
        if (building?.health) building.health.current=building.health.max=3000;
      }
      const artillery = spawnSiegeTankAt(sim,routeStage.x+160,routeStage.z+90,'Priority drill artillery',enemy.team);
      artillery.health!.current=artillery.health!.max=3000;
      for(const entity of aircraftRouteUnits) if(entity.team?.id===localTeam&&entity.health) entity.health.current=entity.health.max=3000;
    }
  }
  const wallPerformanceStage = wallPerformancePreview && !loadedFromSave
    ? stageWallPerformancePreview(sim, hf, economy)
    : undefined;
  const coordinationStage = aiCoordinationPreview && !loadedFromSave
    ? stageCoordinationPreview(sim, hf, armies, localTeam,deterrencePreview)
    : undefined;
  const previewAircraft = flightPreview === 'bomber'
    ? spawnUSSpecialist(sim, hf, 0, 0, localTeam, 'bomber')
    : flightPreview === 'hammerhead'
      ? spawnHammerheadAt(sim, hf, 0, 0, 'MQ-9 Reaper', localTeam)
      : undefined;
  if (previewAircraft && flightPreview === 'hammerhead') applyUSAProfile(previewAircraft, 'hammerhead');
  const startingUnits = previewAircraft ? [previewAircraft] : storyMode ? (loadedFromSave ? loadedUnits : campaignUnits) : wallPerformanceStage
    ? wallPerformanceStage.units
    : coordinationStage
    ? coordinationStage.units
    : aircraftRouteTest
    ? aircraftRouteUnits
    : impactDemoScene
    ? impactDemoScene.units
    : cinematicScene
    ? cinematicScene.units
    : durabilityScene
      ? durabilityScene.units
    : soundBattlePreview
      ? soundBattleUnits
    : lineupStart
      ? []
      : loadedFromSave
        ? loadedUnits
        : armies.flatMap((army) => [
          ...spawnStartingTanks(sim, hf, army.base.transform.x, army.base.transform.z, army.team, army.team === localTeam && debugArmies ? 120 : debugArmies ? 40 : 2),
          ...(debugArmies ? [] : spawnStartingInfantry(sim, hf, army.base.transform.x, army.base.transform.z, army.team)),
        ]);
  if (previewTargetTeam !== undefined) {
    const targetArmy = armies.find((army) => army.team === previewTargetTeam)!;
    const { x, z } = targetArmy.base.transform;
    if (defendedFlightPreview) {
      placePreviewStructure(sim, hf, targetArmy.economy, targetArmy.base, 'aa-tower', [
        { x: 28, z: 8 }, { x: 8, z: 28 }, { x: -28, z: 8 }, { x: 8, z: -28 },
      ]);
    }
    const target = spawnTankAt(sim, x - 39, z - 17, 'Practice Tank', previewTargetTeam);
    target.weapon = undefined;
    target.weapons = undefined;
    startingUnits.push(target);
  }
  // Local quick start only. Leave the standard deployment, AI, tech tree,
  // capture rules, income and victory conditions active for the real match.
  const townStart=import.meta.env.DEV && town && startMode==='town' && !loadedFromSave && !multiplayerMode && armies.length===2;
  const roofTest = import.meta.env.DEV && townStart && params.get('roof-test') === '1';
  const forwardSquad:Entity[]=[];
  if(import.meta.env.DEV && townStart){
    const {spawnTownSquad}=await import('./dev/townStart');
    for(const army of armies){
      const local=army.team===localTeam;
      if (roofTest && !local) continue;
      const force=spawnTownSquad(sim,army.team,local);
      startingUnits.push(...force);
      if(local)forwardSquad.push(...force);
    }
  }
  const roofPreview = roofTest && hf.townRoofs?.[0];
  const roofSoldier = roofPreview ? spawnInfantryAt(sim,roofPreview.x,roofPreview.z+roofPreview.depth/2+10,localTeam,'infantry') : undefined;
  if (roofSoldier) {
    roofSoldier.transform.rot=roofSoldier.previousTransform.rot=Math.PI;
    if (roofSoldier.turret) roofSoldier.turret.yaw=Math.PI;
    startingUnits.push(roofSoldier);
  }
  for (const army of armies) army.vision.update(sim);
  if (coordinationStage) {
    // Skip the opening buildup only in this local test, retaining real AI orders.
    for (const commander of commanders) { commander.step(180); commander.step(5); }
  }

  const objectiveRaidUnits: Entity[] = [];
  const objectivePreview = import.meta.env.DEV && params.get('objective-test') === '1';
  if (!storyMode && !loadedFromSave && (objectivePreview || (!flightPreview && !testStart && !lineupStart && !buildingShowcase && !largeBattleScenario && !performanceTest))) {
    seedObjectives(sim, hf, objectivePreview ? routeStage : { x: 0, z: 0 }, objectivePreview ? 95 : undefined);
  }
  if (objectivePreview) {
    const site = [...sim.objectivesQuery][0];
    if (site) {
      for (let i=0;i<4;i++) {
        const cell=sim.nav.nearestWalkableCellGlobal(site.transform.x-40+i*10,site.transform.z+35);
        if (!cell) continue;
        const p=sim.nav.cellCenter(cell.x,cell.y);
        startingUnits.push(spawnTankAt(sim,p.x,p.z,`Capture squad ${i+1}`,localTeam));
      }
    }
  }
  if (objectivePreview) {
    const site = [...sim.objectivesQuery][0];
    const enemy = armies.find(army => areTeamsHostile(sim, localTeam, army.team));
    if (site && enemy) for (let i=0;i<2;i++) {
      const cell=sim.nav.nearestWalkableCellGlobal(site.transform.x+145+i*9,site.transform.z-60);
      if (!cell) continue;
      const pos=sim.nav.cellCenter(cell.x,cell.y);
      const unit=spawnTankAt(sim,pos.x,pos.z,`Objective raider ${i+1}`,enemy.team);
      objectiveRaidUnits.push(unit);startingUnits.push(unit);
    }
  }
  const workingBasePreview=import.meta.env.DEV && params.get('base-activity-test')==='1';
  if(workingBasePreview) seedWorkingBasePreview(sim,hf,armies,localTeam);
  for (const entity of sim.world.entities) {
    const kind = unitKindForUpgrade(entity);
    if (kind && settings.armyDoctrines[(entity.team?.id ?? 1) - 1] === 'drone-network') applyUkraineProfile(entity, kind);
    if (kind && settings.armyDoctrines[(entity.team?.id ?? 1) - 1] === 'expeditionary-force') applyUSAProfile(entity, kind);
  }
  const unitView = new UnitView([...lineupUnits, ...startingUnits, ...performanceUnits], hf, ctx, isVisibleToPlayer, localTeam);
  unitView.attach(ctx.scene);
  const groundTrails = mobileTouch || !groundRealism ? undefined : new GroundTrailView(hf, isVisibleToPlayer);
  if (groundTrails) ctx.scene.add(groundTrails.mesh);
  const buildingView = new BuildingView(sim, hf, ctx, isVisibleToPlayer);
  ctx.scene.add(buildingView.group);
  const objectiveView = new ObjectiveView(sim, localTeam, (x,z) => rig.focusOn(x,z,{x:x-100,z:z-140},180,-6), isVisibleToPlayer);
  ctx.scene.add(objectiveView.group);
  if (objectivePreview) {
    const { showObjectiveExercise } = await import('./dev/objectiveExercise');
    showObjectiveExercise(sim, objectiveRaidUnits, localTeam);
  }
  if (import.meta.env.DEV && params.get('model-timing') === '1') {
    const { showModelPerformance } = await import('./dev/modelPerformance');
    showModelPerformance(ctx, sim);
  }
  scatter.syncBuildingContacts(sim.world.entities, hf);
  unitView.setAccentEmissiveMul(liveAtmosphereSnapshot.accentEmissiveMul);
  buildingView.setAccentEmissiveMul(liveAtmosphereSnapshot.accentEmissiveMul);
  let weatherDensityCurrent = weatherDensityFor(activeWeather);

  const applyAtmosphereLook = (snapshot: AtmosphereSnapshot, weatherDensity: number): void => {
    liveAtmosphereSnapshot = snapshot;
    weatherDensityCurrent = weatherDensity;
    applyMapAtmosphere(ctx, snapshot.atmosphere);
    atmosphere.applyLook(snapshot.atmosphere, ctx.sunDirection);
    water.refreshAtmosphere(ctx.sunDirection, ctx.scene.fog instanceof Fog ? ctx.scene.fog : undefined);
    unitView.setAccentEmissiveMul(snapshot.accentEmissiveMul);
    buildingView.setAccentEmissiveMul(snapshot.accentEmissiveMul);
    weatherView.setDensity(weatherDensity);
    if (ctx.scene.fog instanceof Fog) weatherView.setFogTint(ctx.scene.fog.color);
    if (snowfall) snowfall.points.visible = activeWeather === 'clear';
  };

  const setMatchAtmosphere = (timeOfDay: TimeOfDay, weather: Weather, animate: boolean): void => {
    const resolved = resolveAtmosphere(selectedMap.atmosphere, timeOfDay, weather);
    const next: AtmosphereSnapshot = {
      atmosphere: resolved.atmosphere,
      accentEmissiveMul: resolved.extras.accentEmissiveMul,
    };
    const fromDensity = weatherDensityCurrent;
    const toDensity = weatherDensityFor(weather);
    activeTimeOfDay = timeOfDay;
    activeWeather = weather;
    settings.timeOfDay = timeOfDay;
    settings.weather = weather;
    weatherView.setWeather(weather);
    if (!animate) {
      atmosphereTransition.snap(next, toDensity, applyAtmosphereLook);
      return;
    }
    atmosphereTransition.start(liveAtmosphereSnapshot, next, fromDensity, toDensity);
  };
  const combatView = new CombatView(hf, isVisibleToPlayer, (id) => sim.byId.get(id), localTeam);
  ctx.scene.add(combatView.group);
  const warmup = prewarmMissileExplosion(ctx.renderer, ctx.camera, ctx.scene);
  if (town) {
    // The city already builds its facade shaders at startup. Let the optional
    // explosion shader warm up alongside the first playable frames.
    void warmup.catch(error => console.warn('Explosion shader warmup failed', error));
  } else {
    await warmup;
  }
  const economyFx = new EconomyFxView(sim, hf, isVisibleToPlayer);
  ctx.scene.add(economyFx.group);
  const audio = new AudioDirector(ctx.camera);
  const unitVoices = new UnitVoiceDirector(audio);
  window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
  window.addEventListener('keydown', () => audio.unlock(), { passive: true });
  audio.installButtonSounds();
  const orderMarkers = new OrderMarkerView(hf);
  // Dev-only handle for performance profiling scripts.
  if (import.meta.env.DEV) Object.assign(window, { __iron: { ctx, sim, hf, unitView, buildingView, combatView, armies } });
  // Local preview of the Code Red alert: with `performance-test=1&stress-bases=26`
  // the first hostile missile army owns a silo, so fire a salvo every 25 s.
  if (!isPublicHost(location.hostname) && params.get('code-red-preview') === '1') {
    window.setInterval(() => {
      const attacker = armies.find((army) => army.economy.doctrine === 'missile-command' && areTeamsHostile(sim, localTeam, army.team));
      if (!attacker) return;
      attacker.economy.credits = Math.max(attacker.economy.credits, 5000);
      attacker.economy.strategicMissileCooldown = 0;
      attacker.economy.emberDroneCooldown = 0;
      const target = localBase.transform;
      launchStrategicMissileAt(sim, attacker.economy, localTeam, target.x + 6, target.z + 4);
      launchEmberDroneAt(sim, attacker.economy, localTeam, target.x - 10, target.z - 8);
    }, 25_000);
  }
  if(workingBasePreview && !(import.meta.env.DEV && params.get('notification-test') === '1')) {
    const panel=document.createElement('div');
    panel.style.cssText='position:fixed;left:12px;top:60px;z-index:30;max-width:280px;padding:12px;background:#0c1d25ee;color:#dff3e8;border:1px solid #729d91;border-radius:8px;font:12px/1.5 system-ui';
    panel.innerHTML='<strong>WORKING BASE · LOCAL TEST</strong><p>Iron Dome intercepts early. Guns defend up close. Watch production doors and helicopter spool-up.</p>';
    if (params.get('defense-upgrade-test') === '1') {
      panel.style.top = '105px';
      panel.innerHTML = '<strong>DEFENSE UPGRADES · LOCAL TEST</strong><p>Select a defense below, then use its upgrade button in Selected force. Three tiers: $100 / $250 / $500.</p>';
    }
    const button=(label:string,action:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.style.cssText='display:block;margin:6px 0;padding:7px;width:100%;cursor:pointer';b.onclick=action;panel.append(b);};
    const focusProducer=(kind:string)=>{
      const e=Array.from(sim.buildingsQuery).find(e=>e.team?.id===localTeam&&e.building?.kind===kind);
      if(e) {
        rig.focusOn(e.transform.x,e.transform.z,{x:e.transform.x-70,z:e.transform.z+90},115,-2);
        if (params.get('defense-upgrade-test') === '1') setSelected(sim, [e], false, localTeam);
      }
    };
    const incoming=(drone:boolean)=>{
      const attacker=armies.find(a=>a.economy.doctrine==='missile-command'&&areTeamsHostile(sim,localTeam,a.team));if(!attacker)return;
      attacker.economy.credits=100000;attacker.economy.strategicMissileCooldown=0;attacker.economy.emberDroneCooldown=0;
      if(drone)launchEmberDroneAt(sim,attacker.economy,localTeam,localBase.transform.x,localBase.transform.z);
      else launchStrategicMissileAt(sim,attacker.economy,localTeam,localBase.transform.x,localBase.transform.z);
    };
    button('View Iron Dome',()=>focusProducer('aa-tower'));
    if (params.get('defense-upgrade-test') === '1') {
      button('Select guard tower', () => focusProducer('guard-tower'));
      button('Select Arrow 3', () => focusProducer('missile-defense'));
      button('Select Phalanx', () => focusProducer('skylance-ciws'));
    }
    button('Send incoming missile',()=>incoming(false));button('Send incoming drone',()=>incoming(true));
    button('Produce Apache',()=>{economy.credits=50000;queueUnit(sim,economy,'vulture');focusProducer('helipad');});
    button('Produce tank + infantry',()=>{economy.credits=50000;queueUnit(sim,economy,'tank');queueUnit(sim,economy,'infantry');focusProducer('factory');});
    if (import.meta.env.DEV && params.get('building-damage-test') === '1') {
      const stages = [0.95, 0.75, 0.5, 0.25, 0.1, 0.05, 1];
      let stage = 0;
      button('Cycle building damage: 95 / 75 / 50 / 25 / 10 / 5 / 100%', () => {
        const hp = stages[stage++ % stages.length];
        for (const e of sim.buildingsQuery) {
          if (e.team?.id !== localTeam || !e.health || !e.building || e.destroyed) continue;
          e.health.current = e.health.max * hp;
          e.building.repair = undefined;
          e.structureDamage ??= createStructureDamage(e);
          e.structureDamage.cells.fill(hp === 1 ? 0 : 255);
          e.structureDamage.version++;
        }
        focusProducer('factory');
      });
    }
    button('Repair damaged facilities',()=>{for(const e of sim.buildingsQuery)if(e.team?.id===localTeam&&e.health&&e.building&&e.building.kind!=='command-yard'){e.health.current=e.health.max*.65;e.building.repair={elapsed:0};}});
    document.body.append(panel);
  }
  ctx.scene.add(orderMarkers.group);
  const fogView = new FogView(playerVision, terrain.chunkGeometries);
  ctx.scene.add(fogView.group);
  if(cinematicWar)fogView.group.visible=false;
  let lastFogTextureTick = -2;
  let lastResourceVisualTick = -1;
  const hud = new Hud(document.body);
  const unitLossFeed = new UnitLossFeed(sim, localTeam, document.body);
  const strategicIntelFeed = new StrategicIntelFeed(localTeam, armyTag, document.body);
  if (import.meta.env.DEV && params.get('loss-feed-test') === '1') installUnitLossTest(sim, localTeam);
  const codeRedAlert = new CodeRedAlert(document.body);
  activeMatchExitGuard?.dispose();
  activeMatchExitGuard = installActiveMatchExitGuard();
  const impactDemoPanel = impactDemoScene ? createImpactMovementDemoPanel() : undefined;
  let sidebar!: Sidebar;
  let selectionBar!: SelectionBar;
  let tacticalPingKind: TacticalPingKind | undefined;
  let strategicMissileTargeting: { enemyTeam: number; radius: number; color: number; weapon: 'missile' | 'ember' } | undefined;
  let networkPaused = false;
  const connectionRecovery = multiplayer ? createConnectionRecovery(
    () => multiplayer.client.retryConnection(),
    () => {
      activeMatchExitGuard?.allowNextUnload();
      window.location.assign(new URL(location.pathname, location.origin).toString());
    },
  ) : undefined;
  let lastNetworkStatus = '';
  const setNetworkStatus = (message: string, bad = false): void => {
    if (multiplayerMode) {
      // Connection state comes from lockstep, never from display text.
      networkPaused = lockstep?.pausedForConnection ?? false;
      const statusKey = `${bad ? 'warning' : 'online'}:${networkPaused ? 'paused' : 'running'}:${message}`;
      if (statusKey === lastNetworkStatus) return;
      lastNetworkStatus = statusKey;
      // The compact recovery widget owns paused connection feedback; avoid a
      // second, centered warning covering the battlefield at the same time.
      if (networkPaused) hud.hideMultiplayerStatus();
      else hud.setMultiplayerStatus(message, bad, false);
      connectionRecovery?.update(message, networkPaused);
    }
    console[bad ? 'warn' : 'info'](`[mp] ${message}`);
  };
  const lockstep = multiplayer
    ? new LockstepRuntime({
        sim,
        hf,
        economies: Object.fromEntries(armies.map((army) => [army.team, army.economy])),
        client: multiplayer.client,
        session: multiplayer.session,
        onStatus: setNetworkStatus,
        onMatchOutcome: (result) => concludeMatch(result),
        onSnapshotRestored: () => {
          for (const army of armies) {
            const restoredBase = commandBaseForTeam(sim, army.team);
            if (restoredBase) army.base = restoredBase;
            army.vision.update(sim);
          }
          localBase = localArmy.base;
          unitView.syncEntities(sim.world.entities);
          fogView.refresh();
          buildingView.update(economy, ctx.camera);
        },
        onTacticalPing: (ping) => {
          sidebar.addTacticalPing(ping);
          hud.showTacticalPing(ping.name || `Commander ${ping.playerIndex}`, ping.kind);
        },
        onRematchStart: () => {
          if (multiplayer) restartMultiplayerMatch(multiplayer.client, multiplayer.session);
        },
        onRoomClosed: (reason) => { if (reason !== 'reconnect-expired') clearActiveMultiplayerMatch(window.sessionStorage); },
      })
    : undefined;
  const canManageArmy = !multiplayerMode || multiplayer.session.player.role !== 'field-officer';
  const playUpgradeConfirmation = (entityIds?: number[]): void => {
    const candidates = entityIds
      ? sim.world.entities.filter((entity) => entityIds.includes(entity.id) && !entity.destroyed)
      : selectedEntities(sim, localTeam).filter((entity) => !entity.destroyed);
    const source = candidates.find((entity) => entity.building?.kind === 'strategic-silo') ?? candidates[0] ?? localBase;
    const x = candidates.length > 1
      ? candidates.reduce((sum, entity) => sum + entity.transform.x, 0) / candidates.length
      : source.transform.x;
    const z = candidates.length > 1
      ? candidates.reduce((sum, entity) => sum + entity.transform.z, 0) / candidates.length
      : source.transform.z;
    audio.playUpgrade(x, z, source.id);
  };
  const commanderOnly = (): void => {
    audio.playUi('error');
    setNetworkStatus('Field Officer role: command and possess units while your Commander manages production.', true);
  };
  if (multiplayerMode) {
    const role = multiplayer.session.player.role === 'field-officer' ? 'Field Officer' : 'Commander';
    setNetworkStatus(`Room ${multiplayer.session.room.code} · army ${localTeam} · ${role} · online`);
  }

  const rig = new RtsCameraRig(ctx.camera, input, hf);
  if (import.meta.env.DEV) Object.assign(window, { __ironRig: rig });
  const openingEnemies=armies.filter(army=>areTeamsHostile(sim,localTeam,army.team)&&!army.base.destroyed);
  // Face the hostile front as a whole so multiple enemy spawns lead the eye
  // into the battlefield, rather than along the nearest edge of the map.
  const openingThreat=openingEnemies.length?{
    x:openingEnemies.reduce((sum,army)=>sum+army.base.transform.x,0)/openingEnemies.length,
    z:openingEnemies.reduce((sum,army)=>sum+army.base.transform.z,0)/openingEnemies.length,
  }:undefined;
  if(townStart){
    // Frame the playable area left of the production drawer.
    const side=mobileTouch?0:Math.min(.5,345/window.innerWidth);
    const offset=side*window.innerWidth/window.innerHeight*95;
    rig.focusOn(offset,46,{x:offset+25,z:200},198,-19);
  } else if (collectorPreviewEntity) {
    rig.focusOn(
      collectorPreviewEntity.transform.x,
      collectorPreviewEntity.transform.z,
      { x: collectorPreviewEntity.transform.x - 12, z: collectorPreviewEntity.transform.z + 18 },
      28,
    );
  } else if (impactDemoScene) {
    const lead = impactDemoScene.tanks[1] ?? impactDemoScene.tanks[0] ?? impactDemoScene.units[0];
    impactDemoFollow = lead;
    // Front-quarter view so left and right flank missiles both cross the frame.
    rig.focusOn(
      lead.transform.x,
      lead.transform.z,
      {
        x: lead.transform.x - impactDemoScene.forward.x * 24 + impactDemoScene.right.x * 10,
        z: lead.transform.z - impactDemoScene.forward.z * 24 + impactDemoScene.right.z * 10,
      },
      32,
      -10,
    );
  } else if (cinematicScene) {
    applyCinematicCamera(rig, cinematicScene, cinematicShot === 'air' ? 'overview' : cinematicShot);
  } else if (durabilityScene) {
    rig.focusOn(
      durabilityScene.focus.x,
      durabilityScene.focus.z,
      {
        x: durabilityScene.focus.x - durabilityScene.forward.x * 112 + durabilityScene.right.x * 88,
        z: durabilityScene.focus.z - durabilityScene.forward.z * 112 + durabilityScene.right.z * 88,
      },
      138,
      -6,
    );
  } else if (smokePreviewStage) {
    rig.focusOn(
      smokePreviewStage.focus.x,
      smokePreviewStage.focus.z,
      {
        x: smokePreviewStage.focus.x - smokePreviewStage.forward.x * 78 + smokePreviewStage.right.x * 8,
        z: smokePreviewStage.focus.z - smokePreviewStage.forward.z * 78 + smokePreviewStage.right.z * 8,
      },
      64,
      -12,
    );
  } else if (wallPerformanceStage) {
    const { focus } = wallPerformanceStage;
    rig.focusOn(focus.x, focus.z, { x: focus.x - 100, z: focus.z - 150 }, 650, -6);
  } else if (coordinationStage) {
    const { focus, forward } = coordinationStage;
    rig.focusOn(focus.x, focus.z, { x: focus.x - forward.x * 140, z: focus.z - forward.z * 140 }, 250, -6);
  } else if (previewAircraft) {
    rig.focusOn(0, 0, { x: -60, z: -90 }, 105, -6);
  } else if (aircraftRouteTest) rig.focusOn(routeStage.x, routeStage.z, { x: routeStage.x - 110, z: routeStage.z - 150 }, 190, -6);
  else if (lineupStart && import.meta.env.DEV && params.get('unit-model-trial')==='1' && lineupUnits.length) {
    const x=lineupUnits.reduce((sum,e)=>sum+e.transform.x,0)/lineupUnits.length;
    const z=lineupUnits.reduce((sum,e)=>sum+e.transform.z,0)/lineupUnits.length;
    rig.focusOn(x,z,{x:x+80,z:z+115},115,-6);
  } else if (lineupStart && (economy.doctrine === 'drone-network' || economy.doctrine === 'expeditionary-force') && lineupUnits.length) {
    const x = lineupUnits.reduce((sum,e)=>sum+e.transform.x,0)/lineupUnits.length;
    const z = lineupUnits.reduce((sum,e)=>sum+e.transform.z,0)/lineupUnits.length;
    rig.focusOn(x,z,{x:x-55,z:z+120},140,-6);
  } else if (lineupStart) rig.jumpTo(localBase.transform.x + 26, localBase.transform.z + 12);
  else {
    rig.jumpToOpeningView(
      localBase.transform.x,
      localBase.transform.z,
      openingThreat,
      localTeam,
    );
  }
  if (missileDoctrinePreview) {
    window.setTimeout(() => {
      const focusBuilding = buildings(sim, localTeam).find((entity) => entity.building?.kind === 'strategic-silo')
        ?? buildings(sim, localTeam).find((entity) => entity.building?.kind === 'intelligence-center');
      if (!focusBuilding) return;
      const focusX = focusBuilding.transform.x;
      const focusZ = focusBuilding.transform.z;
      rig.focusOn(focusX, focusZ, { x: focusX + 54, z: focusZ + 66 }, 72);
    }, 140);
  }
  const tacticalPing = {
    isActive: () => tacticalPingKind !== undefined,
    confirm: (x: number, z: number) => {
      if (tacticalPingKind && lockstep) lockstep.sendTacticalPing(tacticalPingKind, x, z);
      tacticalPingKind = undefined;
      sidebar.setTacticalPing();
    },
    cancel: () => {
      tacticalPingKind = undefined;
      sidebar.setTacticalPing();
    },
  };
  const controller = new RtsController(
    ctx.renderer.domElement,
    input,
    ctx.camera,
    hf,
    sim,
    unitView,
    {
      isPlacing: () => economy.placement !== undefined || strategicMissileTargeting !== undefined,
      preview: (x, z) => {
        if (strategicMissileTargeting) {
          const radius = strategicMissileTargeting.weapon === 'missile'
            ? strategicAccuracy(strategicMissileAccuracyLevel(economy)).radius
            : emberScatterRadius();
          const maximumRadius = strategicMissileTargeting.weapon === 'missile'
            ? strategicAccuracy(0).radius
            : emberScatterRadius();
          strategicMissileTargeting.radius = radius;
          orderMarkers.showStrategicAreaTarget(
            x,
            z,
            radius,
            strategicMissileTargeting.color,
            maximumRadius > 0 ? radius / maximumRadius : 0,
          );
          return;
        }
        if (economy.selectedStructure) economy.placement = updatePlacement(sim, hf, economy.selectedStructure, x, z, economy.team, economy);
      },
      confirm: (x, z) => {
        if (strategicMissileTargeting) {
          const targeting = strategicMissileTargeting;
          const issued = lockstep
            ? lockstep.issue({ type: 'launch-strategic', weapon: targeting.weapon, enemyTeam: targeting.enemyTeam, x, z })
            : undefined;
          const result = lockstep
            ? { ok: issued === true, reason: issued ? '' : 'Launch command rejected' }
            : targeting.weapon === 'ember'
              ? launchEmberDroneAt(sim, economy, targeting.enemyTeam, x, z)
              : launchStrategicMissileAt(sim, economy, targeting.enemyTeam, x, z);
          if (result.ok) {
            strategicMissileTargeting = undefined;
            orderMarkers.clearStrategicAreaTarget();
            ctx.renderer.domElement.style.cursor = '';
            audio.playUi('order');
            sidebar.finishStrategicTargeting(targeting.weapon === 'ember'
              ? 'SHAHED AWAY · IMPACT POINT CONFIRMED'
              : 'MISSILE AWAY · IMPACT POINT CONFIRMED');
          } else {
            audio.playUi('error');
            sidebar.notify(result.reason.toUpperCase());
          }
          return;
        }
        if (!economy.selectedStructure) return;
        if (lockstep) {
          const kind = economy.selectedStructure;
          const placement = updatePlacement(sim, hf, kind, x, z, economy.team, economy);
          economy.placement = placement;
          if (!placement.valid) {
            controller.showFeedback(placement.reason || 'Cannot build here');
            audio.playUi('error');
            return;
          }
          audio.playConstruction(x, z, kind === 'wall' ? 'wall' : 'structure');
          lockstep.issue({ type: 'place-structure', kind, x, z });
          return;
        }
        const placement = updatePlacement(sim, hf, economy.selectedStructure, x, z, economy.team, economy);
        const placed = placeStructure(sim, hf, economy, placement);
        if (placed) {
          audio.playConstruction(placed.transform.x, placed.transform.z, economy.selectedStructure === 'wall' ? 'wall' : 'structure');
          economy.selectedStructure = undefined;
          economy.placement = undefined;
        } else {
          audio.playUi('error');
          economy.placement = placement;
          controller.showFeedback(placement.reason || 'Structure is not ready to place');
        }
      },
      cancel: () => {
        if (strategicMissileTargeting) {
          strategicMissileTargeting = undefined;
          orderMarkers.clearStrategicAreaTarget();
          ctx.renderer.domElement.style.cursor = '';
          sidebar.finishStrategicTargeting('MISSILE TARGETING CANCELLED');
          audio.playUi('cancel');
          return;
        }
        economy.selectedStructure = undefined;
        economy.placement = undefined;
        audio.playUi('cancel');
      },
    },
    buildingView,
    {
      showOrder: (x, z, kind, count) => {
        orderMarkers.clearRoute();
        orderMarkers.push(x, z, kind);
        controller.confirmOrder(kind, count);
        audio.playUi(kind === 'attack' ? 'build' : 'order');
        if (kind === 'attack' || kind === 'attack-move') unitVoices.acknowledge(selectedEntities(sim, localTeam), 'attack');
        else if (kind === 'move' || kind === 'fast-move') unitVoices.acknowledge(selectedEntities(sim, localTeam), 'move');
      },
      inspectObjectiveAtScreen: (x,y) => objectiveView.inspectAtScreen(ctx.camera,x,y,window.innerWidth,window.innerHeight),
      selectionChanged: (entities) => { selectionBar?.inspectObjective(); unitVoices.acknowledge(entities, 'selected'); },
      focusGroup: (x, z) => rig.jumpTo(x, z),
      showTargetHover: (target) => orderMarkers.showTargetHover(target),
      clearTargetHover: () => orderMarkers.clearTargetHover(),
      clearRoute: () => orderMarkers.clearRoute(),
      inspectHover: (target) => buildingView.setHovered(target),
      unitHover: (target) => selectionBar?.setHoveredUnit(target),
      tryRally: (x, z) => {
        const selected = selectedEntities(sim, localTeam);
        if (selected.length !== 1) return false;
        const rally = setProducerRally(sim, economy, selected[0], x, z);
        if (!rally) return false;
        orderMarkers.push(rally.x, rally.z, 'rally');
        audio.playUi('order');
        return true;
      },
    },
    localTeam,
    lockstep
      ? {
          move: (ids, x, z, attackMove, faceYaw, formationSpread, sprint) =>
            lockstep.issue({ type: 'move', ids, x, z, attackMove, faceYaw, formationSpread, sprint }),
          attack: (ids, targetId) => lockstep.issue({ type: 'attack', ids, targetId }),
          attackGround: (ids, x, z) => lockstep.issue({ type: 'ground-fire', ids, x, z }),
          harvest: (ids, x, z) => {
            const node = sim.resourceNodes.find((candidate) => Math.hypot(candidate.x - x, candidate.z - z) <= candidate.radius + 4 && candidate.remaining > 0);
            return node ? lockstep.issue({ type: 'harvest', ids, x, z }) : false;
          },
          returnHarvesters: (ids, x, z) => {
            const refinery = buildings(sim, localTeam).find(
              (entity) =>
                entity.building?.kind === 'refinery' &&
                entity.building.complete &&
                !entity.destroyed &&
                Math.hypot(entity.transform.x - x, entity.transform.z - z) <= (entity.collider?.radius ?? 8) + 10,
            );
            return refinery ? lockstep.issue({ type: 'return-harvesters', ids, x, z }) : false;
          },
          altitude: (ids, delta) => lockstep.issue({ type: 'aircraft-altitude', ids, delta }),
          stop: (ids) => lockstep.issue({ type: 'stop', ids }),
          rally: (producerId, x, z) => {
            orderMarkers.push(x, z, 'rally');
            audio.playUi('order');
            return lockstep.issue({ type: 'rally', producerId, x, z });
          },
        }
      : undefined,
    tacticalPing,
    (entity) => {
      if (!canManageArmy) return;
      if (lockstep) lockstep.issue({ type: 'repair-building', id: entity.id });
      else startBuildingRepair(sim, economy, entity.id);
    },
    (ids, start, event) => quickTactic.open(ids, { start, event }),
  );
  sidebar = new Sidebar(sim, hf, economy, playerVision, {
    buildStructure: (kind) => {
      if (!canManageArmy) return commanderOnly();
      if (isStructureReady(economy, kind)) {
        const start = initialPlacementPoint(sim, hf, economy, localBase, kind);
        enterReadyStructurePlacement(sim, hf, economy, start.x, start.z, kind);
        audio.playUi('select');
        return;
      }
      audio.playUi('build');
      if (lockstep) lockstep.issue({ type: 'start-structure', kind });
      else startStructureBuild(sim, economy, kind);
    },
    cancelStructure: (kind) => {
      if (!canManageArmy) return commanderOnly();
      audio.playUi('cancel');
      if (lockstep) lockstep.issue({ type: 'cancel-structure', kind });
      else cancelStructureBuild(sim, economy, kind);
    },
    queueUnit: (kind, producer) => {
      if (!canManageArmy) return commanderOnly();
      audio.playUi('build');
      if (lockstep) lockstep.issue({ type: 'queue-unit', kind, producerId: producer?.id });
      else queueUnit(sim, economy, kind, producer);
    },
    cancelUnit: (kind, producer) => {
      if (!canManageArmy) return commanderOnly();
      audio.playUi('cancel');
      if (lockstep) lockstep.issue({ type: 'cancel-unit', kind, producerId: producer?.id });
      else cancelUnitQueue(sim, economy, kind, producer);
    },
    setPrimaryProducer: (producer) => {
      if (!canManageArmy) return commanderOnly();
      audio.playUi('select');
      if (lockstep && producer.id !== undefined) lockstep.issue({ type: 'primary-producer', producerId: producer.id });
      else setPrimaryProducer(economy, producer);
    },
    beginTacticalPing: lockstep
      ? (kind) => {
          tacticalPingKind = kind;
        }
      : undefined,
    focusMap: (x, z) => {
      rig.jumpTo(x, z);
    },
    orderMap: (x, z, attackGround) => attackGround ? controller.attackGroundAt(x, z) : controller.orderSelectedTo(x, z),
    radarYaw: () => rig.yawRadians,
    radarViewport: () => rig.getGroundViewportFootprint(),
    upgradeStrategicAccuracy: () => {
      const upgraded = upgradeStrategicAccuracy(sim, economy);
      if (upgraded) playUpgradeConfirmation();
      return upgraded;
    },
    upgradeStrategicMissile: () => {
      const upgraded = upgradeStrategicMissile(sim, economy);
      if (upgraded) playUpgradeConfirmation();
      return upgraded;
    },
    beginStrategicTargeting: (enemyTeam, color) => {
      const readiness = strategicLaunchReadiness(sim, economy);
      if (!readiness.ready) return { ok: false, reason: readiness.reason };
      const accuracy = strategicAccuracy(strategicMissileAccuracyLevel(economy));
      strategicMissileTargeting = { enemyTeam, radius: accuracy.radius, color, weapon: 'missile' };
      ctx.renderer.domElement.style.cursor = 'crosshair';
      audio.playUi('select');
      return { ok: true, reason: '' };
    },
    beginEmberTargeting: (enemyTeam, color) => {
      const readiness = emberLaunchReadiness(sim, economy);
      if (!readiness.ready) return { ok: false, reason: readiness.reason };
      strategicMissileTargeting = { enemyTeam, radius: emberScatterRadius(), color, weapon: 'ember' };
      ctx.renderer.domElement.style.cursor = 'crosshair';
      audio.playUi('select');
      return { ok: true, reason: '' };
    },
    cancelStrategicTargeting: () => {
      strategicMissileTargeting = undefined;
      orderMarkers.clearStrategicAreaTarget();
      ctx.renderer.domElement.style.cursor = '';
    },
  });
  objectiveView.onInspect = site => selectionBar?.inspectObjective(site, () => isVisibleToPlayer(site.transform.x,site.transform.z) || (site.team !== undefined && !areTeamsHostile(sim,localTeam,site.team.id)));
  selectionBar = new SelectionBar(sim, {
    deployArtillery:(units,deploy)=>{
      if (lockstep) lockstep.issue({type:'artillery-deploy',ids:units.map(unit=>unit.id),deploy});
      else for (const unit of units) setArtilleryDeployment(unit,deploy);
    },
    selectEntities: (entities) => {
      selectionBar?.inspectObjective();
      audio.playUi('select');
      const available = entities.filter((entity) => !entity.destroyed && sim.world.has(entity));
      setSelected(sim, available, false, localTeam);
      unitVoices.acknowledge(available, 'selected');
    },
    credits: () => economy.credits,
    upgradeDefense: (entity) => {
      if (!canManageArmy) { commanderOnly(); return { ok: false, reason: 'Commander manages shared upgrades' }; }
      if (lockstep) {
        const ok = lockstep.issue({ type: 'upgrade-defense', id: entity.id, expectedLevel: defenseLevel(entity) });
        return { ok, reason: ok ? 'Defense upgrade queued' : 'Upgrade unavailable' };
      }
      const result = purchaseDefenseUpgrade(sim, economy, entity.id, defenseLevel(entity));
      sidebar.notify(result.reason);
      return result;
    },
    purchaseUpgrade: (ids, upgradeId) => {
      if (!canManageArmy) {
        commanderOnly();
        return { ok: false, reason: 'Commander manages shared upgrades', upgraded: 0, cost: 0 };
      }
      if (lockstep) {
        lockstep.issue({ type: 'upgrade-units', ids, upgradeId });
        playUpgradeConfirmation(ids);
        return { ok: true, reason: 'Upgrade order queued', upgraded: ids.length, cost: 0 };
      }
      const result = purchaseUnitUpgrade(sim, economy, ids, upgradeId, localTeam);
      if (result.ok) playUpgradeConfirmation(ids);
      else audio.playUi('error');
      return result;
    },
    setAggressive: (entities, enabled) => {
      audio.playUi('select');
      if (lockstep) lockstep.issue({ type: 'set-aggressive', ids: entities.map((unit) => unit.id), enabled });
      else setAggressiveMode(entities, enabled);
    },
    setFormation: (entities, preset) => {
      if (lockstep) lockstep.issue({ type: 'set-formation', ids: entities.map((unit) => unit.id), preset, facing: rig.yawRadians + Math.PI });
      else setFormationPreset(sim, entities, preset, rig.yawRadians + Math.PI);
    },
    openQuickTactic: entities => quickTactic.open(entities.map(entity => entity.id)),
    openTacticPlanner: (entities, profile) => {
      audio.playUi('select');
      tacticPlanner.open(entities, profile);
    },
    strategic: {
      economy,
      upgradeAccuracy: () => {
        if (!canManageArmy) {
          commanderOnly();
          return false;
        }
        const upgraded = lockstep ? lockstep.issue({ type: 'upgrade-strategic', upgrade: 'accuracy' }) : upgradeStrategicAccuracy(sim, economy);
        if (upgraded) playUpgradeConfirmation();
        else audio.playUi('error');
        return upgraded;
      },
      upgradeWarhead: () => {
        if (!canManageArmy) {
          commanderOnly();
          return false;
        }
        const upgraded = lockstep ? lockstep.issue({ type: 'upgrade-strategic', upgrade: 'warhead' }) : upgradeStrategicMissile(sim, economy);
        if (upgraded) playUpgradeConfirmation();
        else audio.playUi('error');
        return upgraded;
      },
      upgradeEmberQuantity: () => {
        if (!canManageArmy) {
          commanderOnly();
          return false;
        }
        const upgraded = lockstep
          ? lockstep.issue({ type: 'upgrade-strategic', upgrade: 'ember-quantity' })
          : upgradeEmberDroneQuantity(sim, economy);
        if (upgraded) playUpgradeConfirmation();
        else audio.playUi('error');
        return upgraded;
      },
      upgradeEmberWarhead: () => {
        if (!canManageArmy) {
          commanderOnly();
          return false;
        }
        const upgraded = lockstep
          ? lockstep.issue({ type: 'upgrade-strategic', upgrade: 'ember-warhead' })
          : upgradeEmberDroneWarhead(sim, economy);
        if (upgraded) playUpgradeConfirmation();
        else audio.playUi('error');
        return upgraded;
      },
      beginTargeting: (weapon, enemyTeam, color) => {
        const readiness = weapon === 'missile' ? strategicLaunchReadiness(sim, economy) : emberLaunchReadiness(sim, economy);
        if (!readiness.ready) {
          audio.playUi('error');
          sidebar.notify(readiness.reason.toUpperCase());
          return { ok: false, reason: readiness.reason };
        }
        strategicMissileTargeting = {
          enemyTeam,
          radius: weapon === 'missile' ? strategicAccuracy(strategicMissileAccuracyLevel(economy)).radius : emberScatterRadius(),
          color,
          weapon,
        };
        ctx.renderer.domElement.style.cursor = 'crosshair';
        audio.playUi('select');
        return { ok: true, reason: '' };
      },
      cancelTargeting: () => {
        strategicMissileTargeting = undefined;
        orderMarkers.clearStrategicAreaTarget();
        ctx.renderer.domElement.style.cursor = '';
        audio.playUi('cancel');
      },
      activeTargeting: () => strategicMissileTargeting?.weapon,
    },
  }, localTeam, ctx.camera, hf);
  const executeTactic = (payload: TacticExecutePayload) => {
    controller.setEnabled(true);
    const requested = payload.entityIds
      .map((id) => entityById(sim, id))
      .filter((entity): entity is Entity => !!entity && !entity.destroyed && entity.team?.id === localTeam);
    const units = controller.filterMoveRecipients(requested, payload.waypoints);
    if (!units.length) { audio.playUi('error'); return; }
    const unitKinds = summarizeUnitKinds(
      units.map((entity) => unitKindForUpgrade(entity) ?? entity.selectable?.type ?? 'unit'),
    );
    const feature = {
      unitCount: units.length,
      selectionCount: payload.selectionCount,
      unitKinds,
      waypointCount: payload.waypoints.length,
      pathLengthApprox: approximatePathLength(payload.waypoints),
      endAction: payload.endAction.kind,
      plannerDurationMs: payload.plannerDurationMs,
      subsetOfSelection: units.length < payload.selectionCount,
      highSpeed: payload.highSpeed,
    };
    const issued = lockstep
      ? lockstep.issue({
          type: 'tactic',
          ids: units.map((entity) => entity.id),
          waypoints: payload.waypoints,
          endAction: payload.endAction.kind,
          endTargetId: payload.endAction.kind === 'attack' ? payload.endAction.targetId : undefined,
          sprint: payload.highSpeed,
          variation: payload.variation,
          targetPriorities: payload.targetPriorities,
        })
      : issueTacticOrder(sim, units, payload.waypoints, payload.endAction, payload.highSpeed, payload.variation, payload.targetPriorities);
    if (!issued) {
      audio.playUi('error');
      controller.showFeedback('PATH NOT ACCEPTED · TRY ANOTHER ROUTE');
      return;
    }
    controller.showFeedback(`PATH ORDER SENT · ${units.length} ${units.length === 1 ? 'UNIT' : 'UNITS'} · ${payload.waypoints.length} WAYPOINTS`);
    orderMarkers.showRoute(payload.waypoints);
    sendTelemetryEvent('tactic-execute', matchTelemetryMetadata(), feature);
    audio.playUi('order');
    unitVoices.acknowledge(units, 'tactic');
    const last = payload.waypoints[payload.waypoints.length - 1];
    orderMarkers.push(
      last.x,
      last.z,
      payload.endAction.kind === 'hold' ? 'move' : payload.endAction.kind === 'attack-move' || payload.endAction.kind === 'attack-through' ? 'attack-move' : 'attack',
    );
  };
  const quickTactic = new QuickTactic(ctx.camera, hf, active => {
    controller.setEnabled(!active);
    input.resetTransientInputs();
  }, executeTactic);
  const tacticPlanner = new TacticPlanner(
    sim,
    localTeam,
    {
      heightfield: hf,
      mapId: settings.mapId,
      mapSize: settings.mapSize,
      seed: settings.seed,
      oreAmount: settings.oreAmount,
      terrainRelief: settings.terrainRelief,
      terrainLayout: settings.terrainLayout,
      localAnchor: { x: localBase.transform.x, z: localBase.transform.z },
      isVisible: (x, z, entity) => entity ? playerVision.isEntityVisible(entity,sim.tick) : playerVision.isVisibleWorld(x, z),
    },
    {
      onOpen: () => {
        controller.setEnabled(false);
        sendTelemetryEvent('tactic-open', matchTelemetryMetadata(), {
          selectionCount: selectedEntities(sim, localTeam).filter((entity) => entity.mover && !entity.building && !entity.harvester).length,
        });
      },
      onCancel: ({ plannerDurationMs, selectionCount }) => {
        controller.setEnabled(true);
        sendTelemetryEvent('tactic-cancel', matchTelemetryMetadata(), { plannerDurationMs, selectionCount });
      },
      onExecute: executeTactic,
    },
  );
  const durabilityPanel = durabilityPreview && durabilityScene
    ? createDurabilityPreviewPanel(durabilityScene, sim, localTeam, (target) => {
        rig.focusOn(
          target.transform.x,
          target.transform.z,
          {
            x: target.transform.x - durabilityScene.forward.x * 54 + durabilityScene.right.x * 35,
            z: target.transform.z - durabilityScene.forward.z * 54 + durabilityScene.right.z * 35,
          },
          64,
          -10,
        );
      })
    : undefined;
  const destructionPanel = destructionPreview && durabilityScene
    ? createDestructionPreviewPanel(durabilityScene, {
        attack: (units, target) => issueAttackOrder(sim, units, target),
        select: (units) => setSelected(sim, units, false, localTeam),
        focus: (target) => {
          rig.focusOn(
            target.transform.x,
            target.transform.z,
            {
              x: target.transform.x - durabilityScene.forward.x * 48 + durabilityScene.right.x * 28,
              z: target.transform.z - durabilityScene.forward.z * 48 + durabilityScene.right.z * 28,
            },
            58,
            -12,
          );
        },
      })
    : undefined;
  let gameSpeed: 1 | 2 | 3 = 1;
  let uiPaused = false;
  const setUiPaused = (paused: boolean): void => {
    uiPaused = paused;
    input.resetTransientInputs();
  };
  configureHowToPlayLifecycle({
    onOpen: () => setUiPaused(true),
    onClose: () => setUiPaused(false),
  });
  createGameMenu(settings, {
    setPaused: setUiPaused,
    gameSpeed: multiplayerMode ? undefined : {
      get: () => gameSpeed,
      set: (speed) => { gameSpeed = speed; },
    },
    onAtmosphereChange: (timeOfDay, weather) => setMatchAtmosphere(timeOfDay, weather, true),
    snapshot: matchSnapshot,
    save:
      multiplayerMode || flightPreview
        ? undefined
        : () => {
            const stored: StoredMatchSave = {
              savedAt: Date.now(),
              settings,
              state: serializeMatchState(sim, armies.map((army) => army.economy)),
            };
            window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(stored));
            return stored;
          },
    load: multiplayerMode || flightPreview ? undefined : requestLoadStoredMatch,
    forfeit: multiplayerMode
      ? () => {
          activeMatchExitGuard?.complete();
          multiplayer.client.forfeit(multiplayer.session.room.code, multiplayer.session.player.id);
          setNetworkStatus('You forfeited the match', true);
          concludeMatch('defeat');
        }
      : undefined,
    reconnect: multiplayerMode
      ? () => {
          activeMatchExitGuard?.allowNextUnload();
          window.location.reload();
        }
      : undefined,
  });
  let mobileControls: MobileGameControls | undefined;
  if (!ctx.camera.parent) ctx.scene.add(ctx.camera);
  const firstPerson = new FirstPersonController(
    ctx.renderer.domElement,
    ctx.camera,
    input,
    hf,
    sim,
    {
      onEnter: () => {
        controller.setEnabled(false);
        unitView.setHiddenEntity(undefined);
        buildingView.setHiddenEntity(firstPerson.fortress ? firstPerson.possessedEntity : undefined);
        unitView.setSelectionOverlayVisible(false);
        sidebar.setFirstPerson(true);
        selectionBar.setVisible(false);
        hud.setFirstPerson(true, firstPerson.fortress, firstPerson.possessedEntity);
      },
      onPossessedChange: (entity) => hud.setFirstPerson(true, isFortressTower(entity), entity),
      prepareExitPose: (entity, aimYaw) => rig.focusOnHeading(entity.transform.x, entity.transform.z, aimYaw),
      onExit: () => {
        controller.setEnabled(true);
        unitView.setHiddenEntity(undefined);
        buildingView.setHiddenEntity(undefined);
        unitView.setSelectionOverlayVisible(true);
        sidebar.setFirstPerson(false);
        selectionBar.setVisible(true);
        hud.setFirstPerson(false);
      },
      onHitFeedback: (force) => hud.flashReticle(force),
      canEnter: (entity) => lockstep?.canPossess(entity.id) ?? true,
      onEnterDenied: () => setNetworkStatus('That unit is currently controlled by your teammate.', true),
    },
    localTeam,
    lockstep
      ? {
          control: (command) => lockstep.issue({ type: 'possess-input', ...command }),
          fire: (command) => lockstep.issue({ type: 'possess-fire', ...command }),
          follow: (command) => lockstep.issue({ type: 'possess-follow', ...command }),
          release: (id) => lockstep.issue({ type: 'possess-release', id }),
          artillery:(id,deploy)=>lockstep.issue({type:'artillery-deploy',ids:[id],deploy}),
        }
      : undefined,
    isVisibleToPlayer,
  );
  if(terrainTrials.length){
    const panel=document.createElement('div');panel.dataset.terrainTrial='';
    panel.style.cssText='position:fixed;top:112px;left:14px;width:260px;padding:14px;background:rgba(9,24,20,.94);border:1px solid #85c8ab;border-radius:8px;color:#e4eee7;z-index:15;font:12px/1.5 sans-serif';
    const title=document.createElement('strong');title.textContent='TERRAIN FIELD TEST';panel.append(title);
    const controls=document.createElement('div');controls.style.cssText='display:flex;gap:6px;margin:10px 0';panel.append(controls);
    const description=document.createElement('p');description.style.margin='0';panel.append(description);
    for(const trial of terrainTrials){const button=document.createElement('button');button.textContent=trial.label;button.style.cssText='padding:6px;border:1px solid #648e7d;border-radius:4px;background:#173c2d;color:#e4eee7;cursor:pointer';
      button.onclick=()=>{description.textContent=trial.description;setSelected(sim,trial.units.filter(u=>u.team?.id===localTeam),false,localTeam);rig.focusOn(trial.point.x,trial.point.z,{x:trial.point.x-85,z:trial.point.z-110},150,-6);};controls.append(button);
    }
    document.body.append(panel);(controls.firstElementChild as HTMLButtonElement)?.click();
  }
  if (weaponsLab) createWeaponsLabPanel(lineupUnits, sim, localTeam, rig);
  if (mobileTouch) {
    mobileControls = new MobileGameControls(input, sidebar, {
      enterFirstPerson: () => firstPerson.enter(selectedEntities(sim, localTeam)),
      exitFirstPerson: () => firstPerson.exit(),
      cyclePossessed: () => firstPerson.cyclePossessed(1),
      firePrimary: () => firstPerson.firePrimary(),
      fireSecondary: () => firstPerson.fireSecondary(),
      useSpecial: () => firstPerson.useSpecialAbility(),
      beginTargetScan: () => firstPerson.beginTargetScan(),
      endTargetScan: () => firstPerson.endTargetScan(),
    });
  }
  input.onKeyDown('KeyV', () => {
    if (firstPerson.active) firstPerson.exit();
    else firstPerson.enter(selectedEntities(sim, localTeam));
  });
  input.onKeyDown('Tab', () => {
    firstPerson.cyclePossessed(1);
  });
  input.onKeyDown('KeyF', () => {
    firstPerson.useSpecialAbility();
  });
  input.onKeyDown('KeyT', () => {
    firstPerson.beginTargetScan();
  });
  input.onKeyUp('KeyT', () => {
    firstPerson.endTargetScan();
  });
  input.onKeyDown('Escape', () => {
    if (firstPerson.active) firstPerson.exit();
  });
  input.onKeyDown('F3', () => water.setDebugOverlay(terrain.toggleWalkOverlay()));
  input.onKeyDown('F4', () => (fogView.group.visible = !fogView.group.visible));
  input.onKeyDown('F1', () => {
    openHowToPlay();
  });
  input.onKeyDown('F2', () => hud.toggleInfo());
  input.onKeyDown('KeyM', () => {
    audio.unlock();
    const muted = audio.toggleMuted();
    console.info(`[audio] ${muted ? 'muted' : 'unmuted'}`);
  });

  let outcome: 'victory' | 'defeat' | undefined;
  let matchTelemetry: MatchTelemetry | undefined;
  /**
   * Ends the match once, from any cause. Building counts are the usual trigger, but a
   * forfeit ends a match without destroying anything, and used to leave the player
   * with a status line and no debrief at all.
   */
  const concludeMatch = (result: 'victory' | 'defeat'): void => {
    if (durabilityPreview || destructionPreview || debriefPreview || outcome) return;
    outcome = result;
    {
      activeMatchExitGuard?.complete();
      if (multiplayerMode) clearActiveMultiplayerMatch(window.sessionStorage);
      matchTelemetry?.end();
      const snapshot = matchSnapshot();
      recordMatchHistory({
        playedAt: Date.now(),
        outcome,
        mapId: settings.mapId,
        seed: settings.seed,
        duration: snapshot.elapsedSeconds,
        multiplayer: multiplayerMode,
      });
      showOutcomeBanner(
        outcome,
        settings,
        snapshot,
        multiplayer && lockstep ? () => lockstep.requestRematch() : undefined,
      );
    }
  };
  const checkOutcome = (): void => {
    if (durabilityPreview || destructionPreview || debriefPreview || outcome || sim.tick < 60) return;
    if (storyState) {
      if (storyState.phase === 'victory' || storyState.phase === 'defeat') concludeMatch(storyState.phase);
      return;
    }
    const alive = (team: number) => buildings(sim, team).filter((entity) => !entity.destroyed).length;
    const hostileTeams = teams.filter((team) => areTeamsHostile(sim, localTeam, team));
    if (isVictoryFromHostileBuildingCounts(hostileTeams.map(alive))) concludeMatch('victory');
    else if (alive(localTeam) === 0) concludeMatch('defeat');
  };
  if (multiplayer) rememberActiveMultiplayerMatch(window.sessionStorage, {
    server:multiplayer.client.baseUrl, roomCode:multiplayer.session.room.code,
    playerId:multiplayer.session.player.id, room:multiplayer.session.room,
  });
  lockstep?.connect();
  window.addEventListener('beforeunload', () => lockstep?.disconnect(), { once: true });

  const scaleMetrics= params.get('scale-metrics')==='1' && !isPublicHost(location.hostname) ? document.createElement('div') : undefined;
  if(scaleMetrics){scaleMetrics.style.cssText='position:fixed;top:110px;left:14px;z-index:25;padding:10px 12px;border:1px solid #729c88;border-radius:6px;background:rgba(8,20,15,.92);color:#c6e8d6;font:12px/1.5 monospace;white-space:pre;pointer-events:none';document.body.append(scaleMetrics);}
  const deterrenceDebug=deterrencePreview?document.createElement('details'):undefined;
  let deterrenceDebugTick=-999;
  if(deterrenceDebug){
    deterrenceDebug.style.cssText='position:fixed;top:110px;left:12px;z-index:25;max-width:290px;padding:8px 10px;border:1px solid #729c88;border-radius:6px;background:#0c1918ed;color:#c6e8d6;font:11px/1.5 monospace';
    const summary=document.createElement('summary');summary.textContent='AI deterrence · local test';deterrenceDebug.append(summary,document.createElement('pre'));document.body.append(deterrenceDebug);
  }
  let fps = 60;
  let simTicks = 0;
  let simHz = SIM_HZ;
  let lastSimSample = performance.now();
  let lastUiRefreshTick = -999;
  let lastContactVisualTick = sim.tick;
  let renderFrame = 0;
  let deferredEffectDt = 0;
  const fallbackMatchId = `${multiplayerMode ? `mp-${multiplayer!.session.room.code}` : 'sp'}-${secureRandomUuid()}`;
  const matchTelemetryMetadata = (): FeedbackMatchMetadata => {
    const room = multiplayer?.session.room;
    const player = room?.players.find((candidate) => candidate.id === multiplayer?.session.player.id) ?? multiplayer?.session.player;
    return {
      matchId: room?.matchId ?? fallbackMatchId,
      status: outcome ?? 'ongoing',
      multiplayer: multiplayerMode,
      roomCode: room?.code,
      mapId: settings.mapId,
      mapSize: settings.mapSize,
      seed: settings.seed,
      playerName: player?.name,
      playerTeam: localTeam,
      playerSide: settings.armySides[localTeam - 1] ?? localTeam,
      elapsedSeconds: Math.max(0, Math.round((sim.tick / SIM_HZ) * 10) / 10),
      fps: Math.max(0, Math.round(fps * 10) / 10),
      pingMs: player?.pingMs,
      quality: ctx.visualQualityLabel,
      renderScale: Math.round(ctx.renderScale * 100) / 100,
      engine: player?.engine,
      buildVersion: import.meta.env.VITE_APP_VERSION ?? '0.1.0',
    };
  };
  matchTelemetry = trackMatchTelemetry(matchTelemetryMetadata, () => summarizeCombatRankShares(sim.world.entities, localTeam));
  const firstContactGate = new FirstContactGate();
  const baseUnderAttackGate = new BaseUnderAttackGate();
  const missionComms = new MissionComms();
  const campaignHud = storyState ? new CampaignHud(sim,storyState,economy,index=>{
    const target=index<0?localBase:sim.byId.get(storyState.targetIds[index]);
    if(target){rig.focusOn(target.transform.x,target.transform.z,{x:target.transform.x-100,z:target.transform.z-140},180,-6);if(index>=0)orderMarkers.push(target.transform.x,target.transform.z,'attack');}
  },()=>sidebar.setCampaignDefensePrompt(true,true)) : undefined;
  if (import.meta.env.DEV && params.get('notification-test') === '1') {
    const panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;bottom:12px;left:12px;z-index:80;padding:10px;background:#10232bee;border:1px solid #729d91;border-radius:8px;color:white;font:12px system-ui';
    const add = (text:string, action:()=>void) => { const b=document.createElement('button'); b.textContent=text; b.style.cssText='display:block;padding:7px;margin:5px;cursor:pointer'; b.onclick=action; panel.append(b); };
    const launch = (targetTeam:number) => {
      const attacker = armies.find(a=>a.team!==localTeam&&a.economy.doctrine==='missile-command');
      const target = armies.find(a=>a.team===targetTeam);
      if (!attacker || !target) return;
      attacker.economy.credits=100000; attacker.economy.strategicMissileCooldown=0;
      launchStrategicMissileAt(sim,attacker.economy,target.team,target.base.transform.x,target.base.transform.z);
    };
    add('Launch between other armies',()=>launch(armies.find(a=>a.team!==localTeam&&a.economy.doctrine!=='missile-command')?.team ?? 3));
    add('Launch toward my base',()=>launch(localTeam));
    add('Show commander notification',()=>missionComms.announceBaseUnderAttack('Command HQ'));
    for (const name of ['pointerdown','pointerup','click']) panel.addEventListener(name,e=>e.stopPropagation());
    document.body.append(panel);
  }


  const showEnemyFirstContact = (): void => {
    if (!NARRATIVE_CHARACTERS_ENABLED) return;
    showMissionBriefing({
      variant: 'hostile',
      audioUrl: '/assets/audio/enemy-first-contact.mp3',
      narrationVolume: 0.375,
      backingAudioUrl: '/assets/audio/enemy-first-contact-war-drums.mp3',
      backingVolume: 0.5,
      portraitUrl: '/assets/briefing/general-varek-drahn.webp',
      speakerName: 'GENERAL VAREK DRAHN',
      title: 'First contact',
      alertLabel: 'HOSTILE FORCE IDENTIFIED',
      message: 'You have entered territory under my control. Prepare your forces.',
      channelLabel: 'HOSTILE COMMS',
      channelSource: 'SIGNAL INTERCEPT',
      ariaLabel: 'Enemy general transmission',
    });
  };

  const checkFirstContact = (): void => {
    if (storyMode || lineupStart || largeBattleScenario || durabilityPreview || destructionPreview) return;
    const contact = firstContactGate.tryTrigger(() => findFirstVisibleHostileEntity(
      sim.world.entities,
      localTeam,
      (friendlyTeam, otherTeam) => areTeamsHostile(sim, friendlyTeam, otherTeam),
      (x, z) => playerVision.isVisibleWorld(x, z),
    ));
    if (contact) showEnemyFirstContact();
  };

  const checkBaseUnderAttack = (events: CombatEvent[]): void => {
    if (lineupStart) return;
    const alert = baseUnderAttackGate.tryTrigger(sim.tick, () => findFriendlyBuildingUnderAttack(events, sim.byId, localTeam));
    if (!alert) return;
    sidebar.signalUnderAttack(alert.x, alert.z, alert.label);
    hud.showBaseUnderAttack(alert.label, alert.critical);
    if (!storyMode) missionComms.announceBaseUnderAttack(alert.label, alert.critical);
    audio.playUi('error');
  };

  const landingCapture=import.meta.env.DEV&&cinematicWar&&params.get('landing-capture')==='1'
    ?createLandingCapture(ctx.renderer.domElement,(params.get('capture-name')??'battlefield').replace(/[^a-z0-9-]/g,''),12):undefined;
  const loop = new GameLoop({
    simTick: () => {
      if (uiPaused || campaignHud?.awaitingBriefingStart || (landingCapture&&!landingCapture.recording)) return;
      if (collectorPreview) return;
      if (!firstPerson.active) controller.updateAircraftAltitude(1 / SIM_HZ);
      firstPerson.simTick();
      if (storyState) stepFirstLight(sim,armies,storyState);
      const tickResult = advanceTick({
        sim,
        hf,
        economies: armies.map((army) => army.economy),
        visions: armies.map((army) => army.vision),
        commanders,
        lockstep,
        autoFire: !roofTest && !lineupStart && !durabilityPreview && !impactMovementDemo && !buildingShowcase,
        runCommanders: !roofTest && !terrainTest && !workingBasePreview && !lineupStart && !durabilityPreview && !impactMovementDemo && !destructionPreview && (!aircraftRouteTest || (artilleryTest && params.get('artillery-ai-test')==='1')),
      });
      const spawned = tickResult.spawned;
      for (const entity of spawned) {
        unitView.addEntity(entity);
      }
      if (sim.tick % 3 === 0) {
        for (const entity of sim.world.entities) {
          if (entity.selectable?.type !== 'tank' || entity.destroyed) continue;
          const crushRadius = Math.max(2.6, (entity.collider?.radius ?? entity.mover?.radius ?? 2.2) + 1.4);
          scatter.crushNear(entity.transform.x, entity.transform.z, crushRadius, sim.tick / SIM_HZ);
        }
      }
      groundTrails?.sample(sim.world.entities, sim.tick / SIM_HZ, ctx.visualQuality);
      if (sim.tick - lastFogTextureTick >= 4) {
        lastFogTextureTick = sim.tick;
        fogView.refresh();
      }
      const events = tickResult.events;
      unitLossFeed.update();
      destructionPanel?.simTick(sim.tick);
      debriefTracker.recordEvents(events);
      debriefTracker.sampleTimeline(sim.tick / SIM_HZ);
      if (impactDemoScene) {
        const playerTookTanks = impactDemoScene.tanks.some((tank) => tank.selectable?.selected || tank.playerControlled);
        if (playerTookTanks) impactDemoCameraReleased = true;
        if (impactDemoPending && sim.tick >= impactDemoPending.atTick) {
          const pending = impactDemoPending;
          impactDemoPending = undefined;
          if (pending.target && !pending.target.destroyed) {
            impactDemoFollow = pending.target;
            impactDemoPanel?.announce('side', pending.target);
            events.push(...createImpactPreviewEvents(pending.target, 'side', pending.sequence, {
              fromX: pending.fromX,
              fromY: pending.fromY,
              fromZ: pending.fromZ,
            }));
          }
          nextImpactDemoTick = sim.tick + 54;
        } else if (!impactDemoPending && sim.tick >= nextImpactDemoTick) {
          if (playerTookTanks) {
            nextImpactDemoTick = sim.tick + 24;
          } else {
            const featured = impactDemoScene.tanks[1] && !impactDemoScene.tanks[1].destroyed
              ? impactDemoScene.tanks[1]
              : impactDemoScene.tanks.find((tank) => !tank.destroyed);
            const wreck = impactDemoScene.tanks[3] && !impactDemoScene.tanks[3].destroyed
              ? impactDemoScene.tanks[3]
              : undefined;
            const target = impactDemoSequence % 4 === 3 && wreck ? wreck : featured;
            if (target) {
              const flank: 1 | -1 = impactDemoSequence % 2 === 0 ? 1 : -1;
              const launch = createSideMissileLaunchEvent(target, flank);
              impactDemoFollow = target;
              impactDemoPanel?.announceInbound(target, flank);
              events.push(launch.event);
              impactDemoPending = {
                atTick: sim.tick + Math.max(2, Math.round(launch.duration * SIM_HZ)),
                target,
                sequence: impactDemoSequence,
                fromX: launch.event.fromX,
                fromY: launch.event.fromY ?? (target.transform.y ?? 0) + 1.6,
                fromZ: launch.event.fromZ,
              };
              impactDemoSequence++;
            } else {
              nextImpactDemoTick = sim.tick + 30;
            }
          }
        }
      }
      if ((hitJuicePreview || impactPreview) && firstPerson.inFirstPerson) {
        const possessed = firstPerson.possessedEntity;
        const scenario = impactPreview ?? 'side';
        const previewDue =
          scenario === 'salvo' && impactPreviewSalvoRemaining > 0
            ? sim.tick >= nextImpactPreviewSalvoTick
            : sim.tick >= nextHitJuicePreviewTick;
        if (possessed && !possessed.destroyed && previewDue) {
          if (scenario === 'salvo') {
            if (impactPreviewSalvoRemaining <= 0) {
              impactPreviewSalvoRemaining = 4;
              nextImpactPreviewSalvoTick = sim.tick;
              nextHitJuicePreviewTick = sim.tick + 84;
            }
            if (sim.tick >= nextImpactPreviewSalvoTick && impactPreviewSalvoRemaining > 0) {
              events.push(...createImpactPreviewEvents(possessed, scenario, impactPreviewSequence++));
              impactPreviewSalvoRemaining--;
              nextImpactPreviewSalvoTick = sim.tick + 3;
            }
          } else {
            events.push(...createImpactPreviewEvents(possessed, scenario, impactPreviewSequence++));
            nextHitJuicePreviewTick = sim.tick + (hitJuicePreview && !impactPreview ? 18 : 66);
          }
          if (possessed.health) {
            if (possessed.health.current < possessed.health.max * 0.3) possessed.health.current = possessed.health.max;
            else possessed.health.current = Math.max(12, possessed.health.current - Math.max(4, Math.round(possessed.health.max * 0.025)));
          }
        }
      }
      unitView.pushCombatEvents(events);
      firstPerson.handleCombatEvents(events);
      audio.handleCombatEvents(events, firstPerson.possessedEntity?.id);
      for (const event of events) {
        strategicIntelFeed.record(event, sim.tick);
        if (
          strategicWarningAudience(event, localTeam) === 'incoming'
        ) {
          const attackerTeam = event.sourceTeamId ?? 0;
          const drone = event.kind === 'ember-drone-warning';
          const bearing = threatBearing(event.fromX,event.fromZ,event.toX,event.toZ);
          sidebar.signalIncomingMissile(attackerTeam, drone ? 'SHAHED DRONE' : 'FATTAH MISSILE', { x:event.toX, z:event.toZ, bearing });
          const salvo = drone ? Number(/×(\d+)/.exec(event.targetLabel ?? '')?.[1] ?? 1) : 1;
          const eta = (event.duration ?? 8) + (event.launchDelay ?? 0);
          if (codeRedAlert.warn(drone ? 'drone' : 'missile', armyTag(attackerTeam), salvo, eta, performance.now(), bearing, event.strategicId)) {
            audio.playCodeRedChime();
          }
        }
        if (event.kind === 'strategic-missile-intercepted') {
          const interceptor = event.interceptorId === undefined ? undefined : sim.byId.get(event.interceptorId);
          const layer = interceptor?.building
            ? structureLabel(interceptor.building.kind as StructureKind, interceptor.team?.id)
            : interceptor ? unitDisplayName(interceptor) : undefined;
          const defendedHere = event.sourceTeamId !== undefined && !areTeamsHostile(sim, localTeam, event.sourceTeamId);
          const localIntercept = defendedHere && codeRedAlert.intercept(layer, performance.now(), event.strategicId);
          const intercepted = event.targetLabel?.toUpperCase() ?? 'STRATEGIC THREAT INTERCEPTED';
          if (localIntercept) sidebar.notify(layer ? `${intercepted} · ${layer.toUpperCase()}` : intercepted);
        }
        if (event.kind === 'rank-up' && event.sourceTeamId === localTeam) {
          audio.playUi('build');
          showRankUpToast(event.targetLabel ?? 'Veteran');
        }
      }
      economyFx.push(events);
      combatView.push(events);
      checkBaseUnderAttack(events);
      checkFirstContact();
      checkOutcome();
      simTicks++;
    },
    render: (alpha, dt, time) => {
      renderFrame++;
      ctx.setFastMotionMode((multiplayerMode || mobileTouch) && firstPerson.flying);
      unitView.setVisualQuality(ctx.visualQuality);
      combatView.setVisualQuality(ctx.visualQuality);
      scatter.updateGroundEffects(time, ctx.visualQuality, (sim.tick + alpha) / SIM_HZ);
      groundTrails?.update(sim.tick / SIM_HZ + alpha / SIM_HZ, ctx.visualQuality);
      if (firstPerson.active) {
        firstPerson.update(dt, alpha);
        unitView.setHiddenEntity(firstPerson.hidePossessedHull ? firstPerson.possessedEntity : undefined);
      }
      else {
        rig.setGrabSuppressed(controller.isRightOrderGestureActive());
        rig.setEmptyRightDragLook(controller.isEmptyRightLookActive());
        if (
          impactDemoFollow
          && !impactDemoCameraReleased
          && (
            input.isDown('KeyW') || input.isDown('KeyA') || input.isDown('KeyS') || input.isDown('KeyD')
            || input.isDown('ArrowUp') || input.isDown('ArrowLeft') || input.isDown('ArrowDown') || input.isDown('ArrowRight')
          )
        ) {
          impactDemoCameraReleased = true;
        }
        if (impactDemoFollow && !impactDemoCameraReleased) {
          rig.jumpTo(impactDemoFollow.transform.x, impactDemoFollow.transform.z);
        }
        if(landingCapture?.recording&&cinematicScene){
          const t=landingCapture.elapsed;
          const baseShot=cinematicShot==='base';
          const focus=baseShot?cinematicScene.friendlyBase:cinematicScene.focus;
          const angle=Math.atan2(-cinematicScene.forward.x,-cinematicScene.forward.z)+.48+t*.018;
          const distance=baseShot?190:cinematicShot==='frontline'?132:205;
          rig.focusOn(focus.x,focus.z,{x:focus.x+Math.sin(angle)*120,z:focus.z+Math.cos(angle)*120},distance,baseShot?-20:-14);
        }
        rig.update(dt);
      }
      atmosphereTransition.update(dt, applyAtmosphereLook);
      atmosphere.update(time, ctx.camera, ctx.scene.fog as Fog, firstPerson.flying);
      weatherView.update(dt, ctx.camera, time);
      audio.update(sim.world.entities);
      unitView.setFortressOpticsActive(firstPerson.fortress);
      unitView.setPriorityDetailedEntity(firstPerson.fortress ? firstPerson.targetedEntity : undefined);
      if(cinematicWar){unitView.setSelectionOverlayVisible(false);unitView.setCombatChromeVisible(false);buildingView.setCombatChromeVisible(false);combatView.setCinematicMode(true);}
      unitView.update(alpha, dt * gameSpeed, ctx.camera);
      selectionBar.updateWorldAnchors();
      sidebar.animateResources(dt);
      if (sim.tick - lastUiRefreshTick >= 3) {
        lastUiRefreshTick = sim.tick;
        buildingView.setProducerHighlights(sidebar.producerHighlightIds());
        selectionBar.update();
        const selectedForce = firstPerson.active ? [] : selectedEntities(sim, localTeam);
        orderMarkers.showSelectedDestinations(selectedForce);
        sidebar.update();
        if(storyState){
          campaignHud?.update();
          sidebar.setCampaignSearchTargets(storyState.phase==='quiet'?[]:storyState.targetIds);
          const domeBuilt=buildings(sim,localTeam).some(e=>!e.destroyed&&e.building?.kind==='aa-tower'&&e.building.buildProgress>=1);
          sidebar.setCampaignDefensePrompt(!!campaignHud?.defensePromptActive&&!domeBuilt&&storyState.phase!=='victory'&&storyState.phase!=='defeat');
        }
        objectiveView.update();
        durabilityPanel?.update();
        destructionPanel?.update();
      }
      if (sim.tick - lastContactVisualTick >= 30) {
        lastContactVisualTick = sim.tick;
        scatter.syncBuildingContacts(sim.world.entities, hf);
      }
      if (tacticPlanner.isOpen) tacticPlanner.update();
      mobileControls?.update({
        firstPerson: firstPerson.active,
        flying: firstPerson.flying,
        fortress: firstPerson.fortress,
        selectedCount: controller.selectedCount(),
        possessedName: firstPerson.possessedName,
      });
      if (renderFrame % ctx.visualUpdateDivisor === 0) buildingView.update(economy, ctx.camera);
      // Keep camera and unit motion at the browser's full frame rate in
      // multiplayer flight. Battlefield particles and order decorations can
      // update at the adaptive cadence without making aircraft controls feel
      // sticky on older CPUs/GPUs.
      deferredEffectDt += dt * gameSpeed;
      const effectDivisor = ctx.visualUpdateDivisor;
      if (renderFrame % effectDivisor === 0) {
        combatView.update(deferredEffectDt);
        economyFx.update(deferredEffectDt);
        orderMarkers.update(deferredEffectDt);
        snowfall?.update(deferredEffectDt, time);
        deferredEffectDt = 0;
      }
      if (sim.tick !== lastResourceVisualTick) {
        lastResourceVisualTick = sim.tick;
        terrain.updateResources(sim.resourceNodes);
      }
      terrain.updateDetail(ctx.camera);
      fogView.updateDetail(terrain.chunkGeometries);
      water.update(time, ctx.scene.fog as Fog);
      ctx.render(dt);
      landingCapture?.frame();
      combatView.completeFrame();

      fps = fps * 0.95 + (1 / Math.max(dt, 1e-4)) * 0.05;
      if(deterrenceDebug && sim.tick-deterrenceDebugTick>=30){
        deterrenceDebugTick=sim.tick;
        deterrenceDebug.querySelector('pre')!.textContent=armies.filter(a=>a.commander).map(a=>{
          const memory=a.base.aiDeterrence??{};
          const entries=Object.entries(memory).map(([team,m])=>{
            const age=(sim.tick-m.tick)/30;
            return `${armyName(+team)}: ${m.failures} setbacks · ${Math.max(0,Math.ceil(90-age))}s regroup`;
          });
          return `${armyName(a.team)}\n${entries.length?entries.join('\n'):'No costly repulse remembered'}`;
        }).join('\n\n');
      }
      if(scaleMetrics && renderFrame%30===0){
        const air=armies.reduce((sum,a)=>sum+(a.commander?.stats.airIntercepts??0),0),raids=armies.reduce((sum,a)=>sum+(a.commander?.stats.airRaids??0),0);
        scaleMetrics.textContent=`${settings.ai.toUpperCase()} · ${Math.round(fps)} FPS · game speed ${Math.round(Math.min(1, simHz / SIM_HZ) * 100)}%
${armies.length} armies · ${unitView.count()} units · ${ctx.visualQualityLabel}
${Math.round(ctx.renderer.info.render.triangles/1000)}k frame triangles · ${ctx.renderer.info.render.calls} draws
AI air orders: ${air} intercept / ${raids} raid`;
      }
      const now = performance.now();
      if (now - lastSimSample >= 1000) {
        simHz = simTicks;
        simTicks = 0;
        lastSimSample = now;
      }
      codeRedAlert.update(now);
      hud.update(now, {
        fps,
        frameMs: dt * 1000,
        drawCalls: ctx.renderer.info.render.calls,
        triangles: ctx.renderer.info.render.triangles,
        renderScale: ctx.renderScale,
        visualQuality: ctx.visualQualityLabel,
        qualityDiagnostics: ctx.qualityDiagnostics,
        simHz,
        instances: registry.totalInstances,
        zoom: rig.distance,
        yawDeg: rig.yawDegrees,
        pitchDeg: rig.pitchDegrees,
        units: unitView.count(),
        selected: controller.selectedCount(),
        mode: networkPaused ? 'NETWORK PAUSED' : uiPaused ? 'PAUSED' : firstPerson.inFirstPerson ? `CHASE ${firstPerson.possessedName ?? ''}` : firstPerson.active ? 'entering chase' : 'RTS',
      });
    },
  }, lockstep
    ? new NetworkTickDriver(() => !uiPaused && lockstep.canAdvance())
    : new AccumulatorTickDriver(8, () => gameSpeed));

  overlay.remove();
  if(roofSoldier){
    setSelected(sim,[roofSoldier],false,localTeam);
    rig.focusOn(roofSoldier.transform.x, roofSoldier.transform.z, {x:roofSoldier.transform.x,z:0},90,-10);
  } else if(townStart)setSelected(sim,forwardSquad,false,localTeam);
  loop.start();
  if (smokePreviewStage) {
    const previewPanel = createSmokePreviewPanel();
    const runSmokePreview = (): void => {
      setSmokePreviewPanelState(previewPanel, 'missile');
      combatView.push([createSmokePreviewEvent('missile', smokePreviewStage.points.missile, hf)]);
      window.setTimeout(() => {
        setSmokePreviewPanelState(previewPanel, 'tank');
        combatView.push([createSmokePreviewEvent('tank', smokePreviewStage.points.tank, hf)]);
      }, 2_600);
      window.setTimeout(() => {
        setSmokePreviewPanelState(previewPanel, 'strategic');
        combatView.push([createSmokePreviewEvent('strategic', smokePreviewStage.points.strategic, hf)]);
      }, 5_200);
    };
    window.setTimeout(runSmokePreview, 700);
    window.setInterval(runSmokePreview, 16_000);
  }
  fadeOutLandingMusic(40_000);
  if (debriefPreview) {
    window.setTimeout(() => {
      showOutcomeBanner('victory', settings, createDebriefPreviewSnapshot(settings.armyCount, settings.armySides), undefined);
    }, 500);
  }
  if (coordinationStage) setSelected(sim, coordinationStage.units.filter((unit) => unit.team?.id === localTeam), false, localTeam);
  if (aircraftRouteTest) setSelected(sim, aircraftRouteUnits.filter((unit) => unit.team?.id === localTeam), false, localTeam);
  if (previewAircraft) {
    setSelected(sim, [previewAircraft], false, localTeam);
    const launch = document.createElement('button');
    launch.type = 'button';
    launch.textContent = flightPreview === 'bomber' ? 'Fly B-2 Spirit' : 'Fly MQ-9 Reaper';
    launch.style.cssText = 'position:fixed;top:80px;left:50%;transform:translateX(-50%);z-index:30;padding:12px 24px;cursor:pointer';
    launch.onclick = () => {
      if (firstPerson.enter([previewAircraft])) launch.remove();
    };
    document.body.append(launch);
  }
  if (!flightPreview && !storyMode && !lineupStart && !fortressPreview && !buildingShowcase && !largeBattleScenario && !durabilityPreview && !destructionPreview && !impactMovementDemo && !debriefPreview && !aircraftRouteTest) {
    const hostileArmyCount = teams.filter((team) => team !== localTeam && areTeamsHostile(sim, localTeam, team)).length;
    const memberId = enlistedCommander()?.memberId;
    if (NARRATIVE_CHARACTERS_ENABLED && shouldShowOpeningBriefing(window.localStorage, memberId)) {
      showMissionBriefing({ enemyCount: hostileArmyCount, narrationVolume: 0.18 });
      markOpeningBriefingSeen(window.localStorage, memberId);
    }
    if (!isPublicHost(location.hostname) && params.get('first-contact-preview') === '1' && firstContactGate.triggerNow()) {
      window.setTimeout(showEnemyFirstContact, 250);
    }
  }
  if (hitJuicePreview || impactPreview) {
    window.setTimeout(() => {
      const tanks = selectedEntities(sim, localTeam);
      const pool = tanks.length > 0
        ? tanks
        : Array.from(sim.world.entities).filter(
          (entity) => entity.team?.id === localTeam && entity.possessable && entity.mover && !entity.destroyed,
        );
      if (pool.length === 0) return;
      setSelected(sim, pool.slice(0, 1), false, localTeam);
      firstPerson.enter(pool.slice(0, 1));
    }, 400);
  }
  if (cinematicScene && cinematicShot === 'air') {
    window.setTimeout(() => {
      const aircraft = cinematicScene.localAircraft.find((entity) => !entity.destroyed);
      if (!aircraft) return;
      setSelected(sim, [aircraft], false, localTeam);
      firstPerson.enter([aircraft]);
    }, 450);
  }
  if (buildingShowcase && params.get('repair-test') === '1') {
    for (const entity of buildings(sim, localTeam)) {
      if (!entity.health || !entity.building?.complete) continue;
      entity.health.current = entity.health.max * 0.35;
      if (entity.structureDamage) {
        entity.structureDamage.cells.fill(65);
        entity.structureDamage.version++;
      }
    }
  }
  if (buildingShowcase) {
    window.setTimeout(() => {
      const showcaseKinds = new Set(
        buildingShowcaseParam === 'defense'
          ? ['wall', 'guard-tower', 'aa-tower']
          : buildingShowcaseParam === 'industry'
            ? ['power-plant', 'refinery', 'factory']
            : ['command-yard', 'power-plant', 'refinery', 'barracks', 'factory', 'helipad', 'wall', 'guard-tower', 'aa-tower'],
      );
      const showcaseBuildings = Array.from(sim.world.entities).filter(
        (entity) =>
          entity.team?.id === localTeam &&
          entity.building &&
          showcaseKinds.has(entity.building.kind),
      );
      const focusX =
        showcaseBuildings.length > 0
          ? showcaseBuildings.reduce((sum, entity) => sum + entity.transform.x, 0) / showcaseBuildings.length
          : localBase.transform.x + 4;
      const focusZ =
        showcaseBuildings.length > 0
          ? showcaseBuildings.reduce((sum, entity) => sum + entity.transform.z, 0) / showcaseBuildings.length
          : localBase.transform.z + 20;
      rig.focusOn(
        focusX,
        focusZ,
        { x: focusX + 74, z: focusZ + 86 },
        buildingShowcaseParam === 'defense' ? 72 : buildingShowcaseParam === 'industry' ? 82 : 128,
      );
    }, 120);
  }
  if (fortressPreview) {
    window.setTimeout(() => {
      const predictiveLeadPreview = fortressPreviewParam === 'lead';
      const previewKind = fortressPreviewParam === 'aa' ? 'aa-tower' : 'guard-tower';
      const tower = Array.from(sim.world.entities).find(
        (entity) =>
          entity.team?.id === localTeam &&
          entity.building?.kind === previewKind &&
          isFortressTower(entity) &&
          !entity.destroyed,
      );
      if (!tower) return;
      const commandYard = commandBaseForTeam(sim, localTeam);
      const outwardYaw = commandYard
        ? Math.atan2(tower.transform.x - commandYard.transform.x, tower.transform.z - commandYard.transform.z)
        : tower.transform.rot;
      const targetX = tower.transform.x + Math.sin(outwardYaw) * 150;
      const targetZ = tower.transform.z + Math.cos(outwardYaw) * 150;
      const cell = sim.nav.nearestWalkableCell(targetX, targetZ, 20);
      if (cell) {
        const p = sim.nav.cellCenter(cell.x, cell.y);
        const tangentX = Math.cos(outwardYaw);
        const tangentZ = -Math.sin(outwardYaw);
        const convoyStart = predictiveLeadPreview
          ? sim.nav.nearestWalkableCell(p.x - tangentX * 42, p.z - tangentZ * 42, 18)
          : undefined;
        const convoyPoint = convoyStart ? sim.nav.cellCenter(convoyStart.x, convoyStart.y) : p;
        const armor = spawnTankAt(
          sim,
          convoyPoint.x,
          convoyPoint.z,
          predictiveLeadPreview ? 'Predictive Fire — Moving Armor' : 'Lock Target — Armor',
          predictiveLeadPreview ? 99 : 2,
        );
        const aircraft = predictiveLeadPreview
          ? undefined
          : spawnWaspAt(sim, hf, p.x + 12, p.z + 8, 'Lock Target — Aircraft', 2);
        if (predictiveLeadPreview) {
          const escort = spawnScoutTankAt(
            sim,
            convoyPoint.x - Math.sin(outwardYaw) * 9,
            convoyPoint.z - Math.cos(outwardYaw) * 9,
            'Predictive Fire — Fast Escort',
            99,
          );
          armor.health!.max = 900;
          armor.health!.current = 900;
          escort.health!.max = 620;
          escort.health!.current = 620;
          issueMoveOrder(
            sim,
            [armor, escort],
            p.x + tangentX * 92,
            p.z + tangentZ * 92,
            false,
            Math.atan2(tangentX, tangentZ),
            20,
          );
          unitView.addEntity(armor);
          unitView.addEntity(escort);
          rig.focusOn(
            p.x,
            p.z,
            { x: tower.transform.x - tangentX * 52, z: tower.transform.z - tangentZ * 52 },
            118,
            -5,
          );
          return;
        }
        if (!aircraft) return;
        const lowPreviewAltitude =
          sampleHeight(hf, aircraft.transform.x, aircraft.transform.z) + (aircraftCrashPreview ? 32 : 8);
        aircraft.transform.y = lowPreviewAltitude;
        aircraft.previousTransform.y = lowPreviewAltitude;
        // Fortress preview targets are spawned outside the regular simulation tick,
        // so register them with the renderer immediately as well as with the sim.
        unitView.addEntity(armor);
        unitView.addEntity(aircraft);
        if (aircraftCrashPreview) {
          const crashAircraft = [
            aircraft,
            spawnVultureAt(sim, hf, p.x - 13, p.z + 4, 'Crash Preview — Vulture', 2),
            spawnHammerheadAt(sim, hf, p.x, p.z + 18, 'Crash Preview — Hammerhead', 2),
          ];
          for (let i = 1; i < crashAircraft.length; i++) {
            const target = crashAircraft[i];
            const altitude = sampleHeight(hf, target.transform.x, target.transform.z) + 34 + i * 4;
            target.transform.y = altitude;
            target.previousTransform.y = altitude;
            unitView.addEntity(target);
          }
          window.setTimeout(() => {
            for (const target of crashAircraft) {
              if (target.destroyed) continue;
              if (target.health) target.health.current = 0;
              target.selectable!.selected = false;
              target.destroyed = { remaining: 20 };
            }
          }, 900);
        }
      }
      setSelected(sim, [tower], false, localTeam);
      firstPerson.enter([tower]);
    }, 400);
  }
}

function createGameMenu(
  settings: SkirmishSettings,
  options: {
    setPaused: (paused: boolean) => void;
    gameSpeed?: { get: () => 1 | 2 | 3; set: (speed: 1 | 2 | 3) => void };
    onAtmosphereChange?: (timeOfDay: TimeOfDay, weather: Weather) => void;
    snapshot: () => MatchSnapshot;
    save?: () => StoredMatchSave;
    load?: () => boolean;
    forfeit?: () => void;
    reconnect?: () => void;
  },
): void {
  const wrap = document.createElement('div');
  wrap.className = 'game-chrome-controls';
  wrap.style.cssText = 'position:fixed;left:10px;top:10px;z-index:30;display:flex;gap:6px;align-items:center;';
  const help = gameChromeButton('HOW TO PLAY', 'Open the field manual');
  help.classList.add('game-chrome-controls__help');
  help.setAttribute('aria-label', 'How to play');
  help.onclick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    help.blur();
    openHowToPlay();
  };
  const menu = gameChromeButton('MENU', 'Open match menu');
  menu.classList.add('game-chrome-controls__menu');
  menu.onclick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    menu.blur();
    options.setPaused(true);
    showMatchMenu(settings, {
      snapshot: options.snapshot,
      save: options.save,
      load: options.load,
      forfeit: options.forfeit,
      reconnect: options.reconnect,
      onAtmosphereChange: options.onAtmosphereChange,
      onClose: () => options.setPaused(false),
      onHelp: () => openHowToPlay(),
    });
  };
  if (options.gameSpeed) {
    const speedControl = options.gameSpeed;
    const speedPanel = document.createElement('div');
    speedPanel.setAttribute('role', 'group');
    speedPanel.setAttribute('aria-label', 'Game speed');
    speedPanel.style.cssText =
      'position:fixed;left:max(12px,env(safe-area-inset-left));bottom:calc(64px + env(safe-area-inset-bottom));' +
      'z-index:30;display:flex;gap:3px;align-items:center;padding:5px;' +
      'background:rgba(8,16,18,.94);border:1px solid #4b5552;border-radius:5px;';
    const label = document.createElement('span');
    label.textContent = 'SPEED';
    label.style.cssText = 'padding:0 7px;color:#aebfba;font:10px ui-monospace,monospace;letter-spacing:.08em;';
    speedPanel.appendChild(label);
    const buttons: HTMLButtonElement[] = [];
    const cycle = gameChromeButton(`${speedControl.get()}×`, 'Change game speed');
    cycle.className = 'game-speed-cycle';
    const updateSelection = () => {
      cycle.textContent = `${speedControl.get()}×`;
      cycle.setAttribute('aria-label', `Game speed ${speedControl.get()}×. Tap to change`);
      for (const button of buttons) {
        const active = button.dataset.speed === String(speedControl.get());
        button.setAttribute('aria-pressed', String(active));
        button.style.background = active ? '#294e41' : '#111c1e';
        button.style.color = active ? '#c5ffe1' : '#aebfba';
        button.style.borderColor = active ? '#9de5c4' : '#4b5552';
      }
    };
    for (const speed of [1, 2, 3] as const) {
      const button = gameChromeButton(`${speed}×`, `Set game speed to ${speed}×`);
      button.dataset.speed = String(speed);
      button.style.padding = '0 10px';
      button.onclick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        button.blur();
        speedControl.set(speed);
        updateSelection();
      };
      buttons.push(button);
      speedPanel.appendChild(button);
    }
    cycle.onclick = (event) => {
      event.preventDefault(); event.stopPropagation();
      speedControl.set(speedControl.get() === 3 ? 1 : (speedControl.get() + 1) as 2 | 3);
      updateSelection();
    };
    speedPanel.appendChild(cycle);
    updateSelection();
    speedPanel.onpointerdown = (event) => event.stopPropagation();
    speedPanel.onpointerup = (event) => event.stopPropagation();
    speedPanel.oncontextmenu = (event) => event.preventDefault();
    document.body.appendChild(speedPanel);
    if(settings.mapId==='bellavista' && !isMobileTouchDevice()){
      const selection=document.querySelector<HTMLElement>('.game-selection-bar');
      if(selection){
        const position=()=>{
          const rect=selection.getBoundingClientRect();
          speedPanel.style.bottom=rect.height && rect.left<speedPanel.offsetWidth+18
            ? Math.max(64,window.innerHeight-rect.top+8)+'px' : '64px';
        };
        new ResizeObserver(position).observe(selection);
        window.addEventListener('resize',position);
      }
    }
  }
  wrap.append(menu, help);
  document.body.appendChild(wrap);
}

function gameChromeButton(text: string, title: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.tabIndex = -1;
  button.textContent = text;
  button.title = title;
  button.style.cssText =
    'height:34px;padding:0 14px;border:1px solid #4b5552;border-radius:2px;' +
    'font:11px ui-monospace,Menlo,monospace;letter-spacing:.12em;background:linear-gradient(180deg,#26302f,#111615);color:#d7e0e7;cursor:pointer;';
  button.onpointerdown = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  return button;
}

function showMatchMenu(
  settings: SkirmishSettings,
  options: {
    snapshot?: () => MatchSnapshot;
    save?: () => StoredMatchSave;
    load?: () => boolean;
    forfeit?: () => void;
    reconnect?: () => void;
    onAtmosphereChange?: (timeOfDay: TimeOfDay, weather: Weather) => void;
    onClose: () => void;
    onHelp: () => void;
  },
): void {
  const existing = document.getElementById('skirmish-restart-dialog');
  if (existing) existing.remove();
  const overlay = document.createElement('div');
  overlay.id = 'skirmish-restart-dialog';
  overlay.className = 'game-menu-overlay';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:70;display:grid;place-items:center;background:rgba(0,0,0,.25);pointer-events:auto;';
  overlay.onpointerdown = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const close = (): void => {
    window.removeEventListener('keydown', onKeyDown);
    overlay.remove();
    options.onClose();
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.code === 'Escape') close();
  };
  window.addEventListener('keydown', onKeyDown);
  const panel = document.createElement('div');
  panel.className = 'game-menu-panel';
  panel.style.cssText =
    'width:340px;display:grid;gap:8px;padding:14px;background:rgba(8,12,14,.94);border:1px solid #596260;border-radius:3px;' +
    'box-shadow:0 18px 60px rgba(0,0,0,.55);font:11px ui-monospace,Menlo,monospace;color:#d7e0e7;letter-spacing:.08em;';
  const title = document.createElement('div');
  title.textContent = 'Match menu';
  title.className = 'game-menu-title';
  title.style.cssText = 'color:#9de5c4;font-size:13px;margin-bottom:2px;';
  const status = document.createElement('div');
  status.textContent = `${MAP_PRESETS[settings.mapId].shortLabel} · ${MAP_SIZE_PRESETS[settings.mapSize].label} · ${terrainLayoutLabel(settings.terrainLayout)} · seed ${settings.seed} · ${settings.ai}/${settings.aiStyle}`;
  status.style.cssText = 'color:#8d9a96;font-size:10px;line-height:1.4;margin-bottom:4px;';
  const snapshot = options.snapshot?.();
  const details = document.createElement('div');
  details.className = 'game-menu-details';
  details.style.cssText =
    'display:grid;grid-template-columns:1fr 1fr;gap:5px 8px;padding:8px;border:1px solid rgba(255,255,255,.1);' +
    'background:rgba(255,255,255,.035);color:#b8c5c1;font-size:10px;line-height:1.35;margin-bottom:4px;';
  if (snapshot) {
    for (const item of [
      ['time', formatDuration(snapshot.elapsedSeconds)],
      ['credits', `$${snapshot.playerCredits}`],
      ['your base', `${snapshot.playerBuildings} bldg · ${snapshot.playerUnits} units`],
      ['enemy base', `${snapshot.enemyBuildings} bldg · ${snapshot.enemyUnits} units`],
      ['collectors', `${snapshot.playerCollectors} yours · ${snapshot.enemyCollectors} enemy`],
      ['AI pressure', DIFFICULTY_DESCRIPTIONS[settings.ai].split('.')[0]],
    ]) {
      const cell = document.createElement('div');
      cell.innerHTML = `<span style="color:#9de5c4">${item[0].toUpperCase()}</span><br>${item[1]}`;
      details.appendChild(cell);
    }
  }
  const atmosphereBlock = document.createElement('div');
  atmosphereBlock.style.cssText = 'display:grid;gap:6px;margin:4px 0 8px;';
  const todLabel = document.createElement('div');
  todLabel.textContent = 'TIME OF DAY';
  todLabel.style.cssText = 'color:#9de5c4;font-size:10px;';
  const todRow = document.createElement('div');
  todRow.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;';
  for (const id of TIME_OF_DAY_IDS) {
    const button = dialogButton(TIME_OF_DAY_LABELS[id], () => {
      settings.timeOfDay = id;
      options.onAtmosphereChange?.(settings.timeOfDay, settings.weather);
      status.textContent = `${TIME_OF_DAY_LABELS[settings.timeOfDay]} · ${WEATHER_LABELS[settings.weather]} (local view)`;
    });
    if (settings.timeOfDay === id) button.style.outline = '1px solid #9de5c4';
    todRow.appendChild(button);
  }
  const weatherLabel = document.createElement('div');
  weatherLabel.textContent = 'WEATHER';
  weatherLabel.style.cssText = 'color:#9de5c4;font-size:10px;margin-top:4px;';
  const weatherRow = document.createElement('div');
  weatherRow.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;';
  for (const id of WEATHER_IDS) {
    const button = dialogButton(WEATHER_LABELS[id], () => {
      settings.weather = id;
      options.onAtmosphereChange?.(settings.timeOfDay, settings.weather);
      status.textContent = `${TIME_OF_DAY_LABELS[settings.timeOfDay]} · ${WEATHER_LABELS[settings.weather]} (local view)`;
    });
    if (settings.weather === id) button.style.outline = '1px solid #9de5c4';
    weatherRow.appendChild(button);
  }
  atmosphereBlock.append(todLabel, todRow, weatherLabel, weatherRow);


  const resume = dialogButton('Resume', close);
  resume.className = 'game-primary-action';
  const help = dialogButton('Help / controls', () => {
    window.removeEventListener('keydown', onKeyDown);
    overlay.remove();
    options.onHelp();
  });
  const copy = dialogButton('Copy match link', () => copyMatchLink(settings, status));
  const saveButton = options.save
    ? dialogButton('Save game', () => {
        const saved = options.save?.();
        status.textContent = saved ? `saved ${new Date(saved.savedAt).toLocaleTimeString()}` : 'save failed';
      })
    : undefined;
  const loadButton = options.load
    ? dialogButton('Load saved game', () => {
        if (!options.load?.()) status.textContent = 'no saved game found';
      })
    : undefined;
  const forfeitButton = options.forfeit
    ? dialogButton('Forfeit match', () => {
        if (!window.confirm('Forfeit this multiplayer match?')) return;
        options.forfeit?.();
        close();
      })
    : undefined;
  const reconnectButton = options.reconnect
    ? dialogButton('Reconnect to match', options.reconnect)
    : undefined;
  const restart = options.reconnect
    ? undefined
    : dialogButton('Restart match', () => reloadWithSettings(settings, true));
  const setup = dialogButton('Back to setup', () => reloadWithSettings(settings, false));
  panel.append(title, status);
  if (snapshot) panel.append(details);
  panel.append(createGraphicsControl(), atmosphereBlock);
  panel.append(resume, help, copy);
  if (saveButton) panel.append(saveButton);
  if (loadButton) panel.append(loadButton);
  if (forfeitButton) panel.append(forfeitButton);
  if (reconnectButton) panel.append(reconnectButton);
  if (restart) panel.append(restart);
  panel.append(setup);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
}

function copyMatchLink(settings: SkirmishSettings, status: HTMLElement): void {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('map', settings.mapId);
  url.searchParams.set('size', settings.mapSize);
  url.searchParams.set('seed', String(settings.seed));
  url.searchParams.set('ore', String(settings.oreAmount));
  url.searchParams.set('relief', String(settings.terrainRelief));
  url.searchParams.set('layout', settings.terrainLayout ?? 'classic');
  url.searchParams.set('tod', settings.timeOfDay);
  url.searchParams.set('weather', settings.weather);
  url.searchParams.set('ai', settings.ai);
  url.searchParams.set('ai-style', settings.aiStyle);
  url.searchParams.set('combat', settings.combatMode);
  url.searchParams.set('armies', String(settings.armyCount));
  url.searchParams.set('sides', settings.armySides.slice(0, settings.armyCount).join(','));
  url.searchParams.set('doctrines', settings.armyDoctrines.slice(0, settings.armyCount).join(','));
  url.searchParams.set('spawns', settings.spawnSlots.slice(0, settings.armyCount).join(','));
  url.searchParams.set('spawnpts', serializeSpawnPoints(settings.spawnPoints, settings.armyCount));
  const write = navigator.clipboard?.writeText(url.toString());
  if (!write) {
    status.textContent = url.toString();
    return;
  }
  write
    .then(() => {
      status.textContent = 'match link copied';
    })
    .catch(() => {
      status.textContent = url.toString();
  });
}

function commandBaseForTeam(sim: ReturnType<typeof createGameSim>, team: number): ReturnType<typeof createInitialBase> | undefined {
  const teamBuildings = buildings(sim, team).filter((entity) => !entity.destroyed);
  return (
    teamBuildings.find((entity) => entity.building?.kind === 'command-yard') ??
    teamBuildings[0]
  );
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function dialogButton(label: string, action: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.tabIndex = -1;
  button.textContent = label.toUpperCase();
  button.style.cssText =
    'height:34px;border-radius:2px;border:1px solid #4b5552;background:linear-gradient(180deg,#26302f,#111615);' +
    'color:#d7e0e7;font:11px ui-monospace,Menlo,monospace;letter-spacing:.08em;cursor:pointer;';
  button.onpointerdown = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  button.onclick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    button.blur();
    action();
  };
  return button;
}

function showRankUpToast(rankLabel: string): void {
  const existing = document.getElementById('iron-rank-up-toast');
  existing?.remove();
  const toast = document.createElement('div');
  toast.id = 'iron-rank-up-toast';
  toast.className = 'game-promotion-toast';
  toast.textContent = `UNIT PROMOTED — ${rankLabel.toUpperCase()}`;
  toast.style.cssText =
    'position:fixed;left:50%;top:72px;transform:translateX(-50%);z-index:70;pointer-events:none;' +
    'padding:10px 16px;border:2px solid #9de5c4;border-radius:3px;background:rgba(12,16,14,.92);' +
    'color:#9de5c4;font:700 13px ui-monospace,Menlo,monospace;letter-spacing:.08em;' +
    'box-shadow:0 12px 28px rgba(0,0,0,.45)';
  document.body.appendChild(toast);
  window.setTimeout(() => toast.remove(), 2200);
}

function showOutcomeBanner(
  outcome: 'victory' | 'defeat',
  settings: SkirmishSettings,
  snapshot: MatchSnapshot,
  onRematch?: () => void,
): void {
  showOutcomeScreen({
    outcome,
    settings,
    snapshot,
    onPlayAgain: () => reloadWithSettings({ ...settings, seed: randomSeed() }, true),
    onSetup: () => reloadWithSettings({...settings,campaign:undefined}, false),
    onRematch,
  });
}

function createDebriefPreviewSnapshot(armyCount: ArmyCount, sides: ArmySides): MatchSnapshot {
  const samples = [
    { damageDealt: 18_740, damageReceived: 7_920, kills: 31, buildingKills: 9, units: 24, lost: 8, buildings: 11, buildingLosses: 3, income: 14_260, spent: 13_480, credits: 5_380, shots: 286, hits: 174, assaults: 0, rebuilds: 0, retreats: 0 },
    { damageDealt: 9_460, damageReceived: 13_580, kills: 12, buildingKills: 3, units: 0, lost: 26, buildings: 0, buildingLosses: 10, income: 10_820, spent: 10_170, credits: 650, shots: 241, hits: 119, assaults: 7, rebuilds: 2, retreats: 1 },
    { damageDealt: 6_870, damageReceived: 10_930, kills: 7, buildingKills: 2, units: 0, lost: 19, buildings: 0, buildingLosses: 8, income: 8_640, spent: 8_110, credits: 530, shots: 184, hits: 81, assaults: 5, rebuilds: 1, retreats: 2 },
    { damageDealt: 4_310, damageReceived: 8_220, kills: 5, buildingKills: 1, units: 0, lost: 15, buildings: 0, buildingLosses: 7, income: 7_420, spent: 7_030, credits: 390, shots: 151, hits: 63, assaults: 4, rebuilds: 0, retreats: 1 },
  ];
  const armies = Array.from({ length: armyCount }, (_, index) => samples[index % samples.length]).map((sample, index) => ({
    team: index + 1,
    side: sides[index] ?? index + 1,
    label: index === 0 ? 'YOUR ARMY' : `AI ARMY ${index + 1}`,
    isLocal: index === 0,
    eliminated: index > 0,
    credits: sample.credits,
    income: sample.income,
    spent: sample.spent,
    refunds: 0,
    unitsDeployed: sample.units + sample.lost,
    unitsSurviving: sample.units,
    unitLosses: sample.lost,
    buildingsConstructed: sample.buildings + sample.buildingLosses,
    buildingsSurviving: sample.buildings,
    buildingLosses: sample.buildingLosses,
    collectorsSurviving: index === 0 ? 3 : 0,
    shotsFired: sample.shots,
    hits: sample.hits,
    damageDealt: sample.damageDealt,
    damageReceived: sample.damageReceived,
    unitKills: sample.kills,
    buildingKills: sample.buildingKills,
    attacksLaunched: sample.assaults,
    rebuilds: sample.rebuilds,
    retreats: sample.retreats,
  }));
  return {
    timelineDemo: true,
    timeline: Array.from({ length: 61 }, (_, step) => {
      const t = step / 60;
      return { seconds: t * 877, armies: armies.map((army, index) => {
        const progress = Math.min(1, Math.max(0, (t - index * 0.03) / (1 - index * 0.03)));
        return {
          team: army.team,
          credits: step === 60 ? army.credits : Math.round(3000 + 1700 * Math.sin(t * 17 + index) + progress * army.credits),
          income: Math.round(army.income * progress),
          unitKills: Math.round(army.unitKills * progress ** 1.3),
          unitLosses: Math.round(army.unitLosses * progress ** 1.7),
          unitsSurviving: step === 60 ? army.unitsSurviving : Math.max(0, Math.round(8 + Math.sin(t * 3.14) * (18 + index * 6) - progress * index * 7)),
          damageDealt: Math.round(army.damageDealt * progress ** 1.2),
        };
      }) };
    }),
    elapsedSeconds: 14 * 60 + 37,
    playerCredits: armies[0].credits,
    playerBuildings: armies[0].buildingsSurviving,
    enemyBuildings: 0,
    playerUnits: armies[0].unitsSurviving,
    enemyUnits: 0,
    playerCollectors: armies[0].collectorsSurviving,
    enemyCollectors: 0,
    armies,
  };
}

function spawnStartingInfantry(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  baseX: number,
  baseZ: number,
  team: number,
) {
  const plan = [
    { kind: 'infantry' as const, side: -15, depth: 39 },
    { kind: 'infantry' as const, side: -9, depth: 45 },
    { kind: 'infantry' as const, side: -3, depth: 41 },
    { kind: 'infantry' as const, side: 3, depth: 47 },
    { kind: 'sniper' as const, side: 10, depth: 43 },
    { kind: 'rocket-infantry' as const, side: 17, depth: 38 },
  ];
  const spawned = [];
  const basis = openingFormationBasis(team);
  const stagingDepth = openingDeploymentDepth(sim, hf, baseX, baseZ, team, basis);
  for (const item of plan) {
    const target = openingFormationPoint(baseX, baseZ, basis, item.side, stagingDepth + item.depth - 29);
    const cell = sim.nav.nearestWalkableCell(target.x, target.z, 26) ?? sim.nav.nearestWalkableCellGlobal(target.x, target.z);
    if (!cell) continue;
    const p = sim.nav.cellCenter(cell.x, cell.y);
    const unit = spawnInfantryAt(sim, p.x, p.z, team, item.kind);
    orientOpeningUnit(unit, basis);
    spawned.push(unit);
  }
  void hf;
  return spawned;
}

function spawnStartingTanks(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  baseX: number,
  baseZ: number,
  team: number,
  count: number,
): Array<ReturnType<typeof spawnTankAt>> {
  const spawned: Array<ReturnType<typeof spawnTankAt>> = [];
  const basis = openingFormationBasis(team);
  const stagingDepth = openingDeploymentDepth(sim, hf, baseX, baseZ, team, basis);
  const columns = Math.max(2, Math.min(10, Math.ceil(Math.sqrt(count))));
  let cursor = 0;
  let guard = 0;
  while (spawned.length < count && guard++ < count * 80) {
    const col = cursor % columns;
    const row = Math.floor(cursor / columns);
    cursor++;
    const side = (col - (columns - 1) / 2) * 7.1;
    const depth = stagingDepth + row * 7.3;
    const target = openingFormationPoint(baseX, baseZ, basis, side, depth);
    const cell = sim.nav.nearestWalkableCell(target.x, target.z, 18) ?? sim.nav.nearestWalkableCellGlobal(target.x, target.z);
    if (!cell) continue;
    const p = sim.nav.cellCenter(cell.x, cell.y);
    const tank = spawnTankAt(sim, p.x, p.z, `Army ${team} M-17 ${spawned.length + 1}`, team);
    orientOpeningUnit(tank, basis);
    spawned.push(tank);
  }
  // Debug armies: seed a few ranks so chevrons are visible without a long fight.
  if (count >= 12) {
    const cost = 550;
    const demos: Array<{ index: number; rank: 1 | 2 | 3 }> = [
      { index: 0, rank: 1 },
      { index: 1, rank: 1 },
      { index: 2, rank: 1 },
      { index: 3, rank: 2 },
      { index: 4, rank: 2 },
      { index: 5, rank: 3 },
    ];
    for (const demo of demos) {
      const unit = spawned[demo.index];
      if (!unit) continue;
      unit.combatRank = {
        rank: demo.rank,
        killValue: cost * (demo.rank === 1 ? 2 : demo.rank === 2 ? 5 : 9),
        unitCost: cost,
      };
    }
  }
  void hf;
  return spawned;
}

function openingDeploymentDepth(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  baseX: number,
  baseZ: number,
  team: number,
  basis: OpeningFormationBasis,
): number {
  const obstacles = Array.from(sim.world.entities)
    .filter((entity) => entity.building && !entity.destroyed && entity.team?.id === team)
    .filter((entity) => Math.hypot(entity.transform.x - baseX, entity.transform.z - baseZ) < 130)
    .map((entity) => {
      const footprint = entity.building?.footprint;
      const footprintRadius = footprint
        ? Math.hypot(footprint.w * hf.cellSize * 0.5, footprint.h * hf.cellSize * 0.5)
        : 0;
      return {
        x: entity.transform.x,
        z: entity.transform.z,
        radius: Math.max(entity.collider?.radius ?? 0, footprintRadius),
      };
    });
  return openingStagingDepth(baseX, baseZ, basis, obstacles);
}

function orientOpeningUnit(
  entity: ReturnType<typeof spawnTankAt> | ReturnType<typeof spawnInfantryAt>,
  basis: OpeningFormationBasis,
): void {
  const yaw = Math.atan2(basis.forwardX, basis.forwardZ);
  entity.transform.rot = yaw;
  entity.previousTransform.rot = yaw;
  if (entity.turret) entity.turret.yaw = yaw;
}

function spawnLineupUnits(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  economy: ReturnType<typeof createEconomy>,
  baseX: number,
  baseZ: number,
): Array<ReturnType<typeof spawnTankAt>> {
  const units = [];
  const modelTrial=import.meta.env.DEV && new URLSearchParams(location.search).get('unit-model-trial')==='1';
  const kinds = modelTrial ? ['rifle','m17','vulture'] as const : [
    'rifle',
    'grenadier',
    'rocket',
    'sniper',
    'jackal',
    'm17',
    'mauler',
    'wasp',
    'vulture',
    'hammerhead',
    'harvester',
  ] as const;
  const startX = modelTrial ? baseX*.45-18 : baseX-42;
  const playerZ = modelTrial ? baseZ*.45 : baseZ+34;
  const enemyZ = modelTrial ? playerZ+28 : baseZ+52;
  for (let i = 0; i < kinds.length; i++) {
    const x = startX + i * (modelTrial ? 18 : 8.4);
    const player = spawnLineupKind(sim, hf, economy, kinds[i], x, playerZ, 1);
    const enemy = spawnLineupKind(sim, hf, economy, kinds[i], x, enemyZ, 2);
    if (player) {
      orientLineupUnit(player, 0);
      units.push(player);
    }
    if (enemy) {
      orientLineupUnit(enemy, Math.PI);
      units.push(enemy);
    }
  }
  if (economy.doctrine === 'expeditionary-force') for (let i=0;i<USA_SPECIALISTS.length;i++) units.push(spawnUSSpecialist(sim,hf,startX+i*20,playerZ+35,economy.team,USA_SPECIALISTS[i]));
  if (economy.doctrine === 'drone-network') units.push(spawnArtilleryAt(sim, startX + kinds.length * 8.4, playerZ, 'Bohdana trial', economy.team));
  return units;
}

function spawnSoundBattleUnits(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  economy: ReturnType<typeof createEconomy>,
  base: ReturnType<typeof createInitialBase>,
): Entity[] {
  const kinds = [
    'rifle',
    'grenadier',
    'rocket',
    'sniper',
    'jackal',
    'm17',
    'mauler',
    'wasp',
    'vulture',
    'hammerhead',
    'hammerhead',
    'hammerhead',
    'hammerhead',
  ] as const;
  const team = economy.team;
  const basis = openingFormationBasis(team);
  const stagingDepth = openingDeploymentDepth(sim, hf, base.transform.x, base.transform.z, team, basis);
  const columns = 5;
  const units: Entity[] = [];
  for (const [index, kind] of kinds.entries()) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const side = (column - (columns - 1) / 2) * 10;
    const target = openingFormationPoint(base.transform.x, base.transform.z, basis, side, stagingDepth + 8 + row * 11);
    const cell = sim.nav.nearestWalkableCell(target.x, target.z, 26) ?? sim.nav.nearestWalkableCellGlobal(target.x, target.z);
    if (!cell) continue;
    const position = sim.nav.cellCenter(cell.x, cell.y);
    const unit = spawnLineupKind(sim, hf, economy, kind, position.x, position.z, team);
    if (!unit) continue;
    orientLineupUnit(unit, Math.atan2(basis.forwardX, basis.forwardZ));
    units.push(unit);
  }
  return units;
}

function createWeaponsLabPanel(
  lineupUnits: Entity[],
  sim: ReturnType<typeof createGameSim>,
  localTeam: number,
  rig: RtsCameraRig,
): void {
  const platforms = lineupUnits
    .filter((entity) => entity.team?.id === localTeam && !entity.harvester)
    .map((entity) => ({ entity, kind: unitKindForUpgrade(entity) }))
    .filter((entry): entry is { entity: Entity; kind: UnitKind } => entry.kind !== undefined);
  if (platforms.length === 0) return;

  const panel = document.createElement('section');
  panel.setAttribute('aria-label', 'Weapons lab platform selector');
  Object.assign(panel.style, {
    position: 'fixed',
    left: '12px',
    top: '270px',
    zIndex: '46',
    width: '250px',
    padding: '12px',
    color: '#e9e7dc',
    background: 'linear-gradient(145deg, rgba(6, 12, 12, .96), rgba(14, 24, 22, .92))',
    border: '1px solid rgba(157, 229, 196, .72)',
    boxShadow: '0 12px 36px rgba(0, 0, 0, .48)',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    pointerEvents: 'auto',
  });
  panel.innerHTML = `
    <div style="color:#9de5c4;font-size:10px;letter-spacing:.18em">COMBAT DEVELOPMENT RANGE</div>
    <div style="font-size:20px;font-weight:900;letter-spacing:.08em;margin:3px 0 5px">WEAPONS LAB</div>
    <div data-lab-status style="font-size:10px;line-height:1.45;color:#b9c2bd;margin-bottom:9px">
      Select a platform, then press <b style="color:#fff">V</b>. LMB fires primary; RMB fires secondary.
    </div>
    <div data-lab-buttons style="display:grid;grid-template-columns:1fr 1fr;gap:5px"></div>
  `;
  const status = panel.querySelector<HTMLElement>('[data-lab-status]')!;
  const buttonGrid = panel.querySelector<HTMLElement>('[data-lab-buttons]')!;

  for (const { entity, kind } of platforms) {
    const arsenal = arsenalForUnit(kind);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = unitDisplayName(entity);
    Object.assign(button.style, {
      minHeight: '34px',
      padding: '5px 7px',
      color: '#dce6df',
      background: 'rgba(25, 37, 34, .92)',
      border: '1px solid rgba(156, 177, 166, .34)',
      font: '700 9px ui-monospace, SFMono-Regular, Menlo, monospace',
      letterSpacing: '.04em',
      cursor: 'pointer',
      textAlign: 'left',
    });
    button.title = `${WEAPONS[arsenal.primary].label}${arsenal.secondary ? ` + ${WEAPONS[arsenal.secondary].label}` : ''}`;
    button.addEventListener('click', () => {
      setSelected(sim, [entity], false, localTeam);
      const forwardX = Math.sin(entity.transform.rot);
      const forwardZ = Math.cos(entity.transform.rot);
      rig.focusOn(
        entity.transform.x,
        entity.transform.z,
        { x: entity.transform.x - forwardX * 24 + 15, z: entity.transform.z - forwardZ * 24 + 15 },
        38,
        -3,
      );
      status.innerHTML = `<b style="color:#9de5c4">${arsenal.designation}</b><br>${WEAPONS[arsenal.primary].label}${arsenal.secondary ? ` / ${WEAPONS[arsenal.secondary].label}` : ''} · press <b style="color:#fff">V</b>`;
      for (const other of Array.from(buttonGrid.querySelectorAll<HTMLButtonElement>('button'))) {
        other.style.borderColor = 'rgba(156, 177, 166, .34)';
        other.style.background = 'rgba(25, 37, 34, .92)';
      }
      button.style.borderColor = '#9de5c4';
      button.style.background = 'rgba(38, 78, 61, .92)';
    });
    buttonGrid.append(button);
  }
  panel.addEventListener('pointerdown', (event) => event.stopPropagation());
  panel.addEventListener('contextmenu', (event) => event.preventDefault());
  panel.addEventListener('wheel', (event) => event.stopPropagation(), { passive: true });
  document.body.append(panel);
  buttonGrid.querySelector<HTMLButtonElement>('button')?.click();
}

function spawnLineupKind(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  economy: ReturnType<typeof createEconomy>,
  kind: 'rifle' | 'grenadier' | 'rocket' | 'sniper' | 'jackal' | 'm17' | 'mauler' | 'wasp' | 'vulture' | 'hammerhead' | 'harvester',
  x: number,
  z: number,
  team: number,
) {
  if (kind === 'rifle') return spawnInfantryAt(sim, x, z, team, 'infantry');
  if (kind === 'grenadier') return spawnInfantryAt(sim, x, z, team, 'grenadier');
  if (kind === 'rocket') return spawnInfantryAt(sim, x, z, team, 'rocket-infantry');
  if (kind === 'sniper') return spawnInfantryAt(sim, x, z, team, 'sniper');
  if (kind === 'jackal') return spawnScoutTankAt(sim, x, z, team === 2 ? 'Ash Jackal Lineup' : 'Jackal Lineup', team);
  if (kind === 'm17') return spawnTankAt(sim, x, z, team === 2 ? 'Ash M-17 Lineup' : 'M-17 Lineup', team);
  if (kind === 'mauler') return spawnSiegeTankAt(sim, x, z, team === 2 ? 'Ash Mauler Lineup' : 'Mauler Lineup', team);
  if (kind === 'wasp') return spawnWaspAt(sim, hf, x, z, team === 2 ? 'Ash Wasp Lineup' : 'Wasp Lineup', team);
  if (kind === 'vulture') return spawnVultureAt(sim, hf, x, z, team === 2 ? 'Ash Vulture Lineup' : 'Vulture Lineup', team);
  if (kind === 'hammerhead') return spawnHammerheadAt(sim, hf, x, z, team === 2 ? 'Ash Hammerhead Lineup' : 'Hammerhead Lineup', team);
  const placement = updatePlacement(sim, hf, 'refinery', x, z + (team === 2 ? 18 : -18), economy.team, economy);
  economy.readyStructure = 'refinery';
  const refinery = placeStructure(sim, hf, economy, placement);
  economy.readyStructure = undefined;
  const harvester = stepEconomy(sim, hf, economy, 0).find((entity) => entity.harvester);
  if (!harvester) return undefined;
  harvester.transform.x = x;
  harvester.transform.z = z;
  harvester.previousTransform.x = x;
  harvester.previousTransform.z = z;
  harvester.team = { id: team };
  if (refinery) refinery.team = { id: team };
  return harvester;
}

function orientLineupUnit(entity: ReturnType<typeof spawnTankAt>, rot: number): void {
  entity.transform.rot = rot;
  entity.previousTransform.rot = rot;
  if (entity.turret) entity.turret.yaw = rot;
}

function sanitizeCinematicShot(value: string | null): CinematicShot {
  return value === 'frontline' || value === 'base' || value === 'air' ? value : 'overview';
}

function sanitizeImpactPreview(value: string | null): ImpactPreview | undefined {
  return value === 'side' || value === 'top' || value === 'salvo' || value === 'near' ? value : undefined;
}

function createSideMissileLaunchEvent(entity: Entity, side: 1 | -1): { event: CombatEvent; duration: number } {
  const rot = entity.transform.rot;
  const rightX = Math.cos(rot);
  const rightZ = -Math.sin(rot);
  const range = 88;
  const speed = 176;
  const duration = range / speed;
  const fromX = entity.transform.x + rightX * range * side;
  const fromZ = entity.transform.z + rightZ * range * side;
  const fromY = (entity.transform.y ?? 0) + 1.6;
  return {
    duration,
    event: {
      kind: 'tankMissile',
      weaponKind: 'tankMissile',
      fromX,
      fromY,
      fromZ,
      toX: entity.transform.x,
      toY: (entity.transform.y ?? 0) + 1.25,
      toZ: entity.transform.z,
      sourceTeamId: 2,
      targetId: entity.id,
      targetLabel: entity.name ?? 'tank',
      targetType: entity.selectable?.type ?? 'tank',
      damage: 0,
      killed: false,
      duration,
      trajectory: 'flat',
    },
  };
}

function createImpactPreviewEvent(
  entity: Entity,
  scenario: ImpactPreview,
  sequence: number,
  inbound?: { fromX: number; fromY: number; fromZ: number },
): CombatEvent {
  const rot = entity.transform.rot;
  const forwardX = Math.sin(rot);
  const forwardZ = Math.cos(rot);
  const rightX = Math.cos(rot);
  const rightZ = -Math.sin(rot);
  const flank = sequence % 2 === 0 ? 1 : -1;
  let fromX = inbound?.fromX ?? entity.transform.x + rightX * 88 * flank;
  let fromZ = inbound?.fromZ ?? entity.transform.z + rightZ * 88 * flank;
  let fromY = inbound?.fromY ?? (entity.transform.y ?? 0) + 1.4;
  let trajectory: NonNullable<CombatEvent['trajectory']> = 'flat';
  let force = 0.74;
  let impactKind = 'tankMissile';
  let splashRadius = 0;

  if (scenario === 'top') {
    fromX = inbound?.fromX ?? entity.transform.x - forwardX * 5;
    fromZ = inbound?.fromZ ?? entity.transform.z - forwardZ * 5;
    fromY = inbound?.fromY ?? (entity.transform.y ?? 0) + 34;
    trajectory = 'drop';
    force = 0.82;
    impactKind = 'agMissile';
  } else if (scenario === 'salvo') {
    const sideOffset = ((sequence % 4) - 1.5) * 2.2;
    fromX = inbound?.fromX ?? entity.transform.x - forwardX * 22 + rightX * sideOffset;
    fromZ = inbound?.fromZ ?? entity.transform.z - forwardZ * 22 + rightZ * sideOffset;
    fromY = inbound?.fromY ?? (entity.transform.y ?? 0) + 1.4;
    force = 0.48;
    impactKind = 'swarmRocket';
  } else if (scenario === 'near') {
    fromX = inbound?.fromX ?? entity.transform.x + rightX * 25;
    fromZ = inbound?.fromZ ?? entity.transform.z + rightZ * 25;
    fromY = inbound?.fromY ?? (entity.transform.y ?? 0) + 1.4;
    force = 0.34;
    impactKind = 'siegeMissile';
    splashRadius = 6;
  }

  const response = directionalImpactResponse({
    targetX: entity.transform.x,
    targetY: entity.transform.y,
    targetZ: entity.transform.z,
    targetRot: rot,
    targetRadius: entity.collider?.radius ?? entity.mover?.radius ?? 2.2,
    armor: entity.armor?.kind ?? 'light',
    force,
    fromX,
    fromY,
    fromZ,
    hitX: entity.transform.x,
    hitY: entity.transform.y,
    hitZ: entity.transform.z,
    splashRadius,
    trajectory,
  });
  const impulseX = response.directionX * response.impulseSpeed;
  const impulseZ = response.directionZ * response.impulseSpeed;

  if (!entity.flight && entity.mover) {
    const existing = entity.impactMomentum;
    const carry = existing ? 0.62 : 0;
    const infantry = entity.armor?.kind === 'infantry';
    const physicalScale = entity.playerControlled ? 1 : infantry ? 0.12 : 0.85;
    const throwBoost = infantry ? 1 : 1.55;
    const stagger = infantry && force > 0.18
      ? Math.min(1.28, 0.34 + force * 0.9)
      : 0;
    entity.impactMomentum = {
      x: Math.max(-8, Math.min(8, impulseX * physicalScale * throwBoost + (existing?.x ?? 0) * carry)),
      z: Math.max(-8, Math.min(8, impulseZ * physicalScale * throwBoost + (existing?.z ?? 0) * carry)),
      yaw: infantry
        ? Math.max(-1.25, Math.min(1.25, response.angularImpulse * 0.56 * physicalScale + (existing?.yaw ?? 0) * carry))
        : 0,
      ttl: Math.max(existing?.ttl ?? 0, 0.72 + force * 0.48, stagger),
      stagger: Math.max(existing?.stagger ?? 0, stagger),
    };
    if (entity.velocity) {
      entity.velocity.x += impulseX * 0.18;
      entity.velocity.z += impulseZ * 0.18;
    }
  }

  const damage = Math.max(4, Math.round((entity.health?.max ?? 100) * force * 0.035));
  const lethal = !entity.flight
    && entity.selectable?.type === 'tank'
    && scenario === 'side'
    && (entity.health?.current ?? 0) <= (entity.health?.max ?? 1) * 0.28;
  if (lethal && entity.health) {
    entity.health.current = 0;
    entity.destroyed = { remaining: 20 };
  }
  return {
    kind: 'impact-reaction',
    impactKind,
    force,
    fromX,
    fromY,
    fromZ,
    toX: entity.transform.x,
    toY: entity.transform.y,
    toZ: entity.transform.z,
    targetId: entity.id,
    targetLabel: entity.name ?? 'unit',
    targetType: entity.selectable?.type ?? 'tank',
    targetHealth: entity.health?.current,
    targetMaxHealth: entity.health?.max,
    damage: lethal ? Math.max(damage, entity.health?.max ?? damage) : damage,
    killed: lethal,
    trajectory,
    impactZone: response.zone,
    impulseX,
    impulseZ,
    verticalImpulse: response.verticalImpulse,
    angularImpulse: response.angularImpulse,
    topFactor: response.topFactor,
  };
}

function createImpactPreviewEvents(
  entity: Entity,
  scenario: ImpactPreview,
  sequence: number,
  inbound?: { fromX: number; fromY: number; fromZ: number },
): CombatEvent[] {
  const reaction = createImpactPreviewEvent(entity, scenario, sequence, inbound);
  const impulseLength = Math.hypot(reaction.impulseX ?? 0, reaction.impulseZ ?? 0) || 1;
  const dirX = (reaction.impulseX ?? 0) / impulseLength;
  const dirZ = (reaction.impulseZ ?? 0) / impulseLength;
  const nearOffset = scenario === 'near' ? 5.8 : 0;
  const impactX = reaction.toX - dirX * nearOffset;
  const impactZ = reaction.toZ - dirZ * nearOffset;
  const impactKind =
    scenario === 'top' ? 'agMissile-impact'
      : scenario === 'near' ? 'siegeMissile-impact'
        : 'tankMissile-impact';
  const impactFx: CombatEvent = {
    kind: impactKind,
    fromX: reaction.fromX,
    fromY: reaction.fromY,
    fromZ: reaction.fromZ,
    toX: impactX,
    toY: (reaction.toY ?? 0) + (scenario === 'top' ? 1.6 : 0.7),
    toZ: impactZ,
    sourceTeamId: 2,
    targetId: scenario === 'near' ? undefined : reaction.targetId,
    targetLabel: scenario === 'near' ? undefined : reaction.targetLabel,
    targetType: scenario === 'near' ? undefined : reaction.targetType,
    targetHealth: reaction.targetHealth,
    targetMaxHealth: reaction.targetMaxHealth,
    damage: reaction.damage,
    killed: false,
    trajectory: reaction.trajectory,
  };
  return [impactFx, reaction];
}

function createSmokePreviewStage(
  sim: ReturnType<typeof createGameSim>,
  armies: ArmyRuntime[],
  localTeam: number,
): SmokePreviewStage {
  const friendly = armies.find((army) => army.team === localTeam) ?? armies[0];
  const hostile = armies.find((army) => areTeamsHostile(sim, localTeam, army.team));
  const rawForward = hostile
    ? {
        x: hostile.base.transform.x - friendly.base.transform.x,
        z: hostile.base.transform.z - friendly.base.transform.z,
      }
    : { x: -friendly.base.transform.x, z: -friendly.base.transform.z };
  const length = Math.hypot(rawForward.x, rawForward.z) || 1;
  const forward = { x: rawForward.x / length, z: rawForward.z / length };
  const right = { x: forward.z, z: -forward.x };
  const stagingDistance = Math.min(104, Math.max(82, length * 0.32));
  const desiredFocus = {
    x: friendly.base.transform.x + forward.x * stagingDistance,
    z: friendly.base.transform.z + forward.z * stagingDistance,
  };
  const focusCell = sim.nav.nearestWalkableCell(desiredFocus.x, desiredFocus.z, 12);
  const focus = focusCell ? sim.nav.cellCenter(focusCell.x, focusCell.y) : desiredFocus;
  const pointAt = (offset: number): { x: number; z: number } => {
    const desired = { x: focus.x + right.x * offset, z: focus.z + right.z * offset };
    const cell = sim.nav.nearestWalkableCell(desired.x, desired.z, 8);
    return cell ? sim.nav.cellCenter(cell.x, cell.y) : desired;
  };
  return {
    focus,
    forward,
    right,
    points: {
      missile: pointAt(30),
      tank: pointAt(0),
      strategic: pointAt(-30),
    },
  };
}

function createSmokePreviewEvent(
  type: 'missile' | 'tank' | 'strategic',
  point: { x: number; z: number },
  hf: ReturnType<typeof generateHeightfield>,
): CombatEvent {
  const strategic = type === 'strategic';
  const destroyedTank = type === 'tank';
  const groundY = sampleHeight(hf, point.x, point.z) + 0.4;
  return {
    kind: strategic ? 'siegeMissile-impact' : 'tankMissile-impact',
    weaponKind: strategic ? 'strategicMissile' : 'tankMissile',
    fromX: point.x - 34,
    fromY: groundY + (strategic ? 32 : 9),
    fromZ: point.z - 24,
    toX: point.x,
    toY: groundY,
    toZ: point.z,
    sourceTeamId: 2,
    targetType: destroyedTank ? 'tank' : 'ground',
    targetLabel: destroyedTank ? 'Preview tank' : strategic ? 'Strategic impact zone' : 'Missile impact zone',
    targetHealth: destroyedTank ? 0 : strategic ? 20 : 82,
    targetMaxHealth: 100,
    damage: destroyedTank ? 100 : strategic ? 80 : 18,
    killed: destroyedTank,
    trajectory: strategic ? 'arc' : 'homing',
    impactScale: strategic ? 1.9 : destroyedTank ? 1.05 : 1,
  };
}

function createSmokePreviewPanel(): HTMLElement {
  document.querySelector('.smoke-preview')?.remove();
  const panel = document.createElement('section');
  panel.className = 'smoke-preview';
  panel.innerHTML = `
    <h1>Smoke effects showcase</h1>
    <p>Three staged impacts repeat automatically every 16 seconds. Watch each cloud rise, spread, and fade.</p>
    <ol>
      <li data-smoke-preview="missile"><strong>Left · Missile hit</strong>Compact 3–4 second smoke</li>
      <li data-smoke-preview="tank"><strong>Center · Tank destroyed</strong>Dark wreck plume for 5–8 seconds</li>
      <li data-smoke-preview="strategic"><strong>Right · Strategic impact</strong>Broad aftermath for 7–10 seconds</li>
    </ol>
  `;
  document.body.appendChild(panel);
  return panel;
}

function setSmokePreviewPanelState(panel: HTMLElement, active: 'missile' | 'tank' | 'strategic'): void {
  for (const item of Array.from(panel.querySelectorAll<HTMLElement>('[data-smoke-preview]'))) {
    item.classList.toggle('is-active', item.dataset.smokePreview === active);
  }
}

function spawnDurabilityPreview(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  armies: ArmyRuntime[],
  localTeam: number,
): DurabilityPreviewScene | undefined {
  const friendly = armies.find((army) => army.team === localTeam) ?? armies[0];
  const hostile = armies.find((army) => areTeamsHostile(sim, localTeam, army.team));
  if (!friendly || !hostile) return undefined;

  const rawForwardX = hostile.base.transform.x - friendly.base.transform.x;
  const rawForwardZ = hostile.base.transform.z - friendly.base.transform.z;
  const forwardLength = Math.hypot(rawForwardX, rawForwardZ) || 1;
  const forward = { x: rawForwardX / forwardLength, z: rawForwardZ / forwardLength };
  const right = { x: forward.z, z: -forward.x };
  const occupied: Array<{ x: number; z: number; radius: number }> = [];
  const units: Entity[] = [];
  const squads: DurabilityPreviewSquad[] = [];
  const squadPlans: Array<{
    kind: DurabilityPreviewSquad['kind'];
    label: string;
    unitKind: Extract<UnitKind, 'scout-tank' | 'tank' | 'siege-tank'>;
    weaponKind: WeaponKind;
    lane: number;
    depth: number;
  }> = [
    { kind: 'jackal', label: 'JACKAL ×3', unitKind: 'scout-tank', weaponKind: 'scoutMissile', lane: -20, depth: 78 },
    { kind: 'm17', label: 'M-17 ×3', unitKind: 'tank', weaponKind: 'tankMissile', lane: 0, depth: 84 },
    { kind: 'mauler', label: 'MAULER ×3', unitKind: 'siege-tank', weaponKind: 'siegeMissile', lane: 22, depth: 94 },
  ];

  for (const plan of squadPlans) {
    const squadUnits: Entity[] = [];
    for (let index = 0; index < 3; index++) {
      const side = plan.lane + (index - 1) * 6.5;
      const targetX = hostile.base.transform.x - forward.x * plan.depth + right.x * side;
      const targetZ = hostile.base.transform.z - forward.z * plan.depth + right.z * side;
      const point = cinematicGroundPoint(
        sim,
        targetX,
        targetZ,
        cinematicUnitRadius(plan.unitKind),
        occupied,
      );
      if (!point) continue;
      const entity = spawnCinematicUnit(sim, hf, plan.unitKind, point.x, point.z, localTeam);
      entity.name = `${plan.label.replace(' ×3', '')} TEST ${index + 1}`;
      orientCinematicUnit(entity, forward);
      squadUnits.push(entity);
      units.push(entity);
    }
    squads.push({ kind: plan.kind, label: plan.label, weaponKind: plan.weaponKind, units: squadUnits });
  }

  const targets = buildings(sim, hostile.team)
    .filter((entity) => entity.health && !entity.destroyed)
    .sort((a, b) => durabilityTargetOrder(a) - durabilityTargetOrder(b));
  const m17 = squads.find((squad) => squad.kind === 'm17');
  if (m17?.units.length) setSelected(sim, m17.units, false, localTeam);

  return {
    units,
    squads,
    targets,
    focus: { x: hostile.base.transform.x, z: hostile.base.transform.z },
    forward,
    right,
  };
}

function durabilityTargetOrder(entity: Entity): number {
  const order = [
    'command-yard',
    'power-plant',
    'refinery',
    'barracks',
    'factory',
    'helipad',
    'wall',
    'guard-tower',
    'aa-tower',
  ];
  const index = order.indexOf(entity.building?.kind ?? '');
  return index < 0 ? order.length : index;
}

function durabilityTargetLabel(entity: Entity): string {
  const kind = entity.building?.kind;
  if (kind === 'command-yard') return 'Command HQ';
  if (kind && kind in STRUCTURES) return STRUCTURES[kind as StructureKind].label;
  return entity.name ?? 'Building';
}

function createDurabilityPreviewPanel(
  scene: DurabilityPreviewScene,
  sim: ReturnType<typeof createGameSim>,
  localTeam: number,
  focusTarget: (target: Entity) => void,
): { update: () => void } {
  const panel = document.createElement('aside');
  panel.className = 'durability-lab';
  panel.setAttribute('aria-label', 'Building durability test controls');
  panel.innerHTML = `
    <header class="durability-lab__header">
      <div class="durability-lab__eyebrow">LOCAL QA RANGE · DAMAGE IS LIVE</div>
      <h2>BUILDING DURABILITY LAB</h2>
      <p>Choose three matching tanks, press <strong>V</strong>, then fire at a building. Click a building row to frame it.</p>
    </header>
  `;

  const controls = document.createElement('div');
  controls.className = 'durability-lab__controls';
  const squadButtons = new Map<DurabilityPreviewSquad['kind'], HTMLButtonElement>();
  let activeSquad = scene.squads.find((squad) => squad.kind === 'm17') ?? scene.squads[0];
  for (const squad of scene.squads) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = squad.label;
    button.title = `Select the ${squad.label.toLowerCase()} test squad`;
    button.onclick = (event) => {
      event.preventDefault();
      event.stopPropagation();
      const living = squad.units.filter((entity) => !entity.destroyed && sim.world.has(entity));
      setSelected(sim, living, false, localTeam);
      activeSquad = squad;
      update();
    };
    controls.appendChild(button);
    squadButtons.set(squad.kind, button);
  }
  panel.appendChild(controls);

  const targets = document.createElement('div');
  targets.className = 'durability-lab__targets';
  const targetRows = scene.targets.map((target) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'durability-lab__target';
    const name = document.createElement('span');
    name.className = 'durability-lab__target-name';
    name.textContent = durabilityTargetLabel(target);
    const hp = document.createElement('span');
    hp.className = 'durability-lab__target-hp';
    const bar = document.createElement('span');
    bar.className = 'durability-lab__bar';
    const fill = document.createElement('span');
    fill.className = 'durability-lab__bar-fill';
    bar.appendChild(fill);
    const estimate = document.createElement('span');
    estimate.className = 'durability-lab__estimate';
    row.append(name, hp, bar, estimate);
    row.onclick = (event) => {
      event.preventDefault();
      event.stopPropagation();
      focusTarget(target);
    };
    targets.appendChild(row);
    return { target, row, hp, fill, estimate };
  });
  panel.appendChild(targets);

  const footer = document.createElement('footer');
  footer.className = 'durability-lab__footer';
  const hint = document.createElement('span');
  hint.textContent = 'Best-case estimates assume every direct missile registers.';
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'durability-lab__reset';
  reset.textContent = 'RESET RANGE';
  reset.onclick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    location.reload();
  };
  footer.append(hint, reset);
  panel.appendChild(footer);
  panel.onpointerdown = (event) => event.stopPropagation();
  panel.onwheel = (event) => event.stopPropagation();
  document.body.appendChild(panel);

  const update = (): void => {
    for (const [kind, button] of squadButtons) button.classList.toggle('is-active', kind === activeSquad?.kind);
    const weapon = activeSquad ? WEAPONS[activeSquad.weaponKind] : undefined;
    const damage = activeSquad ? damageForArmor(activeSquad.weaponKind, 'building') : 0;
    const livingAttackers = activeSquad?.units.filter((entity) => !entity.destroyed && sim.world.has(entity)).length ?? 0;
    for (const item of targetRows) {
      const health = item.target.health;
      const current = Math.max(0, Math.ceil(health?.current ?? 0));
      const max = Math.max(1, Math.ceil(health?.max ?? 1));
      const fraction = Math.max(0, Math.min(1, current / max));
      const destroyed = !!item.target.destroyed || current <= 0;
      item.row.classList.toggle('is-destroyed', destroyed);
      item.hp.textContent = destroyed ? 'DESTROYED' : `${current} / ${max} HP`;
      item.fill.style.transform = `scaleX(${fraction})`;
      if (damage > 0 && weapon && livingAttackers > 0) {
        const directHits = Math.ceil(max / damage);
        const bestCaseSeconds = (directHits * weapon.cooldown) / livingAttackers;
        item.estimate.textContent =
          `${activeSquad?.label}: ${damage.toFixed(1)} damage/hit · ${directHits} missiles · ~${bestCaseSeconds.toFixed(0)}s best case`;
      } else {
        item.estimate.textContent = 'No living attackers in this squad';
      }
    }
  };
  update();
  return { update };
}

function spawnImpactMovementDemo(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  armies: ArmyRuntime[],
  localTeam: number,
): ImpactMovementDemoScene | undefined {
  const friendly = armies.find((army) => army.team === localTeam) ?? armies[0];
  const hostile = armies.find((army) => areTeamsHostile(sim, localTeam, army.team));
  if (!friendly || !hostile) return undefined;

  const rawForwardX = hostile.base.transform.x - friendly.base.transform.x;
  const rawForwardZ = hostile.base.transform.z - friendly.base.transform.z;
  const forwardLength = Math.hypot(rawForwardX, rawForwardZ) || 1;
  const forward = { x: rawForwardX / forwardLength, z: rawForwardZ / forwardLength };
  const right = { x: forward.z, z: -forward.x };
  const midpoint = {
    x: (friendly.base.transform.x + hostile.base.transform.x) * 0.5,
    z: (friendly.base.transform.z + hostile.base.transform.z) * 0.5,
  };
  const focusCell = sim.nav.nearestWalkableCell(midpoint.x, midpoint.z, 100)
    ?? sim.nav.nearestWalkableCellGlobal(midpoint.x, midpoint.z);
  const focus = focusCell ? sim.nav.cellCenter(focusCell.x, focusCell.y) : midpoint;
  const routeA = { x: focus.x - forward.x * 68, z: focus.z - forward.z * 68 };
  const routeB = { x: focus.x + forward.x * 68, z: focus.z + forward.z * 68 };
  const occupied: Array<{ x: number; z: number; radius: number }> = [];
  const tanks: Entity[] = [];
  const infantry: Entity[] = [];
  const aircraft: Entity[] = [];
  const tankKinds: UnitKind[] = ['scout-tank', 'tank', 'tank', 'siege-tank'];
  const tankHealth = [1, 0.74, 0.49, 0.24];
  const infantryKinds: UnitKind[] = [
    'infantry',
    'grenadier',
    'rocket-infantry',
    'infantry',
    'sniper',
    'infantry',
    'rocket-infantry',
    'grenadier',
  ];

  tankKinds.forEach((kind, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const point = cinematicGroundPoint(
      sim,
      routeA.x + right.x * (col === 0 ? -6 : 6) - forward.x * row * 9,
      routeA.z + right.z * (col === 0 ? -6 : 6) - forward.z * row * 9,
      cinematicUnitRadius(kind),
      occupied,
    );
    if (!point) return;
    const entity = spawnCinematicUnit(sim, hf, kind, point.x, point.z, friendly.team);
    orientCinematicUnit(entity, forward);
    setPreviewHealth(entity, tankHealth[index]);
    tanks.push(entity);
  });

  infantryKinds.forEach((kind, index) => {
    const side = (index % 4 - 1.5) * 3.6;
    const depth = Math.floor(index / 4) * 4.4;
    const point = cinematicGroundPoint(
      sim,
      routeA.x + right.x * side + forward.x * (10 - depth),
      routeA.z + right.z * side + forward.z * (10 - depth),
      cinematicUnitRadius(kind),
      occupied,
    );
    if (!point) return;
    const entity = spawnCinematicUnit(sim, hf, kind, point.x, point.z, friendly.team);
    orientCinematicUnit(entity, forward);
    infantry.push(entity);
  });

  const aircraftKinds: UnitKind[] = ['wasp', 'vulture', 'hammerhead'];
  const aircraftHealth = [0.74, 0.49, 0.24];
  aircraftKinds.forEach((kind, index) => {
    const lane = (index - 1) * 17;
    const entity = spawnCinematicUnit(
      sim,
      hf,
      kind,
      routeA.x + forward.x * (18 - index * 5) + right.x * lane,
      routeA.z + forward.z * (18 - index * 5) + right.z * lane,
      friendly.team,
    );
    orientCinematicUnit(entity, forward);
    setPreviewHealth(entity, aircraftHealth[index]);
    aircraft.push(entity);
  });

  const groundUnits = [...tanks, ...infantry];
  const units = [...groundUnits, ...aircraft];
  return { units, tanks, infantry, aircraft, focus, routeA, routeB, forward, right };
}

function setPreviewHealth(entity: Entity, fraction: number): void {
  if (!entity.health) return;
  entity.health.current = Math.max(1, entity.health.max * Math.max(0, Math.min(1, fraction)));
}

function createImpactMovementDemoPanel(): {
  announce: (scenario: ImpactPreview, target: Entity, shot?: number, total?: number) => void;
  announceInbound: (target: Entity, flank: 1 | -1) => void;
} {
  const panel = document.createElement('aside');
  panel.style.cssText =
    'position:fixed;left:22px;top:22px;z-index:18;width:min(330px,calc(100vw - 44px));pointer-events:none;' +
    'border:1px solid rgba(157,229,196,.7);border-left:4px solid #78b99e;background:rgba(8,13,13,.88);' +
    'box-shadow:0 14px 38px rgba(0,0,0,.42);padding:13px 15px;color:#e5ece8;font-family:ui-monospace,Menlo,monospace;';
  const eyebrow = document.createElement('div');
  eyebrow.textContent = 'FIELD TEST · TANK MISSILE HITS';
  eyebrow.style.cssText = 'font-size:9px;letter-spacing:.18em;color:#9de5c4;margin-bottom:6px;';
  const title = document.createElement('div');
  title.textContent = 'THROW · FLIP · NO SPIN';
  title.style.cssText = 'font-size:17px;font-weight:900;letter-spacing:.08em;color:#fff;margin-bottom:9px;';
  const status = document.createElement('div');
  status.textContent = 'HOLDING · SIDE MISSILE INBOUND';
  status.style.cssText =
    'border-top:1px solid rgba(157,229,196,.28);border-bottom:1px solid rgba(157,229,196,.28);' +
    'padding:8px 0;color:#9de5c4;font-size:12px;font-weight:800;letter-spacing:.09em;';
  const note = document.createElement('div');
  note.textContent = 'Missiles alternate left and right. The hull throws away from that flank. Select a tank to drive it yourself.';
  note.style.cssText = 'font-size:9px;line-height:1.5;color:#aebbb5;margin-top:8px;';
  panel.append(eyebrow, title, status, note);
  document.body.appendChild(panel);

  return {
    announce: (scenario, target, shot, total) => {
      const scenarioLabel =
        scenario === 'side' ? 'HIT · THROW'
          : scenario === 'top' ? 'TOP-DOWN STRIKE'
            : scenario === 'near' ? 'NEAR MISS'
              : `MISSILE SALVO${shot && total ? ` ${shot}/${total}` : ''}`;
      status.textContent = `${scenarioLabel} · ${unitDisplayName(target).toUpperCase()}`;
      status.style.color = scenario === 'near' ? '#9fd8ff' : scenario === 'top' ? '#ff9c6a' : '#9de5c4';
    },
    announceInbound: (target, flank) => {
      status.textContent = `INBOUND · ${flank > 0 ? 'RIGHT' : 'LEFT'} FLANK MISSILE · ${unitDisplayName(target).toUpperCase()}`;
      status.style.color = '#ff9a4a';
    },
  };
}

function spawnCinematicWar(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  armies: ArmyRuntime[],
  localTeam: number,
  staged = false,
): CinematicWarScene | undefined {
  const friendly = armies.find((army) => army.team === localTeam) ?? armies[0];
  const hostile = armies.find((army) => areTeamsHostile(sim, localTeam, army.team));
  if (!friendly || !hostile) return undefined;

  const rawForwardX = hostile.base.transform.x - friendly.base.transform.x;
  const rawForwardZ = hostile.base.transform.z - friendly.base.transform.z;
  const forwardLength = Math.hypot(rawForwardX, rawForwardZ) || 1;
  const forward = { x: rawForwardX / forwardLength, z: rawForwardZ / forwardLength };
  const right = { x: forward.z, z: -forward.x };
  const midpoint = {
    x: (friendly.base.transform.x + hostile.base.transform.x) * 0.5,
    z: (friendly.base.transform.z + hostile.base.transform.z) * 0.5,
  };
  const focusCell = sim.nav.nearestWalkableCell(midpoint.x, midpoint.z, 80)
    ?? sim.nav.nearestWalkableCellGlobal(midpoint.x, midpoint.z);
  const focus = focusCell ? sim.nav.cellCenter(focusCell.x, focusCell.y) : midpoint;
  const occupied: Array<{ x: number; z: number; radius: number }> = [];
  const units: Entity[] = [];
  const localAircraft: Entity[] = [];

  const spawnForce = (army: ArmyRuntime, toward: { x: number; z: number }): void => {
    const toFront={x:focus.x-army.base.transform.x,z:focus.z-army.base.transform.z};
    const toFrontLength=Math.hypot(toFront.x,toFront.z)||1;
    const teamForward=army===friendly?forward:army===hostile?{x:-forward.x,z:-forward.z}:{x:toFront.x/toFrontLength,z:toFront.z/toFrontLength};
    const teamRight = { x: teamForward.z, z: -teamForward.x };
    const frontDistance = staged ? 112 : 54;
    const frontAnchor = {
      x: focus.x - teamForward.x * frontDistance,
      z: focus.z - teamForward.z * frontDistance,
    };
    const ground: Entity[] = [];
    const aircraft: Entity[] = [];
    const armorKinds: UnitKind[] = [
      'scout-tank', 'tank', 'tank', 'siege-tank', 'tank', 'scout-tank',
      'siege-tank', 'tank', 'scout-tank', 'tank', 'tank', 'siege-tank',
    ];
    const infantryKinds: UnitKind[] = [
      'infantry', 'rocket-infantry', 'grenadier', 'infantry', 'sniper',
      'rocket-infantry', 'infantry', 'grenadier', 'sniper', 'rocket-infantry',
    ];
    const aircraftKinds: UnitKind[] = ['wasp', 'vulture', 'hammerhead', 'vulture'];

    armorKinds.forEach((kind, index) => {
      const col = index % 6;
      const row = Math.floor(index / 6);
      const point = cinematicGroundPoint(
        sim,
        frontAnchor.x + teamRight.x * (col - 2.5) * 8.4 - teamForward.x * row * 9,
        frontAnchor.z + teamRight.z * (col - 2.5) * 8.4 - teamForward.z * row * 9,
        cinematicUnitRadius(kind),
        occupied,
      );
      if (!point) return;
      const entity = spawnCinematicUnit(sim, hf, kind, point.x, point.z, army.team);
      orientCinematicUnit(entity, teamForward);
      ground.push(entity);
      units.push(entity);
    });

    infantryKinds.forEach((kind, index) => {
      const col = index % 5;
      const row = Math.floor(index / 5);
      const point = cinematicGroundPoint(
        sim,
        frontAnchor.x + teamForward.x * 14 + teamRight.x * (col - 2) * 4.2 - teamForward.x * row * 4.8,
        frontAnchor.z + teamForward.z * 14 + teamRight.z * (col - 2) * 4.2 - teamForward.z * row * 4.8,
        cinematicUnitRadius(kind),
        occupied,
      );
      if (!point) return;
      const entity = spawnCinematicUnit(sim, hf, kind, point.x, point.z, army.team);
      orientCinematicUnit(entity, teamForward);
      ground.push(entity);
      units.push(entity);
    });

    aircraftKinds.forEach((kind, index) => {
      const x = frontAnchor.x - teamForward.x * (24 + index * 5) + teamRight.x * (index - 1.5) * 13;
      const z = frontAnchor.z - teamForward.z * (24 + index * 5) + teamRight.z * (index - 1.5) * 13;
      const entity = spawnCinematicUnit(sim, hf, kind, x, z, army.team);
      orientCinematicUnit(entity, teamForward);
      aircraft.push(entity);
      units.push(entity);
      if (army.team === localTeam) localAircraft.push(entity);
    });

    const reinforcementKinds: UnitKind[] = [
      'scout-tank', 'tank', 'siege-tank', 'tank',
      'rocket-infantry', 'grenadier', 'tank', 'scout-tank',
    ];
    reinforcementKinds.forEach((kind, index) => {
      const col = index % 4;
      const row = Math.floor(index / 4);
      const point = cinematicGroundPoint(
        sim,
        frontAnchor.x + teamRight.x * (col - 1.5) * 8.6 - teamForward.x * (102 + row * 9),
        frontAnchor.z + teamRight.z * (col - 1.5) * 8.6 - teamForward.z * (102 + row * 9),
        cinematicUnitRadius(kind),
        occupied,
      );
      if (!point) return;
      const entity = spawnCinematicUnit(sim, hf, kind, point.x, point.z, army.team);
      orientCinematicUnit(entity, teamForward);
      ground.push(entity);
      units.push(entity);
    });

    const convoy = [
      ...spawnStartingTanks(sim, hf, army.base.transform.x, army.base.transform.z, army.team, 10),
      ...spawnStartingInfantry(sim, hf, army.base.transform.x, army.base.transform.z, army.team),
    ];
    units.push(...convoy);

    if (!staged) {
      issueMoveOrder(sim, ground, toward.x, toward.z, true);
      issueMoveOrder(sim, aircraft, toward.x, toward.z, true);
      issueMoveOrder(sim, convoy, focus.x, focus.z, true);
    }
  };

  const friendlyTarget = { x: focus.x + forward.x * 82, z: focus.z + forward.z * 82 };
  const hostileTarget = { x: focus.x - forward.x * 82, z: focus.z - forward.z * 82 };
  spawnForce(friendly, friendlyTarget);
  spawnForce(hostile, hostileTarget);
  if(!staged)for(const army of armies.filter(a=>a!==friendly&&a!==hostile))spawnForce(army,focus);

  if (staged) {
    const openingCommand = units
      .filter((entity) => entity.team?.id === localTeam && entity.mover && !entity.flight && !entity.destroyed)
      .slice(0, 12);
    setSelected(sim, openingCommand, false, localTeam);
  }

  return {
    units,
    localAircraft,
    focus,
    friendlyBase: { x: friendly.base.transform.x, z: friendly.base.transform.z },
    forward,
    right,
  };
}

function cinematicGroundPoint(
  sim: ReturnType<typeof createGameSim>,
  targetX: number,
  targetZ: number,
  radius: number,
  occupied: Array<{ x: number; z: number; radius: number }>,
): { x: number; z: number } | undefined {
  for (let ring = 0; ring <= 8; ring++) {
    const samples = ring === 0 ? 1 : 12;
    for (let step = 0; step < samples; step++) {
      const angle = samples === 1 ? 0 : (step / samples) * Math.PI * 2;
      const probeX = targetX + Math.cos(angle) * ring * 3.2;
      const probeZ = targetZ + Math.sin(angle) * ring * 3.2;
      const cell = sim.nav.nearestWalkableCell(probeX, probeZ, 4);
      if (!cell) continue;
      const point = sim.nav.cellCenter(cell.x, cell.y);
      if (Math.hypot(point.x - probeX, point.z - probeZ) > 6) continue;
      if (occupied.some((other) => Math.hypot(point.x - other.x, point.z - other.z) < radius + other.radius + 0.8)) {
        continue;
      }
      occupied.push({ x: point.x, z: point.z, radius });
      return point;
    }
  }
  return undefined;
}

function cinematicUnitRadius(kind: UnitKind): number {
  if (kind === 'siege-tank') return 2.7;
  if (kind === 'tank') return 2.2;
  if (kind === 'scout-tank') return 1.9;
  return 1.1;
}

function spawnCinematicUnit(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  kind: UnitKind,
  x: number,
  z: number,
  team: number,
): Entity {
  const prefix = team === 1 ? 'Dominion' : 'Ash';
  if (kind === 'scout-tank') return spawnScoutTankAt(sim, x, z, `${prefix} Jackal`, team);
  if (kind === 'tank') return spawnTankAt(sim, x, z, `${prefix} M-17`, team);
  if (kind === 'siege-tank') return spawnSiegeTankAt(sim, x, z, `${prefix} Mauler`, team);
  if (kind === 'artillery') return spawnArtilleryAt(sim,x,z,`${prefix} Field Gun`,team);
  if (kind === 'wasp') return spawnWaspAt(sim, hf, x, z, `${prefix} Wasp`, team);
  if (kind === 'vulture') return spawnVultureAt(sim, hf, x, z, `${prefix} Vulture`, team);
  if (kind === 'hammerhead') return spawnHammerheadAt(sim, hf, x, z, `${prefix} Hammerhead`, team);
  return spawnInfantryAt(sim, x, z, team, kind);
}

function orientCinematicUnit(entity: Entity, forward: { x: number; z: number }): void {
  const yaw = Math.atan2(forward.x, forward.z);
  entity.transform.rot = yaw;
  entity.previousTransform.rot = yaw;
  if (entity.turret) entity.turret.yaw = yaw;
}

function applyCinematicCamera(
  rig: RtsCameraRig,
  scene: CinematicWarScene,
  shot: Exclude<CinematicShot, 'air'>,
): void {
  if (shot === 'frontline') {
    rig.focusOn(
      scene.focus.x,
      scene.focus.z,
      {
        x: scene.focus.x - scene.forward.x * 78 + scene.right.x * 72,
        z: scene.focus.z - scene.forward.z * 78 + scene.right.z * 72,
      },
      88,
      -16,
    );
    return;
  }
  if (shot === 'base') {
    const focusX = scene.friendlyBase.x + scene.forward.x * 25;
    const focusZ = scene.friendlyBase.z + scene.forward.z * 25;
    rig.focusOn(
      focusX,
      focusZ,
      {
        x: scene.friendlyBase.x - scene.forward.x * 90 + scene.right.x * 82,
        z: scene.friendlyBase.z - scene.forward.z * 90 + scene.right.z * 82,
      },
      126,
      -8,
    );
    return;
  }
  rig.focusOn(
    scene.focus.x,
    scene.focus.z,
    {
      x: scene.focus.x - scene.forward.x * 132 + scene.right.x * 105,
      z: scene.focus.z - scene.forward.z * 132 + scene.right.z * 105,
    },
    168,
    -4,
  );
}

function seedCinematicBase(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  economy: ReturnType<typeof createEconomy>,
  base: ReturnType<typeof createInitialBase>,
): void {
  seedTestStartBase(sim, hf, economy, base);
  const reservePowerOffsets = [
    { x: -76, z: -38 },
    { x: 76, z: 34 },
    { x: -74, z: 68 },
  ];
  for (const offset of reservePowerOffsets) {
    economy.readyStructure = 'power-plant';
    const placement = findValidTestPlacement(
      sim,
      hf,
      economy,
      base.transform.x,
      base.transform.z,
      'power-plant',
      [offset],
    );
    if (!placement) {
      economy.readyStructure = undefined;
      continue;
    }
    const placed = placeStructure(sim, hf, economy, placement);
    if (placed?.building) placed.building.buildProgress = 1;
  }
  economy.readyStructure = undefined;
  economy.selectedStructure = undefined;
  economy.placement = undefined;
}

function seedTestStartBase(sim: ReturnType<typeof createGameSim>, hf: ReturnType<typeof generateHeightfield>, economy: ReturnType<typeof createEconomy>, base: ReturnType<typeof createInitialBase>): void {
  const placements: Array<{ kind: StructureKind; offsets: Array<{ x: number; z: number }> }> = [
    { kind: 'power-plant', offsets: [{ x: -30, z: -10 }, { x: -34, z: 18 }, { x: 22, z: -30 }] },
    { kind: 'refinery', offsets: [{ x: 30, z: -6 }, { x: 38, z: 24 }, { x: -44, z: -28 }] },
    { kind: 'barracks', offsets: [{ x: -28, z: 28 }, { x: -52, z: 16 }, { x: 18, z: 34 }] },
    { kind: 'factory', offsets: [{ x: 34, z: 32 }, { x: 56, z: 4 }, { x: -20, z: 52 }] },
    { kind: 'helipad', offsets: [{ x: -38, z: 58 }, { x: 10, z: 62 }, { x: 64, z: 38 }] },
    { kind: 'wall', offsets: [{ x: 2, z: -44 }, { x: -12, z: -44 }, { x: 16, z: -44 }] },
    { kind: 'guard-tower', offsets: [{ x: 52, z: -32 }, { x: -56, z: -8 }, { x: 58, z: 58 }] },
    { kind: 'aa-tower', offsets: [{ x: 68, z: -4 }, { x: -68, z: 30 }, { x: 28, z: 76 }] },
  ];
  for (const item of placements) {
    const definition = STRUCTURES[item.kind];
    if (!doctrineAllows(definition.doctrine, economy.doctrine, item.kind)) continue;
    economy.readyStructure = item.kind;
    const placement = findValidTestPlacement(sim, hf, economy, base.transform.x, base.transform.z, item.kind, item.offsets);
    if (!placement) {
      console.warn(`[test-start] could not place ${item.kind}`);
      economy.readyStructure = undefined;
      continue;
    }
    const placed = placeStructure(sim, hf, economy, placement);
    if (placed?.building) placed.building.buildProgress = 1;
  }
  economy.readyStructure = undefined;
  economy.selectedStructure = undefined;
  economy.placement = undefined;
}

function seedMissileDoctrinePreview(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  armies: ArmyRuntime[],
  localTeam: number,
): void {
  const local = armies.find((army) => army.team === localTeam);
  if (!local) return;
  local.economy.doctrine = 'missile-command';
  local.economy.strategicMissileLevel = 1;
  local.economy.strategicAccuracyLevel = 0;
  local.economy.emberDroneQuantityLevel = 1;
  local.economy.emberDroneWarheadLevel = 1;
  // The regular test base intentionally runs close to its power ceiling. Give
  // this focused scenario enough generation to operate both strategic systems.
  placePreviewStructure(sim, hf, local.economy, local.base, 'power-plant', [
    { x: -82, z: -34 }, { x: 82, z: -34 }, { x: -86, z: 34 },
  ]);
  placePreviewStructure(sim, hf, local.economy, local.base, 'power-plant', [
    { x: 82, z: 34 }, { x: -88, z: 0 }, { x: 88, z: 0 },
  ]);
  placePreviewStructure(sim, hf, local.economy, local.base, 'intelligence-center', [
    { x: -62, z: -52 }, { x: 54, z: -58 }, { x: -72, z: 8 },
  ]);
  const missileSilo = placePreviewStructure(sim, hf, local.economy, local.base, 'strategic-silo', [
    { x: 66, z: 48 }, { x: -70, z: 52 }, { x: 74, z: -42 },
  ]);
  for (const defender of armies.filter((army) => army.team !== localTeam)) {
    placePreviewStructure(sim, hf, defender.economy, defender.base, 'skylance-ciws', [
      { x: -52, z: -28 }, { x: 52, z: -28 }, { x: -58, z: 26 },
    ]);
    placePreviewStructure(sim, hf, defender.economy, defender.base, 'skylance-ciws', [
      { x: 52, z: 28 }, { x: -24, z: -58 }, { x: 24, z: 58 },
    ]);
  }
  // The focused preview includes two short-range Skylance batteries per
  // defender so the player can compare defended and undefended impact zones.
  local.economy.credits = Math.max(local.economy.credits, 15000);
  if (missileSilo) setSelected(sim, [missileSilo], false, localTeam);
}

function seedSoundBattleDefenses(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  armies: ArmyRuntime[],
  localTeam: number,
): void {
  for (const army of armies) {
    army.economy.credits = Math.max(army.economy.credits, army.team === localTeam ? 50000 : 30000);
    if (army.team === localTeam) continue;
    placePreviewStructure(sim, hf, army.economy, army.base, 'missile-defense', [
      { x: -68, z: -46 },
      { x: 68, z: -46 },
      { x: -76, z: 18 },
      { x: 76, z: 18 },
    ]);
  }
}

function placePreviewStructure(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  economy: ReturnType<typeof createEconomy>,
  base: ReturnType<typeof createInitialBase>,
  kind: StructureKind,
  offsets: Array<{ x: number; z: number }>,
): Entity | undefined {
  economy.readyStructure = kind;
  const placement = findValidTestPlacement(sim, hf, economy, base.transform.x, base.transform.z, kind, offsets);
  if (!placement) {
    economy.readyStructure = undefined;
    return undefined;
  }
  const placed = placeStructure(sim, hf, economy, placement);
  if (placed?.building) placed.building.buildProgress = 1;
  economy.readyStructure = undefined;
  economy.selectedStructure = undefined;
  economy.placement = undefined;
  return placed;
}

function initialPlacementPoint(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  economy: ReturnType<typeof createEconomy>,
  base: ReturnType<typeof createInitialBase>,
  kind: StructureKind,
): { x: number; z: number } {
  const offsets = [
    { x: 24, z: -10 },
    { x: -24, z: -10 },
    { x: 24, z: 18 },
    { x: -24, z: 18 },
    { x: 0, z: -28 },
    { x: 0, z: 30 },
    { x: 38, z: 0 },
    { x: -38, z: 0 },
    { x: 42, z: 24 },
    { x: -42, z: 24 },
    { x: 42, z: -24 },
    { x: -42, z: -24 },
  ];
  for (const offset of offsets) {
    const x = base.transform.x + offset.x;
    const z = base.transform.z + offset.z;
    if (updatePlacement(sim, hf, kind, x, z, economy.team, economy).valid) return { x, z };
  }
  return { x: base.transform.x + 30, z: base.transform.z };
}

function findValidTestPlacement(
  sim: ReturnType<typeof createGameSim>,
  hf: ReturnType<typeof generateHeightfield>,
  economy: ReturnType<typeof createEconomy>,
  baseX: number,
  baseZ: number,
  kind: StructureKind,
  offsets: Array<{ x: number; z: number }>,
): ReturnType<typeof updatePlacement> | undefined {
  const probes = [
    ...offsets,
    ...offsets.flatMap((offset) => [
      { x: offset.x + 12, z: offset.z },
      { x: offset.x - 12, z: offset.z },
      { x: offset.x, z: offset.z + 12 },
      { x: offset.x, z: offset.z - 12 },
    ]),
  ];
  for (const offset of probes) {
    const placement = updatePlacement(sim, hf, kind, baseX + offset.x, baseZ + offset.z, economy.team);
    if (placement.valid) return placement;
  }
  return undefined;
}

async function start(): Promise<void> {
  applyGraphicsPreference();
  const params = new URLSearchParams(location.search);
  if (import.meta.env.DEV && params.get('battlefield-demo') === '1') {
    const { showBattlefieldDemo } = await import('./dev/battlefieldDemo');
    await showBattlefieldDemo();
    return;
  }
  if (import.meta.env.DEV && params.get('code-red-thumbnails') === '1') {
    const { showCodeRedThumbnails } = await import('./dev/codeRedThumbnails');
    await showCodeRedThumbnails();
    return;
  }
  if (import.meta.env.DEV && params.get('code-red-models') === '1') {
    const { showCodeRedStudio } = await import('./dev/codeRedStudio');
    await showCodeRedStudio();
    return;
  }
  if (import.meta.env.DEV && params.get('thumbnail-studio') === '1') {
    const { showThumbnailStudio } = await import('./dev/thumbnailStudio');
    await showThumbnailStudio();
    return;
  }
  const sfxPreview = params.get('sfx-preview');
  if (!isPublicHost(location.hostname) && (sfxPreview === 'all' || sfxPreview === 'strategic')) {
    showSfxPreview();
    return;
  }
  const startMode = params.get('start');
  if (import.meta.env.DEV && !isPublicHost(location.hostname) && (startMode === 'reaper-preview' || startMode === 'b2-preview')) {
    const settings = initialSettings(params);
    settings.armyDoctrines[0] = 'expeditionary-force';
    const defended = startMode === 'b2-preview' && params.get('defended') === '1';
    if (defended) settings.armyDoctrines[1] = 'missile-command';
    await boot({
      ...settings,
      ...(defended ? { armyCount: 2, armySides: defaultArmySides() } : {}),
      campaign: undefined,
      combatMode: defended ? 'assisted' : 'manual',
    }, startMode === 'b2-preview' ? 'bomber' : 'hammerhead');
    return;
  }
  sendTelemetryEvent('session-start');
  showHowToPlayWidget();
  if (!isPublicHost(location.hostname) && params.get('guide-preview') === '1') {
    openHowToPlay();
    return;
  }
  let inviteRoom = roomFromInvite(params);
  const mobileViewport = new MobileAppViewport();
  mobileViewport.activate();
  const settings = initialSettings(params);
  if(import.meta.env.DEV && params.get('start')==='town' && !isPublicHost(location.hostname)){
    window.sessionStorage.removeItem(AUTOSTART_STORAGE_KEY);
    const spawnSlots=defaultSpawnSlots();
    [spawnSlots[0],spawnSlots[1]]=[2,1];
    await boot({...settings,campaign:undefined,debug:false,mapId:'bellavista',mapSize:'small',seed:78011,
      terrainLayout:'classic',terrainRelief:100,weather:'clear',timeOfDay:'day',oreAmount:100,
      armyCount:2,armySides:defaultArmySides(),armyDoctrines:defaultArmyDoctrines(),ai:'normal',aiStyle:'balanced',
      combatMode:'assisted',spawnSlots,spawnPoints:spawnPointsFromSlots(spawnSlots)});
    return;
  }
  if(import.meta.env.DEV && params.get('setup-preview')==='1' && params.get('town')==='1'){
    settings.mapId='bellavista';settings.mapSize='small';settings.terrainLayout='classic';settings.seed=78011;
    settings.spawnSlots=defaultSpawnSlots();settings.spawnPoints=spawnPointsFromSlots(settings.spawnSlots);
    settings.armyCount=2;settings.ai='normal';settings.combatMode='assisted';settings.debug=false;
  }
  if (!isPublicHost(location.hostname) && params.get('start') === 'debrief-preview') {
    const app = document.getElementById('app');
    if (app) {
      app.style.background =
        'radial-gradient(circle at 66% 32%,rgba(136,92,32,.4),transparent 38%),linear-gradient(145deg,#17150f,#050909 70%)';
    }
    showOutcomeBanner('victory', settings, createDebriefPreviewSnapshot(settings.armyCount, settings.armySides));
    return;
  }
  const rematch = consumeMultiplayerRematch();
  if (rematch) {
    const client = new MultiplayerClient(rematch.server);
    const session = await client.join(rematch.roomCode, undefined, rematch.playerId);
    rememberActiveMultiplayerMatch(window.sessionStorage, {
      server: client.baseUrl,
      roomCode: session.room.code,
      playerId: session.player.id,
      room: session.room,
    });
    pendingMultiplayer = { client, session };
    await boot(settingsFromRoom(session.room));
    return;
  }
  let recoveryLanding: Promise<LandingIntent> | undefined;
  const activeMatch = readActiveMultiplayerMatch(window.sessionStorage);
  if (activeMatch && (!inviteRoom || inviteRoom === activeMatch.roomCode)) {
    startLandingMusic();
    recoveryLanding = showLandingScreen();
    const session = await promptToRejoin(activeMatch.roomCode, async (signal) => {
      const client = new MultiplayerClient(activeMatch.server);
      const cancel = (): void => client.disconnect();
      signal.addEventListener('abort', cancel, { once: true });
      try {
        await waitForMultiplayerServer(activeMatch.server, { signal });
        if (signal.aborted) throw new Error('connection-cancelled');
        let session: MultiplayerSession;
        try { session = await client.join(activeMatch.roomCode, undefined, activeMatch.playerId); }
        catch (error) {
          const room = activeMatch.room;
          const player = room?.players.find(p => p.id === activeMatch.playerId);
          const host = room?.hostPlayerId ?? room?.players.find(p => p.index === 1)?.id;
          if ((error as Error).message !== 'room-not-found' || !room || !player || host !== player.id || signal.aborted) throw error;
          session = await client.resumeRoom(room, player);
        }
        if (signal.aborted) throw new Error('connection-cancelled');
        if (session.room.status !== 'in-game') throw new Error('match-not-running');
        session.rejoinedAfterRefresh = true;
        pendingMultiplayer = { client, session };
        return session;
      } catch (error) { client.disconnect(); throw error; }
      finally { signal.removeEventListener('abort', cancel); }
    }, () => clearActiveMultiplayerMatch(window.sessionStorage));
    if (session) {
      document.getElementById('iron-landing')?.remove();
      await boot(settingsFromRoom(session.room));
      return;
    }
    // Dismissing recovery stays on the homepage, including an old invite URL.
    inviteRoom = undefined;
    const homepageUrl = new URL(location.href);
    homepageUrl.searchParams.delete('room'); homepageUrl.searchParams.delete('invite');
    window.history.replaceState(null, '', homepageUrl);
  }
  const hasAutostartParams = shouldAutostartFromUrl(params)
    || (!isPublicHost(location.hostname) && (params.has('building-showcase') || isDestructionPreviewQuery(params)));
  const autostart = window.sessionStorage.getItem(AUTOSTART_STORAGE_KEY) === '1';
  window.sessionStorage.removeItem(AUTOSTART_STORAGE_KEY);
  if (!recoveryLanding && (hasAutostartParams || autostart)) {
    if(!import.meta.env.DEV || params.get('performance-test')!=='1')saveSkirmishSettings(settings);
    await boot(settings);
    return;
  }
  let localSetupPreview = !isPublicHost(location.hostname) && params.get('setup-preview') === '1';
  startLandingMusic();
  let intent: LandingIntent = inviteRoom ? 'multiplayer' : 'single';
  // Invitations go straight to the lobby, including for first-time guests.
  if (!localSetupPreview && !inviteRoom) {
    intent = await (recoveryLanding ?? showLandingScreen({ inviteRoom }));
  }
  let setupDefaults=settings;
  while(true){
    if(!localSetupPreview && intent==='single'){
      const mode=await showSinglePlayerModes();
      if(mode==='back'){
        document.getElementById('iron-landing')?.remove();
        intent=await showLandingScreen({inviteRoom});continue;
      }
      if(mode==='story'){
        document.getElementById('iron-landing')?.remove();
        const story=firstLightSettings(setupDefaults);saveSkirmishSettings(story);await boot(story);return;
      }
    }
    const chosen=await showSetupScreen({...setupDefaults,campaign:undefined},{intent});
    if(!chosen){
      setupDefaults={...setupDefaults,...loadStoredSettings()};
      localSetupPreview=false;intent='single';continue;
    }
    chosen.campaign=undefined;
    document.getElementById('iron-landing')?.remove();
    await boot(chosen);return;
  }
}

// Surface boot failures on screen instead of hanging silently on the loading overlay.
void start().catch((err) => {
  console.error('[iron-dominion] failed to start', err);
  const el = document.createElement('div');
  el.style.cssText =
    'position:fixed;inset:0;z-index:300;display:flex;flex-direction:column;gap:12px;padding:32px;overflow:auto;' +
    'background:#140708;color:#ffb3a0;font:12px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap;';
  el.innerHTML =
    '<div style="font-size:20px;color:#ff6a54;letter-spacing:.14em">CODE RED — failed to start</div>' +
    '<div style="color:#cfd8e3">Reload to try a new map, or report this:</div>';
  const pre = document.createElement('div');
  pre.textContent = String((err as Error)?.stack ?? err);
  el.appendChild(pre);
  document.body.appendChild(el);
});

function createTerrainLayoutSelect(): HTMLSelectElement {
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Terrain layout');
  for (const [value, label] of [['classic', 'Classic'], ['plains', 'Open plains'], ['hills', 'Broken hills'], ['lakes', 'Lake district']]) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.appendChild(option);
  }
  return select;
}

function terrainLayoutLabel(value: unknown): string {
  return { classic: 'Classic', plains: 'Open plains', hills: 'Broken hills', lakes: 'Lake district' }[sanitizeTerrainLayout(value)];
}


function seedWorkingBasePreview(sim:ReturnType<typeof createGameSim>,hf:ReturnType<typeof generateHeightfield>,armies:ArmyRuntime[],localTeam:number):void {
  for(const army of armies) {
    army.economy.credits=50000;
    const local=army.team===localTeam;
    const kinds:StructureKind[]=local?['power-plant','power-plant','power-plant','barracks','factory','helipad','aa-tower','skylance-ciws','guard-tower','missile-defense']:['power-plant','power-plant','intelligence-center','strategic-silo'];
    kinds.forEach((kind,i)=>placePreviewStructure(sim,hf,army.economy,army.base,kind,[
      {x:(i%3-1)*50,z:40+Math.floor(i/3)*44},
      {x:(i%3-1)*55,z:-40-Math.floor(i/3)*44},
    ]));
    for (let i=0;i<3;i++) placePreviewStructure(sim,hf,army.economy,army.base,'power-plant',[{x:-105+i*55,z:-85},{x:-100+i*55,z:145},{x:100,z:-85+i*45}]);
    recomputePower(sim,army.economy);
  }
}
