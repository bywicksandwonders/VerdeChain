import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AABBBox,
  ARMS_DEALER_SPOT,
  BUILDING_RENOVATION_SPOTS,
  CITY_BOUNDS,
  CITY_BUILDINGS,
  CITY_BUSINESS_SPOTS,
  CITY_COLLIDERS_3F,
  CityBuilding,
  CIVIC_LOT_SPOTS,
  CIVIC_SLUM_LOTS,
  DISTRIBUTOR_SPOTS,
  DOCTOR_HASH_SPOT,
  ELEVATED_DECK_SURFACES,
  FACILITY_PORTALS,
  FOUNDRY_CHAIN_FENCES,
  getActiveCityColliders,
  getCitizenAvoidColliders,
  getCityGroundElevation,
  isPointClearOfColliders,
  PARKED_CAR_SPECS,
  POLICE_PATROLS,
  resolveCircleCollisions,
  ROOFTOP_STRUCTURES,
  RooftopStructureSpec,
  steerClearStep,
  subtractRailGaps,
  SUBWAY_STATIONS,
  SubwayStationDef,
  TASHA_MINING_SPOT,
  TASHA_ROOF_RIG_SPOT,
} from '../data/cityMap';
import { sanitizeAppearance } from '../data/appearance';
import {
  BUILDING_RENOVATIONS,
  CITY_BUSINESSES,
  CITY_UPGRADES,
  DISTRIBUTORS,
  FACILITY_ORDER,
  FACILITY_TIERS,
  getGrowPropertyDef,
  STRAINS,
  TASHA_MINING_TIERS,
} from '../data/catalog';
import { getStreetCopBribeCost } from '../state/gameReducer';
import {
  getBusinessUnlockTier,
  getEffectiveBuildingLevel,
  getTownGrowthTier,
  isBusinessUnlockedByGrowth,
} from '../state/cityMetrics';
import { getClockInfo, getDistributorShiftInfo } from '../state/timeSystem';
import { DEFAULT_SETTINGS, GameSettings } from '../state/settingsManager';
import {
  BUSINESS_DOOR_NODES,
  CITY_CIVIC_HUB_NODES,
  CITY_SIDEWALK_NODES,
  findNearestClearSidewalkNode,
  findUniqueSidewalkPath,
  INITIAL_CITIZENS,
  isShiftActiveForProgress,
  MOVE_IN_CITIZENS_POOL,
  RESIDENTIAL_DOOR_NODES,
} from '../data/citizens';
import {
  CharacterAppearance,
  CitizenActivityState,
  CitizenHomeId,
  CitizenProfile,
  CitizenShiftWindow,
  CityBusinessId,
  CityUpgradeId,
  FacilityTierId,
  GameState,
  GrowPropertyId,
  GrowSlot,
  InteriorItemId,
  InteriorItemPlacement,
  InteriorLayoutMap,
  InteriorQuarterTurn,
  MapWaypoint,
  NearbyPrompt,
  RadarSnapshot,
  SignStyle,
  WeaponId,
  WorldZone,
} from '../types/game';
import { getVenueById, getVenueLevel, VENUE_DEFS } from '../data/venues';
import { getEquippedWeaponDef, isTwoHandedWeapon } from '../data/weapons';
import { getCultThreatTier } from '../data/story';
import { buildCharacterRig, buildWeaponMeshGroup, CharacterRigHandles } from './characterBuilder';
import { createPS1TexturePack, PS1TexturePack } from './textures';
import { buildVenueInterior, VenueHaloRef } from './venueBuilder';
import { ps1Audio } from '../audio/ps1Audio';

interface CopRuntime {
  id: string;
  speed: number;
  waypoints: Array<{ x: number; z: number; nodeId?: string }>;
  wpIndex: number;
  x: number;
  z: number;
  yaw: number;
  walkPhase: number;
  rig: CharacterRigHandles;
  mesh: THREE.Group;
  alertSprite: THREE.Sprite;
  alerted: boolean;
  alertPopTimer: number;
  bribed: boolean;
  fireCooldown: number;
  bestDistToWp: number;
  noProgressTimer: number;
  detourSign: number;
  strictCenterTimer: number;
  wasCombat: boolean;
}

interface HitmanRuntime {
  id: string;
  group: THREE.Group;
  rig: CharacterRigHandles;
  hpFill: THREE.Mesh;
  hpBg: THREE.Mesh;
  telegraphOrb: THREE.Mesh;
  x: number;
  z: number;
  yaw: number;
  walkPhase: number;
  speed: number;
  hp: number;
  maxHp: number;
  damage: number;
  bountyLTC: number;
  fireCooldown: number;
  windupTimer: number;
  meleeCooldown: number;
  hitFlashTimer: number;
}

interface BulletTracer {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface EnemyBolt {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
}

interface CombatParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  bouncesLeft?: number;
  groundY?: number;
}

interface GorePoolRuntime {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface TrafficCarRuntime {
  mesh: THREE.Group;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  currentSpeed: number;
  taillightMat: THREE.MeshBasicMaterial;
}

interface TrafficSignalMaterials {
  nsRed: THREE.MeshBasicMaterial;
  nsYellow: THREE.MeshBasicMaterial;
  nsGreen: THREE.MeshBasicMaterial;
  ewRed: THREE.MeshBasicMaterial;
  ewYellow: THREE.MeshBasicMaterial;
  ewGreen: THREE.MeshBasicMaterial;
}

interface BuildingVisualRef {
  buildingId: string;
  building: CityBuilding;
  slumStyle: 'brick' | 'tin' | 'concrete';
  archStyle: CityBuilding['archStyle'];
  isMidtownUv: boolean;
  variantIdx: number;
  wallMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  decayGroup: THREE.Group;
  skylineExtGroup: THREE.Group;
  repeatX: number;
  repeatY: number;
  baseColor: string;
  upgradedColor: string;
  lastLevel: number;
}

interface CitizenTourStop {
  kind: 'shop' | 'plaza';
  nodeId: string;
  businessId?: CityBusinessId;
}

interface CitizenRuntime {
  id: string;
  homeBuildingId: CitizenHomeId;
  startingNodeId: string;
  shift: CitizenShiftWindow;
  favoriteBusinesses: CityBusinessId[];
  group: THREE.Group;
  rig: CharacterRigHandles;
  x: number;
  z: number;
  yaw: number;
  walkPhase: number;
  speed: number;
  activity: CitizenActivityState;
  targetBusinessId: CityBusinessId | null;
  destQueue: CitizenTourStop[];
  destIndex: number;
  routeNodeIds: string[];
  routeIndex: number;
  waitTimer: number;
  nextTripDelay: number;
  stuckTimer: number;
  bestDistToWp: number;
  noProgressTimer: number;
  strictCenterTimer: number;
  detourSign: number;
  detourTimer: number;
  tripCount: number;
  routeSeed: number;
  lanePref: number;
}

interface InteractMeta {
  type: NearbyPrompt['type'];
  id: string | number;
  x: number;
  z: number;
  y?: number;
  reach: number;
  tierId?: FacilityTierId;
  propertyId?: GrowPropertyId;
}

interface ProximityHalo {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  zone: WorldZone;
  x: number;
  z: number;
  y?: number;
  radius: number;
  maxOpacity: number;
  baseScale: number;
  pulsePhase: number;
  gateFn?: () => boolean;
}

export interface WorldCallbacks {
  onTriggerPrompt: (prompt: NearbyPrompt) => void;
  onNearbyPromptChange: (prompt: NearbyPrompt | null) => void;
  onRadarUpdate: (snapshot: RadarSnapshot) => void;
  onPoliceBust: (reason: string) => void;
  onPlayerPosSync: (zone: WorldZone, x: number, z: number) => void;
  onCitizenPurchase?: (citizenId: string, businessId: CityBusinessId) => void;
  onCitizenActivitySync?: (
    updates: Array<{
      id: string;
      activity: CitizenActivityState;
      targetBusinessId: CityBusinessId | null;
    }>
  ) => void;
  onOutOfReachHint?: (message: string) => void;
  onPointerLockChange?: (locked: boolean) => void;
  onPlayerDamaged?: (damage: number) => void;
  onHitmanDefeated?: (bountyLTC: number, isHeadshot?: boolean) => void;
  onHitmanAmbush?: (count: number, tierLabel: string) => void;
  onCycleWeapon?: (direction: 1 | -1) => void;
  onWeaponHolsteredFireHint?: () => void;
  onTryConsumeAmmo?: (weaponId: WeaponId) => boolean;
  onWeaponOutOfAmmo?: (weaponId: WeaponId) => void;
  onInteriorLayoutChange?: (itemId: InteriorItemId, placement: InteriorItemPlacement) => void;
  onLayoutSelectionChange?: (
    itemId: InteriorItemId | null,
    canPlace: boolean,
    rot: InteriorQuarterTurn
  ) => void;
  onLayoutItemsChange?: (items: Array<{ id: InteriorItemId; label: string }>) => void;
}

export class WorldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: PS1TexturePack;
  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private cityGroup = new THREE.Group();
  private cityCivicGroup = new THREE.Group();
  private interiorGroup = new THREE.Group();
  private interiorDynamicGroup = new THREE.Group();
  private interiorBaysGroup = new THREE.Group();
  private venueGroup = new THREE.Group();
  private playerGroup: THREE.Group;
  private playerRig!: CharacterRigHandles;
  private playerGunGroup?: THREE.Group;
  private fpWeaponRoot = new THREE.Group();
  private fpWeaponGeos: THREE.BufferGeometry[] = [];
  private fpWeaponMats: THREE.Material[] = [];
  private lastAppearanceSig = '';
  private lastWeaponSig: WeaponId | null = 'compact_9mm';
  private lastWheelCycleAt = 0;
  private leftLeg!: THREE.Mesh;
  private rightLeg!: THREE.Mesh;
  private leftArm!: THREE.Mesh;
  private rightArm!: THREE.Mesh;
  private npcRigs: CharacterRigHandles[] = [];
  private npcIdleMeshes: Array<{ obj: THREE.Object3D; phase: number }> = [];
  private targetRing: THREE.Mesh;

  private growLight: THREE.PointLight;
  private interiorOfficeLight: THREE.PointLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private lampLightWest!: THREE.PointLight;
  private lampLightEast!: THREE.PointLight;
  private skyMat!: THREE.ShaderMaterial;
  private cloudWarmMat!: THREE.MeshBasicMaterial;
  private cloudMidMat!: THREE.MeshBasicMaterial;
  private citySun: THREE.DirectionalLight;
  private roadGroundMat!: THREE.MeshStandardMaterial;
  private buildingVisuals: BuildingVisualRef[] = [];
  private buildingTexCache = new Map<string, THREE.CanvasTexture>();
  private buildingWindowMats: THREE.MeshStandardMaterial[] = [];
  private readonly colorA = new THREE.Color();
  private readonly colorB = new THREE.Color();
  private readonly colorC = new THREE.Color();
  private lastWindowEmissiveLevel = -1;

  private heldKeys = new Set<string>();
  private virtualInput = { x: 0, z: 0 };
  private touchSprintActive = false;
  private inputDisabled = false;
  private titleOrbit = false;
  private introFlyoverActive = false;
  private introFlyoverTime = 0;
  private introFlyoverDuration = 58.0;
  private introTargetU: number | null = null;
  private introSmoothedU = 0;
  private readonly introCamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-42.0, 15.5, 35.5),
    new THREE.Vector3(-28.0, 14.8, 22.5),
    new THREE.Vector3(-14.0, 14.8, 12.0),
    new THREE.Vector3(-14.0, 14.8, -0.2),
    new THREE.Vector3(-14.0, 15.8, -24.0),
    new THREE.Vector3(-8.0, 18.5, -13.0),
    new THREE.Vector3(14.0, 16.8, -12.0),
    new THREE.Vector3(14.0, 16.8, -0.2),
    new THREE.Vector3(34.0, 17.5, -0.2),
    new THREE.Vector3(15.5, 17.2, 0.4),
    new THREE.Vector3(14.0, 15.6, 14.5),
    new THREE.Vector3(14.0, 18.2, 31.0),
    new THREE.Vector3(0.0, 19.2, 27.0),
    new THREE.Vector3(-14.0, 14.6, 25.0),
    new THREE.Vector3(-27.5, 8.2, 25.2),
    new THREE.Vector3(-36.2, 4.8, 25.2),
  ]);
  private readonly introLookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-34.0, 3.0, 24.0),
    new THREE.Vector3(-25.0, 2.8, 16.0),
    new THREE.Vector3(-25.0, 2.8, 8.0),
    new THREE.Vector3(-28.0, 3.2, -6.0),
    new THREE.Vector3(-26.0, 3.5, -18.0),
    new THREE.Vector3(0.0, 3.8, -14.0),
    new THREE.Vector3(14.0, 3.5, -6.0),
    new THREE.Vector3(28.0, 3.5, -4.0),
    new THREE.Vector3(31.0, 3.4, 10.0),
    new THREE.Vector3(26.0, 3.2, 14.0),
    new THREE.Vector3(24.0, 3.2, 20.0),
    new THREE.Vector3(10.0, 3.2, 24.0),
    new THREE.Vector3(0.0, 3.0, 20.0),
    new THREE.Vector3(-20.0, 2.8, 20.0),
    new THREE.Vector3(-33.0, 2.4, 24.8),
    new THREE.Vector3(-45.2, 2.2, 29.2),
  ]);

  private get isCinematicCamera(): boolean {
    return this.titleOrbit || this.introFlyoverActive;
  }

  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private zoomFov = 68;
  private cameraYaw = Math.PI - 0.12;
  private cameraPitch = -0.04;
  private isPointerLocked = false;
  private isDraggingCamera = false;
  private pointerDownButton = -1;
  private activeLookPointerId: number | null = null;
  private activeLookType = 'mouse';
  private dragStartX = 0;
  private dragStartY = 0;
  private lastDragX = 0;
  private lastDragY = 0;
  private dragDistance = 0;
  private hasPointerHover = false;
  private headBobTimer = 0;
  private headBobOffset = 0;

  private hoverRaycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(0, 0);
  private tempRay = new THREE.Ray();
  private tempVec = new THREE.Vector3();
  private tempVec2 = new THREE.Vector3();
  private tempHitPt = new THREE.Vector3();

  private playerX = -22.5;
  private playerY = 0.09;
  private playerZ = 5.8;
  private playerYaw = Math.PI;
  private velX = 0;
  private velZ = 0;
  private playerVelY = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private walkPhase = 0;
  private activeZone: WorldZone = 'city';

  private camPosX = -22.5;
  private camPosY = 2.2;
  private camPosZ = 9.4;
  private camLookX = -22.5;
  private camLookY = 1.46;
  private camLookZ = 5.8;
  private camCurrentDist = 3.6;
  private currentFov = 68;

  private cops: CopRuntime[] = [];
  private trafficCars: TrafficCarRuntime[] = [];
  private trafficSignals: TrafficSignalMaterials[] = [];
  private skyCloudMeshes: THREE.Object3D[] = [];
  private cityCitizensGroup = new THREE.Group();
  private citizenRuntimes: CitizenRuntime[] = [];
  private citizenRigs: CharacterRigHandles[] = [];
  private knownCitizenIds = new Set<string>();
  private citizenSharedGeos: THREE.BufferGeometry[] = [];
  private citizenCreatedMats: THREE.Material[] = [];
  private lastCitizenSyncAt = 0;
  private copSuspicion = 0;
  private bustFired = false;
  private patrolImmunityTimer = 0;
  private copAlertTexture: THREE.CanvasTexture | null = null;
  private hitmen: HitmanRuntime[] = [];
  private bulletTracers: BulletTracer[] = [];
  private enemyBolts: EnemyBolt[] = [];
  private combatSparks: CombatParticle[] = [];
  private gorePools: GorePoolRuntime[] = [];
  private hitmanSpawnTimer = 28;
  private fireCooldown = 0;
  private recoilAnimTimer = 0;
  private isRightMouseAiming = false;
  private mobileAimHeld = false;
  private aimHoldTimer = 0;
  private aimBlend = 0;
  private walkSwingState = 0;
  private hitmanSeq = 0;
  private waypointGroup!: THREE.Group;
  private waypointRing!: THREE.Mesh;
  private waypointBeamMat!: THREE.MeshBasicMaterial;
  private buildingRenoRings: Map<string, THREE.Mesh> = new Map();
  private buildingRenoBoards: Map<
    string,
    {
      frontMat: THREE.MeshStandardMaterial;
      backMat: THREE.MeshStandardMaterial;
      riderMat: THREE.MeshBasicMaterial;
    }
  > = new Map();
  private civicLotRings: Map<CityUpgradeId, THREE.Mesh> = new Map();
  private venuePortalGroups: Map<string, THREE.Group> = new Map();
  private armsDealerRing: THREE.Mesh | null = null;
  private doctorHashRing: THREE.Mesh | null = null;
  private tashaMiningRing: THREE.Mesh | null = null;
  private parkPerkGroup: THREE.Group | null = null;
  private parkPerkRing: THREE.Mesh | null = null;
  private parkPerkRig: CharacterRigHandles | null = null;
  private proximityHalos: ProximityHalo[] = [];
  private interiorHalos: ProximityHalo[] = [];
  private venueHalos: VenueHaloRef[] = [];
  private haloEnabledFlags: Map<THREE.Mesh, boolean> = new Map();
  private static readonly ROOFTOP_TERRACE_IDS = new Set([
    'b_sw_2',
    'b_cs_1',
    'b_se_2',
    'b_cn_4',
    'b_nw_5',
  ]);

  private growLightRigFade: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    rigBox: THREE.Box3;
    solidMats: THREE.Material[];
    coneMat: THREE.MeshBasicMaterial | null;
    currentFade: number;
  } | null = null;
  private fanBlades: THREE.Object3D[] = [];
  private dryingBuds: THREE.Object3D[] = [];
  private growBayRuntimes: Array<{
    group: THREE.Group;
    plantObj: THREE.Object3D | null;
    sig: string;
    bayIndex: number;
    stage: GrowSlot['stage'];
  }> = [];
  private plantGeos!: {
    shadowPlane: THREE.BufferGeometry;
    tray: THREE.BufferGeometry;
    hitBox: THREE.BufferGeometry;
    emptyRing: THREE.BufferGeometry;
    saucer: THREE.BufferGeometry;
    potBody: THREE.BufferGeometry;
    potRim: THREE.BufferGeometry;
    soil: THREE.BufferGeometry;
    dripStake: THREE.BufferGeometry;
    dripRing: THREE.BufferGeometry;
    standLeg: THREE.BufferGeometry;
    standRim: THREE.BufferGeometry;
    stem: THREE.BufferGeometry;
    branch: THREE.BufferGeometry;
    leaflet: THREE.BufferGeometry;
    cotyledon: THREE.BufferGeometry;
    colaCone: THREE.BufferGeometry;
    colaNode: THREE.BufferGeometry;
    sideCola: THREE.BufferGeometry;
    pistilCluster: THREE.BufferGeometry;
    frostTip: THREE.BufferGeometry;
  };
  private staffRuntimes: Array<{
    rig: CharacterRigHandles;
    x: number;
    z: number;
    yaw: number;
    walkPhase: number;
    targetX: number;
    targetZ: number;
    lookAtX: number;
    lookAtZ: number;
    patrolTimer: number;
  }> = [];
  private distRings: Map<string, THREE.Mesh> = new Map();
  private distNpcGroups: Map<string, THREE.Group> = new Map();
  private facilityPortalsMeshes: Map<string, THREE.Mesh> = new Map();
  private facilityPortalNeonMeshes: Map<string, THREE.Mesh> = new Map();
  private businessDoorRings: Map<CityBusinessId, THREE.Mesh> = new Map();
  private cityInteractables: THREE.Object3D[] = [];
  private interiorInteractables: THREE.Object3D[] = [];
  private venueInteractables: THREE.Object3D[] = [];
  private hoveredInteract: InteractMeta | null = null;
  private lastHoveredKey = '';

  private interiorColliders: AABBBox[] = [];
  private interiorBounds = { minX: -4, maxX: 4, minZ: -3.5, maxZ: 3.5 };
  private venueColliders: AABBBox[] = [];
  private venueBounds = { minX: -4.2, maxX: 4.2, minZ: -3.5, maxZ: 3.5 };
  private venueExitPos = { x: 0, z: 3.0 };
  private venuePerkPos = { x: -1.5, z: -1.4 };
  private venueUpgradePos = { x: 2.4, z: 1.5 };
  private venueNpcRigs: CharacterRigHandles[] = [];
  private venueIdleMeshes: Array<{ obj: THREE.Object3D; phase: number }> = [];
  private slotPositions: Array<{ index: number; x: number; z: number }> = [];
  private benchPos = { x: 2.5, z: -2 };
  private deskPos = { x: 2.5, z: 2 };
  private exitPos = { x: 0, z: 3.2 };

  private interiorLayoutMode = false;
  private selectedLayoutItem: InteriorItemId | null = 'growZone';
  private layoutPickables: Array<{ itemId: InteriorItemId; obj: THREE.Object3D }> = [];
  private layoutVisualGroup = new THREE.Group();
  private layoutGhostMesh: THREE.Mesh | null = null;
  private layoutSelectionOutline: THREE.LineSegments | null = null;
  private readonly layoutFloorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly layoutPlaneHit = new THREE.Vector3();
  private lastLayoutItemsSig = '';

  private latestState: GameState;
  private lastInteriorSig = '';
  private lastVenueSig = '';
  private lastCivicSig = '';
  private currentPrompt: NearbyPrompt | null = null;
  private lastPromptKey = '';
  private lastRadarEmit = 0;
  private lastPosSync = 0;

  private callbacks: WorldCallbacks;

  constructor(container: HTMLElement, initialState: GameState, callbacks: WorldCallbacks) {
    this.container = container;
    this.latestState = initialState;
    this.callbacks = callbacks;
    this.activeZone = initialState.activeZone;
    if (this.activeZone === 'city') {
      this.playerX = initialState.cityPos.x;
      this.playerZ = initialState.cityPos.z;
      this.playerY = initialState.cityY ?? getCityGroundElevation(this.playerX, this.playerZ, 0.08);
    } else if (this.activeZone === 'venue') {
      this.playerX = initialState.venuePos?.x ?? 0;
      this.playerZ = initialState.venuePos?.z ?? 2.5;
      this.playerY = 0;
    } else {
      this.playerX = initialState.interiorPos.x;
      this.playerZ = initialState.interiorPos.z;
      this.playerY = 0;
    }

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#232528');
    this.scene.fog = new THREE.FogExp2('#292b2e', 0.0082);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      this.zoomFov,
      (container.clientWidth || 1280) / (container.clientHeight || 720),
      0.1,
      300
    );
    this.camera.rotation.order = 'YXZ';

    this.textures = createPS1TexturePack();
    this.textures.applyMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    // Dynamic 24-Hour Sky & Urban Sodium 3-Point Lighting
    this.hemiLight = new THREE.HemisphereLight('#94a3b8', '#2a1f1a', 0.92);
    this.scene.add(this.hemiLight);

    this.citySun = new THREE.DirectionalLight('#ffb156', 1.85);
    this.citySun.position.set(34, 22, -32);
    this.citySun.castShadow = !this.isSoftwareGl;
    this.citySun.shadow.mapSize.set(2048, 2048);
    this.citySun.shadow.camera.left = -54;
    this.citySun.shadow.camera.right = 54;
    this.citySun.shadow.camera.top = 54;
    this.citySun.shadow.camera.bottom = -54;
    this.citySun.shadow.bias = -0.0004;
    this.citySun.shadow.normalBias = 0.02;
    this.scene.add(this.citySun);

    this.rimLight = new THREE.DirectionalLight('#94a3b8', 0.65);
    this.rimLight.position.set(-28, 18, 28);
    this.scene.add(this.rimLight);

    // Warm sodium intersection fill lights for both West & East crossroads
    this.lampLightWest = new THREE.PointLight('#f59e0b', 1.75, 28, 1.3);
    this.lampLightWest.position.set(-14.0, 4.4, 0.0);
    this.lampLightEast = new THREE.PointLight('#fb923c', 1.75, 28, 1.3);
    this.lampLightEast.position.set(14.0, 4.4, 0.0);
    this.cityGroup.add(this.lampLightWest, this.lampLightEast);

    this.growLight = new THREE.PointLight('#f59e0b', 2.2, 22, 1.2);
    this.growLight.position.set(-1.5, 3.2, -0.35);
    this.interiorOfficeLight = new THREE.PointLight('#e2e8f0', 1.5, 22, 1.25);
    this.interiorOfficeLight.position.set(2.4, 3.2, 0.15);
    this.interiorGroup.add(this.growLight, this.interiorOfficeLight);

    this.playerGroup = new THREE.Group();
    this.camera.add(this.fpWeaponRoot);
    this.scene.add(this.camera);
    this.lastWeaponSig = initialState.equippedWeaponId ?? null;
    this.updatePlayerAppearance(
      sanitizeAppearance(initialState.appearance),
      initialState.equippedWeaponId ?? null
    );
    this.playerGroup.position.set(this.playerX, this.playerY, this.playerZ);

    this.targetRing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 1.18),
      new THREE.MeshBasicMaterial({
        map: this.textures.softGlowHalo,
        color: '#22c55e',
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.position.y = 0.05;
    this.targetRing.visible = false;

    this.initPlantGeos();
    this.buildCityWorld();
    this.syncCityCivic(initialState);
    this.rebuildInterior(initialState);
    this.syncGrowBays(initialState);
    this.rebuildVenue(initialState);

    this.scene.add(
      this.cityGroup,
      this.interiorGroup,
      this.venueGroup,
      this.playerGroup,
      this.targetRing
    );
    this.interiorGroup.add(this.interiorDynamicGroup, this.interiorBaysGroup);

    this.applyZoneVisibility();
    this.updateDayNightAtmosphere(initialState.dayProgress);
    this.snapCamera();
    this.bindInput();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.tick();
  }

  private rebuildFpWeaponViewmodel(weaponId: WeaponId | null, appearance?: CharacterAppearance) {
    while (this.fpWeaponRoot.children.length > 0) {
      this.fpWeaponRoot.remove(this.fpWeaponRoot.children[0]);
    }
    this.fpWeaponGeos.forEach((g) => g.dispose());
    this.fpWeaponGeos = [];
    this.fpWeaponMats.forEach((m) => m.dispose());
    this.fpWeaponMats = [];

    const weaponDef = getEquippedWeaponDef(weaponId);
    if (!weaponDef) {
      this.fpWeaponRoot.visible = false;
      return;
    }

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.fpWeaponGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.fpWeaponMats.push(m);
      return m;
    };

    const fpGun = buildWeaponMeshGroup(
      weaponDef.weaponClass,
      weaponDef.colorHex,
      trackGeo,
      trackMat
    );
    fpGun.rotation.order = 'YXZ';
    // Point barrel cleanly forward (-Z) in first-person right-hand space
    fpGun.rotation.set(0, Math.PI, 0);
    fpGun.scale.setScalar(1.25);
    this.fpWeaponRoot.add(fpGun);

    // Subtle right forearm sleeve + hand gripping the weapon stock/pistol grip
    const look = appearance ?? sanitizeAppearance(this.latestState.appearance);
    const sleeveMat = trackMat(new THREE.MeshStandardMaterial({ color: look.outfitColor, roughness: 0.78 }));
    const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: look.skinTone, roughness: 0.72 }));

    const rightHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.11, 0.1)), skinMat);
    rightHand.position.set(0.005, -0.055, 0.055);
    const rightForearm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.1, 0.28)), sleeveMat);
    rightForearm.position.set(0.035, -0.1, 0.21);
    rightForearm.rotation.set(0.24, -0.14, 0);
    this.fpWeaponRoot.add(rightHand, rightForearm);

    this.fpWeaponRoot.position.set(0.26, -0.21, -0.44);
  }

  public updatePlayerAppearance(rawAppearance: CharacterAppearance, weaponId?: WeaponId | null) {
    const appearance = sanitizeAppearance(rawAppearance);
    const resolvedWeapon: WeaponId | null =
      weaponId !== undefined ? weaponId : this.lastWeaponSig;
    const sig = JSON.stringify(appearance);
    if (sig === this.lastAppearanceSig && resolvedWeapon === this.lastWeaponSig && this.playerRig) {
      return;
    }
    this.lastAppearanceSig = sig;
    this.lastWeaponSig = resolvedWeapon;

    if (this.playerRig) {
      this.playerGroup.remove(this.playerRig.group);
      this.playerRig.dispose();
    }

    const weaponDef = getEquippedWeaponDef(resolvedWeapon);
    const rig = buildCharacterRig(appearance, {
      withLocatorRing: true,
      withBackpack: true,
      pantsColor: '#1e293b',
      bootColor: '#0f172a',
      weaponColor: weaponDef?.colorHex,
      weaponClass: weaponDef?.weaponClass,
    });
    this.playerRig = rig;
    this.leftLeg = rig.leftLeg;
    this.rightLeg = rig.rightLeg;
    this.leftArm = rig.leftArm;
    this.rightArm = rig.rightArm;
    this.playerGunGroup = rig.gunGroup;
    this.playerGroup.add(rig.group);
    this.rebuildFpWeaponViewmodel(resolvedWeapon, appearance);
  }

  public setMobileAim(active: boolean) {
    this.mobileAimHeld = active;
  }

  private buildCityWorld() {
    // 0. Dynamic 24-Hour GLSL Sky Dome (stars + crescent moon + sun arc) + Drifting Clouds
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.65, 0.22, -0.72).normalize() },
        uMoonDir: { value: new THREE.Vector3(-0.62, 0.44, 0.64).normalize() },
        uHorizon: { value: new THREE.Color('#eb732e') },
        uSkyMid: { value: new THREE.Color('#522957') },
        uZenith: { value: new THREE.Color('#0a0f29') },
        uStarStrength: { value: 0.7 },
        uSunWarmth: { value: new THREE.Color('#ff9e3d') },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldDir;
        uniform vec3 uSunDir;
        uniform vec3 uMoonDir;
        uniform vec3 uHorizon;
        uniform vec3 uSkyMid;
        uniform vec3 uZenith;
        uniform float uStarStrength;
        uniform vec3 uSunWarmth;
        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.1, 1.0);
          vec3 col = mix(uHorizon, uSkyMid, smoothstep(0.0, 0.26, h));
          col = mix(col, uZenith, smoothstep(0.24, 0.85, h));
          float sunVis = smoothstep(-0.08, 0.14, uSunDir.y);
          float sunAmt = max(dot(dir, uSunDir), 0.0);
          col += uSunWarmth * pow(sunAmt, 14.0) * 0.55 * sunVis;
          col += vec3(1.0, 0.94, 0.78) * smoothstep(0.996, 0.9992, sunAmt) * 1.15 * sunVis;

          if (h > 0.18 && uStarStrength > 0.02) {
            vec3 cell = floor(dir * 160.0);
            float rnd = hash31(cell);
            if (rnd > 0.992) {
              float starFade = smoothstep(0.18, 0.55, h);
              col += vec3(0.88, 0.94, 1.0) * starFade * 0.9 * uStarStrength;
            }
          }

          float moonVis = smoothstep(-0.06, 0.16, uMoonDir.y);
          float moonDot = dot(dir, uMoonDir);
          float moonDisc = smoothstep(0.9983, 0.9989, moonDot);
          float biteDot = dot(dir, normalize(uMoonDir + vec3(0.022, 0.015, 0.0)));
          float moonBite = smoothstep(0.9984, 0.999, biteDot);
          float crescent = max(0.0, moonDisc - moonBite);
          col += vec3(0.94, 0.96, 1.0) * crescent * 1.2 * moonVis;
          col += vec3(0.55, 0.72, 1.0) * pow(max(moonDot, 0.0), 48.0) * 0.26 * moonVis;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 24, 16), this.skyMat);
    this.cityGroup.add(skyDome);

    // Drifting Low-Poly Cloud Clusters
    this.skyCloudMeshes = [];
    this.cloudWarmMat = new THREE.MeshBasicMaterial({
      color: '#fda4af',
      transparent: true,
      opacity: 0.34,
      fog: false,
    });
    this.cloudMidMat = new THREE.MeshBasicMaterial({
      color: '#a78bfa',
      transparent: true,
      opacity: 0.28,
      fog: false,
    });
    const cloudWarmMat = this.cloudWarmMat;
    const cloudMidMat = this.cloudMidMat;
    const cloudCoords: Array<[number, number, number, number]> = [
      [-45, 36, -32, 1.2],
      [18, 39, -48, 1.5],
      [52, 34, 14, 1.1],
      [-28, 38, 42, 1.35],
      [8, 41, 18, 1.0],
      [-62, 35, 6, 1.4],
      [38, 37, -18, 1.15],
    ];
    cloudCoords.forEach(([cx, cy, cz, sc], idx) => {
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      cg.scale.setScalar(sc);
      const cMat = idx % 2 === 0 ? cloudWarmMat : cloudMidMat;
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.5, 4.2), cMat);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.9, 3.4), cMat);
      p2.position.set(1.6, 1.0, 0.2);
      const p3 = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.3, 3.0), cMat);
      p3.position.set(-2.4, 0.6, -0.3);
      cg.add(p1, p2, p3);
      this.cityGroup.add(cg);
      this.skyCloudMeshes.push(cg);
    });

    this.waypointGroup = new THREE.Group();
    this.waypointGroup.visible = false;
    this.waypointBeamMat = new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.65, 22, 10, 1, true),
      this.waypointBeamMat
    );
    beam.position.y = 11.1;
    this.waypointRing = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 2.15),
      new THREE.MeshBasicMaterial({
        map: this.textures.softGlowHalo,
        color: '#34d399',
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    this.waypointRing.rotation.x = -Math.PI / 2;
    this.waypointRing.position.y = 0.14;
    this.waypointGroup.add(beam, this.waypointRing);
    this.cityGroup.add(this.waypointGroup);

    // 1. Asphalt Road Ground Plane (with Subway Pit Cutouts) + 4 Outer Urban Apron Strips
    const outerApronMat = new THREE.MeshStandardMaterial({
      color: '#13161f',
      roughness: 0.95,
    });
    const apronStrips: Array<[number, number, number, number]> = [
      [0, -87, 240, 66],
      [0, 87, 240, 66],
      [-92, 0, 56, 108],
      [92, 0, 56, 108],
    ];
    for (const [ax, az, aw, ad] of apronStrips) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(aw, ad), outerApronMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(ax, -0.02, az);
      strip.receiveShadow = true;
      this.cityGroup.add(strip);
    }

    this.roadGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltRoad,
      normalMap: this.textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: this.textures.asphaltRoughness,
      roughness: 0.94,
      metalness: 0.03,
      envMapIntensity: 0.42,
    });
    const groundShape = new THREE.Shape();
    groundShape.moveTo(-64, -54);
    groundShape.lineTo(64, -54);
    groundShape.lineTo(64, 54);
    groundShape.lineTo(-64, 54);
    groundShape.closePath();

    for (const sub of SUBWAY_STATIONS) {
      const xMin = sub.x - sub.w / 2;
      const xMax = sub.x + sub.w / 2;
      const syMin = -(sub.z + sub.d / 2);
      const syMax = -(sub.z - sub.d / 2);
      const hole = new THREE.Path();
      hole.moveTo(xMin, syMin);
      hole.lineTo(xMin, syMax);
      hole.lineTo(xMax, syMax);
      hole.lineTo(xMax, syMin);
      hole.closePath();
      groundShape.holes.push(hole);
    }
    const groundGeo = new THREE.ShapeGeometry(groundShape);
    const gPos = groundGeo.attributes.position;
    const gUv = groundGeo.attributes.uv;
    for (let i = 0; i < gPos.count; i++) {
      gUv.setXY(i, (gPos.getX(i) + 64) / 128, (gPos.getY(i) + 54) / 108);
    }
    gUv.needsUpdate = true;
    groundGeo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(groundGeo, this.roadGroundMat);
    ground.receiveShadow = true;
    this.cityGroup.add(ground);

    // 2. Six Raised Concrete Sidewalk Blocks (with Sunken Subway Cutouts) + Curbs & Storm Drains
    const walkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalkTile,
      normalMap: this.textures.sidewalkNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.84,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.85 });
    const grateMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.72, roughness: 0.42 });

    const sidewalkBlocks: Array<[number, number, number, number]> = [
      [-32.75, 21.0, 30.5, 34.0],  // Block 1 SW
      [-32.75, -21.0, 30.5, 34.0], // Block 2 NW
      [0.0, 21.0, 21.0, 34.0],     // Block 3 CS
      [0.0, -21.0, 21.0, 34.0],    // Block 4 CN
      [32.75, -21.0, 30.5, 34.0],  // Block 5 NE
      [32.75, 21.0, 30.5, 34.0],   // Block 6 SE
    ];
    for (const [qx, qz, qw, qd] of sidewalkBlocks) {
      const subsInBlock = SUBWAY_STATIONS.filter(
        (sub) =>
          sub.x >= qx - qw / 2 &&
          sub.x <= qx + qw / 2 &&
          sub.z >= qz - qd / 2 &&
          sub.z <= qz + qd / 2
      );
      if (subsInBlock.length === 0) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(qw, 0.1, qd), walkMat);
        pad.position.set(qx, 0.04, qz);
        pad.receiveShadow = true;
        const curbLip = new THREE.Mesh(new THREE.BoxGeometry(qw + 0.16, 0.07, qd + 0.16), curbMat);
        curbLip.position.set(qx, 0.025, qz);
        curbLip.receiveShadow = true;
        this.cityGroup.add(curbLip, pad);
      } else {
        const hw = qw / 2;
        const hd = qd / 2;
        const blockShape = new THREE.Shape();
        blockShape.moveTo(-hw, -hd);
        blockShape.lineTo(hw, -hd);
        blockShape.lineTo(hw, hd);
        blockShape.lineTo(-hw, hd);
        blockShape.closePath();

        for (const sub of subsInBlock) {
          const sxMin = sub.x - qx - sub.w / 2;
          const sxMax = sub.x - qx + sub.w / 2;
          const syMin = -(sub.z - qz + sub.d / 2);
          const syMax = -(sub.z - qz - sub.d / 2);
          const hole = new THREE.Path();
          hole.moveTo(sxMin, syMin);
          hole.lineTo(sxMin, syMax);
          hole.lineTo(sxMax, syMax);
          hole.lineTo(sxMax, syMin);
          hole.closePath();
          blockShape.holes.push(hole);
        }

        const padGeo = new THREE.ExtrudeGeometry(blockShape, { depth: 0.1, bevelEnabled: false });
        const pPos = padGeo.attributes.position;
        const pUv = padGeo.attributes.uv;
        for (let i = 0; i < pPos.count; i++) {
          pUv.setXY(i, (pPos.getX(i) + hw) / qw, (pPos.getY(i) + hd) / qd);
        }
        pUv.needsUpdate = true;
        padGeo.rotateX(-Math.PI / 2);
        const pad = new THREE.Mesh(padGeo, walkMat);
        pad.position.set(qx, -0.01, qz);
        pad.receiveShadow = true;
        this.cityGroup.add(pad);

        // Perimeter curb rim strips outside the sidewalk block (leaves interior subway cutout open)
        const curbBars: Array<[number, number, number, number]> = [
          [qx, qz - hd - 0.04, qw + 0.16, 0.08],
          [qx, qz + hd + 0.04, qw + 0.16, 0.08],
          [qx - hw - 0.04, qz, 0.08, qd + 0.16],
          [qx + hw + 0.04, qz, 0.08, qd + 0.16],
        ];
        for (const [cx, cz, cw, cd] of curbBars) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.07, cd), curbMat);
          bar.position.set(cx, 0.025, cz);
          bar.receiveShadow = true;
          this.cityGroup.add(bar);
        }
      }
    }

    // 2a. Sunken Abandoned Subway Stations (Stairs, Tiled Tunnel Pits, Railings, Overhead Signs)
    const subWallMat = new THREE.MeshStandardMaterial({
      map: this.textures.cinderWall,
      color: '#94a3b8',
      roughness: 0.85,
    });
    const subFloorMat = new THREE.MeshStandardMaterial({
      map: this.textures.concreteFloor,
      color: '#475569',
      roughness: 0.9,
    });
    const subIronMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.65,
      roughness: 0.42,
    });
    for (const sub of SUBWAY_STATIONS) {
      this.buildSubwayStationGeometry(sub, subFloorMat, subWallMat, curbMat, subIronMat);
    }

    // Road Manholes & Corner Storm Drains
    for (const [mx, mz] of [
      [-14, -22],
      [-14, 18],
      [14, -18],
      [14, 22],
      [-28, 0],
      [0, 0],
      [28, 0],
    ]) {
      const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 12), grateMat);
      manhole.position.set(mx, 0.018, mz);
      this.cityGroup.add(manhole);
    }
    for (const [gx, gz] of [
      [-17.4, 4.3],
      [-10.6, 4.3],
      [-17.4, -4.3],
      [-10.6, -4.3],
      [10.6, 4.3],
      [17.4, 4.3],
      [10.6, -4.3],
      [17.4, -4.3],
    ]) {
      const drain = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.42), grateMat);
      drain.position.set(gx, 0.02, gz);
      this.cityGroup.add(drain);
    }

    // Yellow Road Dashes, White Shoulder Lines, Stop Bars & Crosswalk Stripes
    const lineMat = new THREE.MeshBasicMaterial({
      color: '#eab308',
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const edgeLineMat = new THREE.MeshBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const crossMat = new THREE.MeshBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    for (let x = -46; x <= 46; x += 4) {
      if (Math.abs(x - -14) < 4.5 || Math.abs(x - 14) < 4.5) continue;
      const dashX = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.16), lineMat);
      dashX.rotation.x = -Math.PI / 2;
      dashX.position.set(x, 0.02, 0);
      this.cityGroup.add(dashX);
    }
    // Crisp white shoulder lines along E-W boulevard segments (skipping intersections)
    for (const [segStart, segEnd] of [
      [-48, -18.2],
      [-9.8, 9.8],
      [18.2, 48],
    ]) {
      const len = segEnd - segStart;
      const cx = (segStart + segEnd) / 2;
      for (const ez of [-3.65, 3.65]) {
        const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.11), edgeLineMat);
        shoulder.rotation.x = -Math.PI / 2;
        shoulder.position.set(cx, 0.02, ez);
        this.cityGroup.add(shoulder);
      }
    }
    for (const aveX of [-14, 14]) {
      for (let z = -36; z <= 36; z += 4) {
        if (Math.abs(z) < 4.8) continue;
        const dashZ = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.0), lineMat);
        dashZ.rotation.x = -Math.PI / 2;
        dashZ.position.set(aveX, 0.02, z);
        this.cityGroup.add(dashZ);
      }
      // White shoulder lines along N-S avenues (skipping E-W boulevard)
      for (const [segStart, segEnd] of [
        [-38, -5.3],
        [5.3, 38],
      ]) {
        const len = segEnd - segStart;
        const cz = (segStart + segEnd) / 2;
        for (const ex of [aveX - 3.18, aveX + 3.18]) {
          const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(0.11, len), edgeLineMat);
          shoulder.rotation.x = -Math.PI / 2;
          shoulder.position.set(ex, 0.02, cz);
          this.cityGroup.add(shoulder);
        }
      }
      // Crosswalk zebra stripes + stop bars
      for (const zOff of [-4.4, 4.4]) {
        const stopBar = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.22), edgeLineMat);
        stopBar.rotation.x = -Math.PI / 2;
        stopBar.position.set(aveX + (zOff > 0 ? 1.6 : -1.6), 0.024, zOff + (zOff > 0 ? 1.05 : -1.05));
        this.cityGroup.add(stopBar);
        for (let s = -2.4; s <= 2.4; s += 1.0) {
          const stripeZ = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.35), crossMat);
          stripeZ.rotation.x = -Math.PI / 2;
          stripeZ.position.set(aveX + s, 0.025, zOff);
          this.cityGroup.add(stripeZ);
        }
      }
      for (const xOff of [-4.1, 4.1]) {
        const stopBar = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 3.2), edgeLineMat);
        stopBar.rotation.x = -Math.PI / 2;
        stopBar.position.set(aveX + xOff + (xOff > 0 ? 1.05 : -1.05), 0.024, xOff > 0 ? -1.75 : 1.75);
        this.cityGroup.add(stopBar);
        for (let s = -2.6; s <= 2.6; s += 1.05) {
          const stripeX = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.42), crossMat);
          stripeX.rotation.x = -Math.PI / 2;
          stripeX.position.set(aveX + xOff, 0.025, s);
          this.cityGroup.add(stripeX);
        }
      }
    }

    // 2b. Sealed District Perimeter: Brick Walls + Limestone Cap + Chain-Link Fence + 6 Gated Overpass Bridges
    const perimBrickMat = new THREE.MeshStandardMaterial({
      map: this.textures.slumBrick,
      normalMap: this.textures.brickNormal,
      color: '#7c5342',
      roughness: 0.88,
    });
    const perimCapMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.72 });
    const chainPostMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      metalness: 0.65,
      roughness: 0.45,
    });
    const fenceMeshMat = new THREE.MeshBasicMaterial({
      map: this.textures.chainLinkFence,
      transparent: true,
      side: THREE.DoubleSide,
      alphaTest: 0.15,
    });
    const barrierRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 });
    const barrierWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
    const bridgeSteelMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      metalness: 0.65,
      roughness: 0.4,
    });

    const addWallSegmentX = (x1: number, x2: number, z: number) => {
      const len = Math.abs(x2 - x1);
      if (len < 0.5) return;
      const cx = (x1 + x2) / 2;
      const brick = new THREE.Mesh(new THREE.BoxGeometry(len, 1.95, 0.55), perimBrickMat);
      brick.position.set(cx, 0.98, z);
      brick.castShadow = true;
      brick.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.18, 0.68), perimCapMat);
      cap.position.set(cx, 2.02, z);
      const fence = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.25), fenceMeshMat);
      fence.position.set(cx, 2.72, z);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), chainPostMat);
      topRail.position.set(cx, 3.36, z);
      this.cityGroup.add(brick, cap, fence, topRail);
      for (let px = x1 + 1.5; px <= x2 - 1.0; px += 6.0) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.38, 6), chainPostMat);
        post.position.set(px, 2.7, z);
        this.cityGroup.add(post);
      }
    };

    const addWallSegmentZ = (z1: number, z2: number, x: number) => {
      const len = Math.abs(z2 - z1);
      if (len < 0.5) return;
      const cz = (z1 + z2) / 2;
      const brick = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.95, len), perimBrickMat);
      brick.position.set(x, 0.98, cz);
      brick.castShadow = true;
      brick.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, len + 0.1), perimCapMat);
      cap.position.set(x, 2.02, cz);
      const fence = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.25), fenceMeshMat);
      fence.rotation.y = Math.PI / 2;
      fence.position.set(x, 2.72, cz);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), chainPostMat);
      topRail.position.set(x, 3.36, cz);
      this.cityGroup.add(brick, cap, fence, topRail);
      for (let pz = z1 + 1.5; pz <= z2 - 1.0; pz += 6.0) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.38, 6), chainPostMat);
        post.position.set(x, 2.7, pz);
        this.cityGroup.add(post);
      }
    };

    // North & South perimeter walls with openings at x = -14 & x = +14 avenues
    for (const wz of [-38.35, 38.35]) {
      addWallSegmentX(-48.35, -17.8, wz);
      addWallSegmentX(-10.2, 10.2, wz);
      addWallSegmentX(17.8, 48.35, wz);
    }
    // West & East perimeter walls trimmed cleanly inside corner piers + corner piers at all 4 outer corners
    for (const wx of [-48.35, 48.35]) {
      addWallSegmentZ(-38.075, -4.3, wx);
      addWallSegmentZ(4.3, 38.075, wx);
    }
    for (const cx of [-48.35, 48.35]) {
      for (const cz of [-38.35, 38.35]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.26, 0.76), perimBrickMat);
        pier.position.set(cx, 1.13, cz);
        const pierCap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.2, 0.88), perimCapMat);
        pierCap.position.set(cx, 2.34, cz);
        this.cityGroup.add(pier, pierCap);
      }
    }

    // 2c. Old Foundry Row Brick Mill Chain-Link Fences (pedestrian gates left clear for doors & stairs)
    const yardFenceRailMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      metalness: 0.72,
      roughness: 0.38,
    });
    for (const f of FOUNDRY_CHAIN_FENCES) {
      const fh = f.height ?? 2.15;
      const dx = f.x2 - f.x1;
      const dz = f.z2 - f.z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.3) continue;
      const cx = (f.x1 + f.x2) / 2;
      const cz = (f.z1 + f.z2) / 2;
      const isNS = Math.abs(dz) > Math.abs(dx);

      const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, fh - 0.14), fenceMeshMat);
      panel.position.set(cx, 0.09 + fh / 2, cz);
      if (isNS) panel.rotation.y = Math.PI / 2;

      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? 0.06 : len, 0.06, isNS ? len : 0.06),
        yardFenceRailMat
      );
      topBar.position.set(cx, 0.09 + fh, cz);

      const bottomCurb = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? 0.1 : len, 0.1, isNS ? len : 0.1),
        perimCapMat
      );
      bottomCurb.position.set(cx, 0.14, cz);
      this.cityGroup.add(panel, topBar, bottomCurb);

      const postCount = Math.max(2, Math.round(len / 2.2) + 1);
      for (let pi = 0; pi < postCount; pi++) {
        const t = postCount === 1 ? 0.5 : pi / (postCount - 1);
        const px = f.x1 + dx * t;
        const pz = f.z1 + dz * t;
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.055, fh + 0.06, 6),
          yardFenceRailMat
        );
        post.position.set(px, 0.09 + fh / 2, pz);
        this.cityGroup.add(post);
      }
    }

    // Gated Road Terminus Checkpoints + Steel Overpass Bridges at all 6 exits
    const addGatedBridge = (gx: number, gz: number, rotY: number, spanW: number, label: string) => {
      const gg = new THREE.Group();
      gg.position.set(gx, 0, gz);
      gg.rotation.y = rotY;

      // Guardhouse booth offset clear of overpass bridge pillar (-spanW / 2 - 0.3, z = -0.8)
      const booth = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.45, 1.7), perimBrickMat);
      booth.position.set(-spanW / 2 - 1.75, 1.225, 0.55);
      const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 2.0), perimCapMat);
      boothRoof.position.set(-spanW / 2 - 1.75, 2.55, 0.55);
      const boothWin = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.86, 1.78),
        new THREE.MeshBasicMaterial({ color: '#fde68a' })
      );
      boothWin.position.set(-spanW / 2 - 1.75, 1.52, 0.55);
      gg.add(booth, boothRoof, boothWin);

      // Striped security gate barrier arm
      const armPivot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.42), bridgeSteelMat);
      armPivot.position.set(-spanW / 2 + 0.3, 0.58, 0.35);
      gg.add(armPivot);
      const segCount = 6;
      const barLen = spanW - 0.8;
      const segW = barLen / segCount;
      for (let i = 0; i < segCount; i++) {
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(segW, 0.14, 0.12),
          i % 2 === 0 ? barrierRedMat : barrierWhiteMat
        );
        seg.position.set(-spanW / 2 + 0.6 + segW * (i + 0.5), 0.95, 0.35);
        gg.add(seg);
      }

      // Steel overpass bridge truss spanning the roadway
      for (const px of [-spanW / 2 - 0.3, spanW / 2 + 0.3]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 1.8), bridgeSteelMat);
        pillar.position.set(px, 2.6, -0.8);
        gg.add(pillar);
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(spanW + 2.4, 1.05, 3.6), bridgeSteelMat);
      deck.position.set(0, 5.35, -0.8);
      const sign = this.createSignMesh(label, 'SECTOR BORDER · RESTRICTED', 4.6, 1.05, '#1e1b2e', '#fde68a', '#f59e0b');
      sign.position.set(0, 5.38, 1.08);
      for (const lx of [-spanW * 0.32, spanW * 0.32]) {
        const beacon = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.22, 0.22),
          new THREE.MeshBasicMaterial({ color: '#f59e0b' })
        );
        beacon.position.set(lx, 6.02, 0.8);
        gg.add(beacon);
      }
      gg.add(deck, sign);
      this.cityGroup.add(gg);
    };

    addGatedBridge(-14, -38.8, 0, 7.2, 'NORTHWEST TURNPIKE');
    addGatedBridge(14, -38.8, 0, 7.2, 'MIDTOWN EXPRESSWAY');
    addGatedBridge(-14, 38.8, Math.PI, 7.2, 'SOUTH HARBOR GATE');
    addGatedBridge(14, 38.8, Math.PI, 7.2, 'INDUSTRIAL BRIDGE');
    addGatedBridge(-48.8, 0, Math.PI / 2, 8.2, 'WESTGATE OVERPASS');
    addGatedBridge(48.8, 0, -Math.PI / 2, 8.2, 'EAST BAY VIADUCT');

    // Outer District Urban Skyline Backdrop (dense PS2 silhouettes beyond the walls)
    const backdropMat = new THREE.MeshStandardMaterial({
      map: this.textures.slumBrick,
      emissiveMap: this.textures.buildingWindowGlow,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.38,
      color: '#2b303c',
      roughness: 0.9,
    });
    const skylineBlocks: Array<[number, number, number, number, number]> = [
      [-60, -34, 10, 20, 11],
      [-61, -12, 10, 28, 12],
      [-60, 16, 10, 18, 12],
      [-74, -22, 12, 34, 12],
      [-75, 22, 12, 26, 12],
      [60, -30, 10, 24, 11],
      [61, -2, 10, 31, 12],
      [60, 26, 10, 19, 11],
      [75, -18, 12, 36, 12],
      [74, 24, 12, 25, 12],
      [-34, -50, 12, 22, 10],
      [0, -52, 14, 30, 11],
      [34, -50, 12, 21, 10],
      [-22, -66, 14, 38, 12],
      [24, -67, 14, 35, 12],
      [-34, 50, 12, 19, 10],
      [2, 52, 13, 27, 11],
      [35, 50, 12, 18, 10],
      [-20, 66, 14, 32, 12],
      [24, 67, 14, 29, 12],
    ];
    for (const [bx, bz, bw, bh, bd] of skylineBlocks) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), backdropMat);
      m.position.set(bx, bh / 2, bz);
      this.cityGroup.add(m);
    }

    // 3. Multi-Volume PS2 Architecture + Real Recessed Windows (All 22 City Buildings)
    this.buildingVisuals = [];
    this.buildingWindowMats = [];
    const trimMat = new THREE.MeshStandardMaterial({ color: '#0d111b', roughness: 0.6, metalness: 0.24 });
    const stoneTrimMat = new THREE.MeshStandardMaterial({
      map: this.textures.civicLimestone,
      color: '#cbd5e1',
      roughness: 0.72,
    });
    const weatheredTrimMat = new THREE.MeshStandardMaterial({
      color: '#2c2926',
      roughness: 0.78,
      metalness: 0.14,
    });
    const acMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.5, roughness: 0.45 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#1f2226', metalness: 0.68, roughness: 0.46 });

    CITY_BUILDINGS.forEach((b, bIdx) => {
      const bGroup = new THREE.Group();
      bGroup.position.set(b.x, 0, b.z);

      const style = b.slumStyle || 'brick';
      const isMidtownUv = false;
      const variantIdx = bIdx % 6;
      const repeatX = Math.max(1, Math.round(Math.max(b.w, b.d) / 3.2));
      const repeatY = Math.max(1, Math.round(b.h / 3.2));
      const basePack = this.getWallFinishPack(b.archStyle, style, 0, variantIdx, false);
      const wallMap = this.getScaledBuildingTexture(basePack.mapKey, basePack.map, repeatX, repeatY);
      const wallNorm = basePack.normalMap
        ? this.getScaledBuildingTexture(basePack.normalKey!, basePack.normalMap, repeatX, repeatY)
        : null;

      // Gritty weathered tint for Lv.0 rundown town state
      const neglectedColor = new THREE.Color(b.color).lerp(new THREE.Color('#22201e'), 0.32);
      const wallMat = new THREE.MeshStandardMaterial({
        map: wallMap,
        normalMap: wallNorm,
        normalScale: new THREE.Vector2(style === 'tin' ? 0.95 : 0.72, style === 'tin' ? 0.95 : 0.72),
        color: neglectedColor,
        roughness: style === 'tin' ? 0.72 : 0.88,
        metalness: style === 'tin' ? 0.22 : 0.04,
      });

      const bizMatch = CITY_BUSINESSES.find((cb) => cb.buildingId === b.id);
      if (bizMatch) {
        const bizSpot = CITY_BUSINESS_SPOTS.find((s) => s.businessId === bizMatch.id);
        bGroup.userData.interact = {
          type: 'city_business',
          id: bizMatch.id,
          x: bizSpot?.x ?? b.x,
          z: bizSpot?.z ?? b.z,
          reach: 4.5,
        } as InteractMeta;
      } else {
        const renoSpot = BUILDING_RENOVATION_SPOTS.find((r) => r.buildingId === b.id);
        if (renoSpot) {
          bGroup.userData.interact = {
            type: 'building_renovation',
            id: b.id,
            x: renoSpot.x,
            z: renoSpot.z,
            reach: 4.8,
          } as InteractMeta;
        }
      }

      const bTrimStone = bIdx % 2 === 0 ? stoneTrimMat : weatheredTrimMat;
      const bRoofMat = new THREE.MeshStandardMaterial({
        color: b.roofColor,
        roughness: 0.88,
        metalness: 0.06,
      });

      // Ground-floor water-table base + main volume + horizontal belt course
      if (b.archStyle === 'modern_office') {
        const lowerH = 6.2;
        const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(b.w, lowerH, b.d), wallMat);
        lowerBody.position.y = lowerH / 2;
        lowerBody.castShadow = true;
        lowerBody.receiveShadow = true;

        const upperW = Math.max(3.2, b.w - 2.8);
        const upperH = Math.max(2.4, b.h - lowerH);
        const upperBody = new THREE.Mesh(new THREE.BoxGeometry(upperW, upperH, b.d), wallMat);
        upperBody.position.set(-(b.w - upperW) / 2, lowerH + upperH / 2, 0);
        upperBody.castShadow = true;
        upperBody.receiveShadow = true;

        const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.08, 0.36, b.d + 0.08), bTrimStone);
        plinth.position.y = 0.18;
        const midCornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.24, 0.18, b.d + 0.24), bTrimStone);
        midCornice.position.y = lowerH - 0.08;
        const topCornice = new THREE.Mesh(new THREE.BoxGeometry(upperW + 0.28, 0.22, b.d + 0.28), bTrimStone);
        topCornice.position.set(-(b.w - upperW) / 2, b.h - 0.1, 0);

        const pentRoof = new THREE.Mesh(new THREE.BoxGeometry(upperW + 0.12, 0.28, b.d + 0.12), bRoofMat);
        pentRoof.position.set(-(b.w - upperW) / 2, b.h + 0.14, 0);
        const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.56, 1.1), acMat);
        hvac.position.set(-(b.w - upperW) / 2 - 0.8, b.h + 0.52, -0.4);
        bGroup.add(lowerBody, upperBody, plinth, midCornice, topCornice, pentRoof, hvac);
      } else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
        body.position.y = b.h / 2;
        body.castShadow = true;
        body.receiveShadow = true;

        const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.08, 0.36, b.d + 0.08), bTrimStone);
        plinth.position.y = 0.18;
        plinth.receiveShadow = true;

        const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.34, 0.24, b.d + 0.34), bTrimStone);
        cornice.position.y = b.h - 0.1;

        bGroup.add(body, plinth, cornice);

        if (b.archStyle !== 'retro_diner') {
          const isStackedBalcony = b.id === 'b_nw_6' || b.id === 'b_se_3';
          const beltY = isStackedBalcony ? 2.3 : Math.min(2.75, b.h * 0.42);
          const beltH = isStackedBalcony ? 0.1 : 0.16;
          const beltCourse = new THREE.Mesh(
            new THREE.BoxGeometry(b.w + 0.18, beltH, b.d + 0.18),
            bTrimStone
          );
          beltCourse.position.y = beltY;
          bGroup.add(beltCourse);
        }

        // Weathered parapet coping strip matching gritty industrial masonry
        const parapetCoping = new THREE.Mesh(
          new THREE.BoxGeometry(b.w + 0.22, 0.08, b.d + 0.22),
          bTrimStone
        );
        parapetCoping.position.y = b.h - 0.02;
        bGroup.add(parapetCoping);

        // Archetype-Varied Upper Silhouettes & Roof Crowns
        if (b.archStyle === 'duplex_porch' || b.archStyle === 'apothecary_gable') {
          const gableH = 1.45;
          const slopeA = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.28, 0.18, b.d * 0.58), bRoofMat);
          slopeA.position.set(0, b.h + gableH * 0.46, -b.d * 0.24);
          slopeA.rotation.x = 0.46;
          const slopeB = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.28, 0.18, b.d * 0.58), bRoofMat);
          slopeB.position.set(0, b.h + gableH * 0.46, b.d * 0.24);
          slopeB.rotation.x = -0.46;
          const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.32, 0.2, 0.24), trimMat);
          ridgeBeam.position.set(0, b.h + gableH * 0.88, 0);
          const gableWall = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.1, gableH * 0.68, b.d * 0.52), wallMat);
          gableWall.position.set(0, b.h + gableH * 0.34, 0);
          const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.5, 0.58), bTrimStone);
          chimney.position.set(-b.w * 0.28, b.h + 1.05, -b.d * 0.18);
          bGroup.add(gableWall, slopeA, slopeB, ridgeBeam, chimney);
        } else if (b.archStyle === 'cinema_marquee' || b.archStyle === 'club_marquee') {
          const parapet = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.14, 0.46, b.d + 0.14), bRoofMat);
          parapet.position.y = b.h + 0.23;
          const centerCrown = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.52, 1.25, b.d * 0.55), wallMat);
          centerCrown.position.y = b.h + 0.62;
          const crownCap = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.55, 0.2, b.d * 0.58), bTrimStone);
          crownCap.position.y = b.h + 1.28;
          bGroup.add(parapet, centerCrown, crownCap);

          if (b.id === 'b_cs_3') {
            // Weathered vintage cinema projection exhaust & rooftop vent stack
            const hvacBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 2.0), acMat);
            hvacBase.position.set(0, b.h + 1.78, 0.2);
            const duct = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.4), ironMat);
            duct.position.set(-1.3, b.h + 1.65, -0.35);
            bGroup.add(hvacBase, duct);
          }
        } else if (b.archStyle === 'tenement_fire_escape' || b.archStyle === 'brownstone_stoop') {
          const parapet = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.16, 0.48, b.d + 0.16), bRoofMat);
          parapet.position.y = b.h + 0.24;
          const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 2.2), wallMat);
          bulkhead.position.set(-b.w * 0.2, b.h + 0.72, -b.d * 0.14);
          const bulkheadCap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 2.4), trimMat);
          bulkheadCap.position.set(-b.w * 0.2, b.h + 1.44, -b.d * 0.14);
          bGroup.add(parapet, bulkhead, bulkheadCap);
        } else if (b.archStyle === 'industrial_sawtooth' || b.archStyle === 'garage_bay') {
          const deck = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.14, 0.26, b.d + 0.14), bRoofMat);
          deck.position.y = b.h + 0.13;
          bGroup.add(deck);
        } else if (b.archStyle === 'bunker_concrete') {
          const parapet = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.18, 0.44, b.d + 0.18), trimMat);
          parapet.position.y = b.h + 0.22;
          const mechBox = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.46, 0.95, b.d * 0.5), acMat);
          mechBox.position.set(b.w * 0.14, b.h + 0.72, -b.d * 0.1);
          bGroup.add(parapet, mechBox);
        } else if (WorldEngine.ROOFTOP_TERRACE_IDS.has(b.id)) {
          const roofDeckCap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.12, 0.16, b.d + 0.12), bRoofMat);
          roofDeckCap.position.y = b.h + 0.08;
          const roofIronCoping = new THREE.Mesh(
            new THREE.BoxGeometry(b.w + 0.18, 0.06, b.d + 0.18),
            ironMat
          );
          roofIronCoping.position.y = b.h + 0.14;
          bGroup.add(roofDeckCap, roofIronCoping);
        } else {
          const parapet = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.14, 0.38, b.d + 0.14), bRoofMat);
          parapet.position.y = b.h + 0.19;
          bGroup.add(parapet);
          if (bIdx % 3 === 0) {
            const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 1.05), acMat);
            hvac.position.set(b.w * 0.2, b.h + 0.62, -b.d * 0.15);
            bGroup.add(hvac);
          }
        }
      }

      // Real Recessed 3D Windows, Ground Entryways, Lv.0 Decay Overlays & Readable Signboard
      const visualParts = this.addBuildingCharacterAndSign(
        bGroup,
        b,
        trimMat,
        bTrimStone,
        ironMat,
        acMat
      );
      const skylineExtGroup = new THREE.Group();
      bGroup.add(skylineExtGroup);

      this.buildingVisuals.push({
        buildingId: b.id,
        building: b,
        slumStyle: style,
        archStyle: b.archStyle,
        isMidtownUv,
        variantIdx,
        wallMat,
        glassMat: visualParts.glassMat,
        decayGroup: visualParts.decayGroup,
        skylineExtGroup,
        repeatX,
        repeatY,
        baseColor: b.color,
        upgradedColor: b.upgradedColor || '#262f42',
        lastLevel: -1,
      });

      this.cityGroup.add(bGroup);
      this.cityInteractables.push(bGroup);
    });

    // 3a. Walkable Exterior Steel Stairs, 2F Balconies & 3F Rooftop Terrace
    this.buildElevatedStairsAndBalconies(ironMat, stoneTrimMat);

    // 3c. Detailed Multi-Part Parked Street Vehicles + Cruising Ambient Traffic Cars
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 });
    const hubMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.75, roughness: 0.35 });
    const carGlassMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.2, metalness: 0.7 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8, roughness: 0.28 });
    const headlightMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
    const taillightMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

    const buildVehicleMesh = (
      variant: 'sedan' | 'taxi' | 'van' | 'pickup',
      paint: string,
      lightsOn: boolean
    ): { car: THREE.Group; taillightMat: THREE.MeshBasicMaterial } => {
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: paint, roughness: 0.42, metalness: 0.38 });
      const carTailMat = new THREE.MeshBasicMaterial({ color: lightsOn ? '#dc2626' : '#450a0a' });
      const length = variant === 'van' ? 3.7 : 3.35;
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, length), bodyMat);
      chassis.position.y = 0.48;
      chassis.castShadow = true;
      car.add(chassis);

      if (variant === 'van') {
        const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.85, 2.55), bodyMat);
        cargo.position.set(0, 1.15, -0.35);
        cargo.castShadow = true;
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.55, 0.85), carGlassMat);
        windshield.position.set(0, 1.0, 1.05);
        car.add(cargo, windshield);
      } else if (variant === 'pickup') {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.52, 1.2), carGlassMat);
        cab.position.set(0, 0.98, 0.35);
        const bedSideL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 1.35), bodyMat);
        bedSideL.position.set(-0.7, 0.88, -0.95);
        const bedSideR = bedSideL.clone();
        bedSideR.position.x = 0.7;
        car.add(cab, bedSideL, bedSideR);
      } else {
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.48, 1.75), carGlassMat);
        cabin.position.set(0, 0.96, -0.1);
        car.add(cabin);
        if (variant === 'taxi') {
          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(0.56, 0.18, 0.24),
            new THREE.MeshBasicMaterial({ color: '#fde047' })
          );
          sign.position.set(0, 1.29, -0.05);
          car.add(sign);
        }
      }

      // Bumpers, grille, headlights & taillights
      const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.16, 0.14), chromeMat);
      frontBumper.position.set(0, 0.32, length / 2 + 0.04);
      const rearBumper = frontBumper.clone();
      rearBumper.position.z = -length / 2 - 0.04;
      car.add(frontBumper, rearBumper);

      for (const lx of [-0.52, 0.52]) {
        const hl = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.14, 0.06),
          lightsOn ? headlightMat : chromeMat
        );
        hl.position.set(lx, 0.52, length / 2 + 0.02);
        const tl = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.14, 0.06),
          lightsOn ? carTailMat : chromeMat
        );
        tl.position.set(lx, 0.52, -length / 2 - 0.02);
        car.add(hl, tl);
      }

      // Side mirrors
      for (const mx of [-0.84, 0.84]) {
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), bodyMat);
        mirror.position.set(mx, 0.82, 0.48);
        car.add(mirror);
      }

      // Wheels with hubcaps
      for (const wx of [-0.75, 0.75]) {
        for (const wz of [-length * 0.31, length * 0.31]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 10), wheelMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(wx, 0.26, wz);
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8), hubMat);
          hub.rotation.z = Math.PI / 2;
          hub.position.set(wx, 0.26, wz);
          car.add(wheel, hub);
        }
      }
      return { car, taillightMat: carTailMat };
    };

    for (const spec of PARKED_CAR_SPECS) {
      const { car } = buildVehicleMesh(spec.variant, spec.paint, false);
      car.position.set(spec.x, 0.02, spec.z);
      car.rotation.y = spec.rotY;
      this.cityGroup.add(car);
    }

    // 4 Signal-Obeying Right-Hand-Lane Cruising Traffic Cars
    this.trafficCars = [];
    const cruiserDefs: Array<{
      variant: 'sedan' | 'taxi' | 'van' | 'pickup';
      paint: string;
      speed: number;
      waypoints: Array<{ x: number; z: number }>;
    }> = [
      {
        variant: 'taxi',
        paint: '#eab308',
        speed: 5.2,
        waypoints: [
          { x: -15.6, z: -26 },
          { x: -15.6, z: 32 },
          { x: -12.4, z: 32 },
          { x: -12.4, z: -32 },
          { x: -15.6, z: -32 },
        ],
      },
      {
        variant: 'sedan',
        paint: '#2563eb',
        speed: 5.5,
        waypoints: [
          { x: 15.6, z: 24 },
          { x: 15.6, z: -32 },
          { x: 12.4, z: -32 },
          { x: 12.4, z: 32 },
          { x: 15.6, z: 32 },
        ],
      },
      {
        variant: 'van',
        paint: '#e2e8f0',
        speed: 4.8,
        waypoints: [
          { x: -34, z: 1.8 },
          { x: 42, z: 1.8 },
          { x: 42, z: -1.8 },
          { x: -42, z: -1.8 },
          { x: -42, z: 1.8 },
        ],
      },
      {
        variant: 'pickup',
        paint: '#0f766e',
        speed: 5.0,
        waypoints: [
          { x: 34, z: -1.8 },
          { x: -42, z: -1.8 },
          { x: -42, z: 1.8 },
          { x: 42, z: 1.8 },
          { x: 42, z: -1.8 },
        ],
      },
    ];
    for (const cDef of cruiserDefs) {
      const { car, taillightMat: carTailMat } = buildVehicleMesh(cDef.variant, cDef.paint, true);
      const start = cDef.waypoints[0];
      const next = cDef.waypoints[1];
      const initYaw = Math.atan2(next.x - start.x, next.z - start.z);
      car.position.set(start.x, 0.02, start.z);
      car.rotation.y = initYaw;
      this.cityGroup.add(car);
      this.trafficCars.push({
        mesh: car,
        waypoints: cDef.waypoints,
        wpIndex: 1,
        x: start.x,
        z: start.z,
        yaw: initYaw,
        speed: cDef.speed,
        currentSpeed: cDef.speed,
        taillightMat: carTailMat,
      });
    }

    // 3b. Streetscape Props (Dumpsters, Crates, Hydrants, Newspaper Boxes, Sidewalk Trees, Utility Poles)
    const dumpsterMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.78, metalness: 0.2 });
    const lidMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.85 });
    const hydrantMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45, metalness: 0.35 });
    const crateMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.85 });
    const binMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.5, roughness: 0.55 });
    const barkMat = new THREE.MeshStandardMaterial({ color: '#4a321c', roughness: 0.9 });
    const canopyMat = new THREE.MeshStandardMaterial({ map: this.textures.leafPixel, color: '#22c55e', roughness: 0.78 });

    const dumpsters: Array<[number, number, number]> = [
      [-46.45, 14.8, 0],
      [-45.8, -14.2, Math.PI / 2],
      [28.7, -12.6, 0],
      [45.2, 5.8, Math.PI / 2],
      [-9.5, 29.2, 0],
    ];
    for (const [dx, dz, rot] of dumpsters) {
      const dg = new THREE.Group();
      dg.position.set(dx, 0.09, dz);
      dg.rotation.y = rot;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 0.9), dumpsterMat);
      body.position.y = 0.48;
      body.castShadow = true;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.1, 0.96), lidMat);
      lid.position.y = 0.98;
      dg.add(body, lid);
      this.cityGroup.add(dg);
    }

    const hydrants: Array<[number, number]> = [
      [-21.2, 4.55],
      [-7.8, 4.55],
      [7.8, 4.55],
      [21.2, 4.55],
      [-21.2, -4.55],
      [21.2, -4.55],
    ];
    for (const [hx, hz] of hydrants) {
      const hg = new THREE.Group();
      hg.position.set(hx, 0.09, hz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.55, 8), hydrantMat);
      base.position.y = 0.28;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 8), hydrantMat);
      cap.position.y = 0.58;
      const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.08), binMat);
      nozzle.position.y = 0.42;
      hg.add(base, cap, nozzle);
      this.cityGroup.add(hg);
    }

    // Newspaper dispenser boxes cleanly placed along curb strips away from crosswalks & trees
    const newsColors = ['#dc2626', '#2563eb', '#eab308'];
    const newsSpots: Array<[number, number, number]> = [
      [-19.5, 4.7, 0],
      [-6.4, -4.7, Math.PI],
      [19.5, -4.7, Math.PI],
      [6.4, 4.7, 0],
    ];
    newsSpots.forEach(([nx, nz, nrot], idx) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.92, 0.4),
        new THREE.MeshStandardMaterial({ color: newsColors[idx % newsColors.length], roughness: 0.5 })
      );
      box.position.set(nx, 0.55, nz);
      box.rotation.y = nrot;
      this.cityGroup.add(box);
    });

    // Sidewalk trees in iron grates (spaced cleanly away from utility poles, hydrants & subways)
    for (const [tx, tz] of [
      [-27.8, 4.85],
      [-0.8, 5.2],
      [0.8, -5.2],
      [27.5, -4.85],
      [-17.6, -24.5],
      [17.6, 24.5],
    ]) {
      const grate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 1.15), grateMat);
      grate.position.set(tx, 0.11, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.2, 7), barkMat);
      trunk.position.set(tx, 1.2, tz);
      trunk.castShadow = true;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), canopyMat);
      crown.position.set(tx, 2.65, tz);
      crown.castShadow = true;
      this.cityGroup.add(grate, trunk, crown);
    }

    // Utility poles & overhead wires along outer blocks (zero overlaps with trees or hydrants)
    const uPoleSpots: Array<[number, number]> = [
      [-46.2, 4.55],
      [-29.2, 4.55],
      [-46.2, -4.55],
      [-29.2, -4.55],
      [29.2, 4.55],
      [46.2, 4.55],
      [29.2, -4.55],
      [46.2, -4.55],
    ];
    const wireMat = new THREE.LineBasicMaterial({ color: '#1e293b' });
    for (const [ux, uz] of uPoleSpots) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 6.2, 7), barkMat);
      pole.position.set(ux, 3.1, uz);
      const xBar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.12), barkMat);
      xBar.position.set(ux, 5.85, uz);
      this.cityGroup.add(pole, xBar);
    }
    for (const wirePair of [
      [new THREE.Vector3(-46.2, 5.8, 4.55), new THREE.Vector3(-29.2, 5.8, 4.55)],
      [new THREE.Vector3(-46.2, 5.8, -4.55), new THREE.Vector3(-29.2, 5.8, -4.55)],
      [new THREE.Vector3(29.2, 5.8, 4.55), new THREE.Vector3(46.2, 5.8, 4.55)],
      [new THREE.Vector3(29.2, 5.8, -4.55), new THREE.Vector3(46.2, 5.8, -4.55)],
    ]) {
      const wGeo = new THREE.BufferGeometry().setFromPoints(wirePair);
      this.cityGroup.add(new THREE.Line(wGeo, wireMat));
    }

    const crateSpots: Array<[number, number]> = [
      [-45.8, -8.5],
      [28.75, -8.35],
      [44.8, -13.0],
      [28.0, 10.6],
    ];
    for (const [cx, cz] of crateSpots) {
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.65), crateMat);
      c1.position.set(cx, 0.36, cz);
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.48), crateMat);
      c2.position.set(cx + 0.06, 0.84, cz - 0.04);
      c2.rotation.y = 0.28;
      this.cityGroup.add(c1, c2);
    }

    // 4. Crossroads Streetlights (shifted clear of signal masts & hydrants) + Traffic Signals
    const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.35 });
    const lampConeMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const poolMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      color: '#f59e0b',
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    const lampSpots: Array<[number, number, number]> = [
      [-17.65, 9.2, 1],
      [-10.35, 9.2, -1],
      [-17.65, -9.2, 1],
      [-10.35, -9.2, -1],
      [10.35, 9.2, 1],
      [17.65, 9.2, -1],
      [10.35, -9.2, 1],
      [17.65, -9.2, -1],
    ];
    for (const [lx, lz, armDir] of lampSpots) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.3, 8), poleMat);
      pole.position.set(lx, 2.15, lz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.1), poleMat);
      arm.position.set(lx + armDir * 0.42, 4.25, lz);
      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.1, 0.2),
        new THREE.MeshBasicMaterial({ color: '#fde68a' })
      );
      bulb.position.set(lx + armDir * 0.78, 4.18, lz);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.0, 4.0, 12, 1, true), lampConeMat);
      cone.position.set(lx + armDir * 0.78, 2.1, lz);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lx + armDir * 0.78, 0.06, lz);
      this.cityGroup.add(pole, arm, bulb, cone, pool);
    }

    // Hanging Traffic Signals at both main intersections
    this.trafficSignals = [];
    for (const ix of [-14, 14]) {
      const nsRed = new THREE.MeshBasicMaterial({ color: '#450a0a' });
      const nsYellow = new THREE.MeshBasicMaterial({ color: '#422006' });
      const nsGreen = new THREE.MeshBasicMaterial({ color: '#22c55e' });
      const ewRed = new THREE.MeshBasicMaterial({ color: '#ef4444' });
      const ewYellow = new THREE.MeshBasicMaterial({ color: '#422006' });
      const ewGreen = new THREE.MeshBasicMaterial({ color: '#052e16' });
      this.trafficSignals.push({ nsRed, nsYellow, nsGreen, ewRed, ewYellow, ewGreen });

      const sigMast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.2, 8), poleMat);
      sigMast.position.set(ix - 3.9, 2.6, -4.4);
      const sigArm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.1, 0.1), poleMat);
      sigArm.position.set(ix - 1.8, 5.05, -4.4);
      const nsHousing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.92, 0.34), trimMat);
      nsHousing.position.set(ix, 4.68, -4.4);
      for (const [dy, mat] of [
        [0.26, nsRed],
        [0, nsYellow],
        [-0.26, nsGreen],
      ] as Array<[number, THREE.MeshBasicMaterial]>) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.38), mat);
        lens.position.set(ix, 4.68 + dy, -4.4);
        this.cityGroup.add(lens);
      }
      const ewMast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.2, 8), poleMat);
      ewMast.position.set(ix + 3.9, 2.6, 4.4);
      const ewArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 4.2), poleMat);
      ewArm.position.set(ix + 3.9, 5.05, 2.3);
      const ewHousing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.92, 0.34), trimMat);
      ewHousing.position.set(ix + 3.9, 4.68, 0.4);
      for (const [dy, mat] of [
        [0.26, ewRed],
        [0, ewYellow],
        [-0.26, ewGreen],
      ] as Array<[number, THREE.MeshBasicMaterial]>) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.22), mat);
        lens.position.set(ix + 3.9, 4.68 + dy, 0.4);
        this.cityGroup.add(lens);
      }
      this.cityGroup.add(sigMast, sigArm, nsHousing, ewMast, ewArm, ewHousing);
    }

    // 5. All 12 Facility Entrance Portals (Ground, Sunken Subway & Stacked 2F/3F)
    const portalHitMat = new THREE.MeshBasicMaterial({ visible: false });
    Object.values(FACILITY_PORTALS).forEach((portal) => {
      const pGroup = new THREE.Group();
      pGroup.position.set(portal.x, portal.y, portal.z);
      pGroup.rotation.y = portal.facing;
      pGroup.userData.interact = {
        type: 'enter_facility',
        id: portal.propertyId,
        x: portal.x,
        z: portal.z,
        y: portal.y,
        reach: 2.5,
        tierId: portal.tierId,
        propertyId: portal.propertyId,
      } as InteractMeta;

      const localHaloZ = portal.propertyId === 'prop_childhood_home' ? 1.52 : 0.85;
      const worldHaloX = portal.x + Math.sin(portal.facing) * localHaloZ;
      const worldHaloZ = portal.z + Math.cos(portal.facing) * localHaloZ;
      const ring = this.createProximityHalo('#f59e0b', 1.65, 'city', worldHaloX, worldHaloZ, {
        y: portal.y,
        radius: 3.5,
        maxOpacity: 0.44,
      });
      ring.position.set(0, 0.025, localHaloZ);
      this.facilityPortalsMeshes.set(portal.propertyId, ring);

      const neonMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
      const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.12, 0.08), neonMat);
      this.facilityPortalNeonMeshes.set(portal.propertyId, doorGlow);

      if (portal.kind === 'subway') {
        const arch = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 2.2, 0.16),
          new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 })
        );
        arch.position.set(0, 1.1, 0.0);

        const doorwayPanel = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 1.88, 0.08),
          new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55, metalness: 0.45 })
        );
        doorwayPanel.position.set(0, 0.94, 0.05);
        doorGlow.position.set(0, 2.04, 0.08);
        pGroup.add(arch, doorwayPanel);
      } else if (portal.propertyId === 'prop_childhood_home') {
        // Raised brownstone stoop entrance at y = 0.36; halo already placed in front of stoop stairs
        doorGlow.position.set(0, 2.48, 0.14);
      } else {
        // Building portals share the architectural recessed door cleanly; mount proud neon header & sill step
        doorGlow.position.set(0, 2.28, 0.14);
        const sillMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 });
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.24), sillMat);
        sill.position.set(0, 0.04, 0.16);
        pGroup.add(sill);
      }

      const hitBox = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.2, 1.35), portalHitMat);
      hitBox.position.set(0, 1.1, 0.25);

      pGroup.add(ring, doorGlow, hitBox);
      this.cityGroup.add(pGroup);
      this.cityInteractables.push(pGroup);
    });

    // 6. Street Distributor NPCs with expressive faces & outfits
    const npcHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const distLooks: CharacterAppearance[] = [
      {
        gender: 'male',
        skinTone: '#d4996a',
        hairOrHat: 'cap',
        hairColor: '#0f172a',
        eyeStyle: 'focused',
        facialHair: 'goatee',
        glasses: 'none',
        outfitColor: '#f59e0b',
      },
      {
        gender: 'female',
        skinTone: '#f2c9a5',
        hairOrHat: 'long_waves',
        hairColor: '#3f2a1d',
        eyeStyle: 'chill',
        facialHair: 'none',
        glasses: 'shades',
        outfitColor: '#a855f7',
      },
      {
        gender: 'male',
        skinTone: '#84502e',
        hairOrHat: 'beanie',
        hairColor: '#334155',
        eyeStyle: 'focused',
        facialHair: 'full_beard',
        glasses: 'none',
        outfitColor: '#0284c7',
      },
      {
        gender: 'female',
        skinTone: '#b07246',
        hairOrHat: 'ponytail',
        hairColor: '#0f172a',
        eyeStyle: 'wide',
        facialHair: 'none',
        glasses: 'round',
        outfitColor: '#10b981',
      },
    ];

    DISTRIBUTOR_SPOTS.forEach((spot, sIdx) => {
      const npc = new THREE.Group();
      npc.position.set(spot.x, 0.08, spot.z);
      npc.rotation.y = spot.facing;
      npc.userData.interact = {
        type: 'distributor',
        id: spot.distributorId,
        x: spot.x,
        z: spot.z,
        reach: 2.5,
      } as InteractMeta;

      const look = { ...distLooks[sIdx % distLooks.length], outfitColor: spot.shirtColor };
      const npcRig = buildCharacterRig(look, {
        withBackpack: false,
        withLocatorRing: false,
        pantsColor: '#0f172a',
      });
      this.npcRigs.push(npcRig);
      this.npcIdleMeshes.push({ obj: npcRig.group, phase: sIdx * 1.4 });

      const hitCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.75, 8), npcHitMat);
      hitCyl.position.y = 0.85;

      npc.add(npcRig.group, hitCyl);
      const danteHiddenInitially =
        spot.distributorId === 'dist_dante' && !this.latestState.story?.danteNotified;
      npc.visible = !danteHiddenInitially;
      this.cityGroup.add(npc);
      this.cityInteractables.push(npc);
      this.distNpcGroups.set(spot.distributorId, npc);

      const ring = this.createProximityHalo('#f59e0b', 1.45, 'city', spot.x, spot.z, {
        y: 0.09,
        radius: 3.5,
        maxOpacity: 0.4,
        pulsePhase: sIdx * 0.7,
      });
      ring.position.set(spot.x, 0.12, spot.z);
      this.haloEnabledFlags.set(ring, !danteHiddenInitially);
      this.cityGroup.add(ring);
      this.distRings.set(spot.distributorId, ring);
    });

    // 7. Patrolling Police Officers (Allied Watch & Hitman Defense + Walk-Up Retainer Bribe)
    const copHitMat = new THREE.MeshBasicMaterial({ visible: false });
    POLICE_PATROLS.forEach((route, idx) => {
      const copGroup = new THREE.Group();
      const start = route.waypoints[0];
      copGroup.position.set(start.x, 0.08, start.z);
      copGroup.userData.interact = {
        type: 'police_cop',
        id: route.id,
        x: start.x,
        z: start.z,
        reach: 3.4,
      } as InteractMeta;

      const isFemaleCop = idx % 2 === 1;
      const copRig = buildCharacterRig(
        {
          gender: isFemaleCop ? 'female' : 'male',
          skinTone: isFemaleCop ? '#b07246' : '#eab68d',
          hairOrHat: 'cap',
          hairColor: isFemaleCop ? '#1e1b4b' : '#1e3a8a',
          eyeStyle: 'focused',
          facialHair: isFemaleCop ? 'none' : 'stubble',
          glasses: idx === 0 ? 'aviators' : 'none',
          outfitColor: '#1d4ed8',
        },
        {
          withBackpack: false,
          withLocatorRing: false,
          pantsColor: '#0f172a',
          badgeColor: '#facc15',
          weaponColor: '#334155',
          weaponClass: 'pistol',
        }
      );
      this.npcRigs.push(copRig);

      if (!this.copAlertTexture) {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const g = c.getContext('2d');
        if (g) {
          g.clearRect(0, 0, 128, 128);
          g.beginPath();
          g.arc(64, 64, 52, 0, Math.PI * 2);
          g.fillStyle = '#dc2626';
          g.fill();
          g.lineWidth = 8;
          g.strokeStyle = '#fee2e2';
          g.stroke();
          g.fillStyle = '#ffffff';
          g.font = '900 78px monospace';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('!', 64, 68);
        }
        this.copAlertTexture = new THREE.CanvasTexture(c);
        this.copAlertTexture.colorSpace = THREE.SRGBColorSpace;
      }

      const alertSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.copAlertTexture,
          transparent: true,
          depthTest: false,
        })
      );
      alertSprite.position.set(0, 2.02, 0);
      alertSprite.scale.set(0.56, 0.56, 1);
      alertSprite.renderOrder = 100;
      alertSprite.visible = false;

      const hitCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.9, 8), copHitMat);
      hitCyl.position.y = 0.9;

      copGroup.add(copRig.group, alertSprite, hitCyl);
      this.cityGroup.add(copGroup);
      this.cityInteractables.push(copGroup);

      this.cops.push({
        id: route.id,
        speed: route.speed,
        waypoints: route.waypoints,
        wpIndex: 1,
        x: start.x,
        z: start.z,
        yaw: 0,
        walkPhase: idx * 1.15,
        rig: copRig,
        mesh: copGroup,
        alertSprite,
        alerted: false,
        alertPopTimer: 0,
        bribed: false,
        fireCooldown: 0,
        bestDistToWp: Infinity,
        noProgressTimer: 0,
        detourSign: idx % 2 === 0 ? 1 : -1,
        strictCenterTimer: 0,
        wasCombat: false,
      });
    });

    // 8. Interactive City Storefronts & Curated Rooftop Businesses
    const bizHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const roofTerminalStandMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.65,
      roughness: 0.35,
    });
    const roofHostLooks = [
      {
        gender: 'female' as const,
        skinTone: '#b07246',
        hairOrHat: 'ponytail' as const,
        hairColor: '#292524',
        eyeStyle: 'chill' as const,
        facialHair: 'none' as const,
        glasses: 'none' as const,
        outfitColor: '#16a34a',
      },
      {
        gender: 'male' as const,
        skinTone: '#7c4e32',
        hairOrHat: 'beanie' as const,
        hairColor: '#1e1b4b',
        eyeStyle: 'focused' as const,
        facialHair: 'goatee' as const,
        glasses: 'shades' as const,
        outfitColor: '#7e22ce',
      },
      {
        gender: 'female' as const,
        skinTone: '#e8c29e',
        hairOrHat: 'short_hair' as const,
        hairColor: '#0f172a',
        eyeStyle: 'focused' as const,
        facialHair: 'none' as const,
        glasses: 'round' as const,
        outfitColor: '#0f766e',
      },
      {
        gender: 'male' as const,
        skinTone: '#eab68d',
        hairOrHat: 'cap' as const,
        hairColor: '#451a03',
        eyeStyle: 'wide' as const,
        facialHair: 'stubble' as const,
        glasses: 'aviators' as const,
        outfitColor: '#b45309',
      },
    ];
    let roofHostIdx = 0;

    CITY_BUSINESS_SPOTS.forEach((spot) => {
      const spotY = spot.y ?? 0;
      const bGroup = new THREE.Group();
      bGroup.position.set(spot.x, spotY, spot.z);
      bGroup.userData.interact = {
        type: 'city_business',
        id: spot.businessId,
        x: spot.x,
        z: spot.z,
        y: spot.y,
        reach: 2.8,
      } as InteractMeta;

      const ring = this.createProximityHalo('#38bdf8', 1.5, 'city', spot.x, spot.z, {
        y: spot.y ?? 0.09,
        radius: 3.5,
        maxOpacity: 0.42,
      });
      ring.position.y = spot.y !== undefined ? 0.05 : 0.11;
      this.businessDoorRings.set(spot.businessId, ring);

      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.25, 1.85), bizHitMat);
      if (spot.y !== undefined) {
        hit.position.set(0, 1.1, 0);
        // Rooftop Grant / Deed Kiosk + Proprietor NPC
        const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.96, 0.42), roofTerminalStandMat);
        pedestal.position.set(0, 0.48, -0.78);
        const screen = new THREE.Mesh(
          new THREE.PlaneGeometry(0.44, 0.28),
          new THREE.MeshBasicMaterial({ color: spot.accentColor })
        );
        screen.position.set(0, 0.98, -0.56);
        screen.rotation.x = -0.35;

        const bizDef = CITY_BUSINESSES.find((b) => b.id === spot.businessId);
        const hostLook = roofHostLooks[roofHostIdx % roofHostLooks.length];
        roofHostIdx++;
        const hostRig = buildCharacterRig(hostLook, {
          withBackpack: false,
          withLocatorRing: false,
          pantsColor: '#1e293b',
          badgeColor: bizDef?.ownershipModel === 'local_grant' ? '#34d399' : '#fbbf24',
        });
        hostRig.group.position.set(-0.92, 0, -0.62);
        hostRig.group.rotation.y = spot.facing === 0 ? 0.35 : Math.PI - 0.35;
        this.npcRigs.push(hostRig);
        this.npcIdleMeshes.push({ obj: hostRig.group, phase: roofHostIdx * 1.15 });
        bGroup.add(pedestal, screen, hostRig.group);
      } else {
        hit.position.set((spot.facadeX - spot.x) * 0.45, 1.1, (spot.facadeZ - spot.z) * 0.45);
      }

      bGroup.add(ring, hit);
      this.cityGroup.add(bGroup);
      this.cityInteractables.push(bGroup);
    });

    // 9. Interactive Exterior Renovation Plaques for Grow Fronts & Tenement Buildings
    BUILDING_RENOVATION_SPOTS.forEach((spot) => {
      const rGroup = new THREE.Group();
      rGroup.position.set(spot.x, 0, spot.z);
      rGroup.userData.interact = {
        type: 'building_renovation',
        id: spot.buildingId,
        x: spot.x,
        z: spot.z,
        reach: 2.9,
      } as InteractMeta;

      const ring = this.createProximityHalo('#f59e0b', 1.4, 'city', spot.x, spot.z, {
        y: 0.09,
        radius: 3.5,
        maxOpacity: 0.38,
      });
      ring.position.y = 0.11;
      this.buildingRenoRings.set(spot.buildingId, ring);

      const plaqueOffsetX =
        spot.buildingId === 'b_home_1'
          ? 1.9
          : spot.buildingId === 'b_sw_1'
          ? 2.65
          : spot.buildingId === 'b_nw_5' || spot.buildingId === 'b_ne_1' || spot.buildingId === 'b_se_1'
          ? 0
          : spot.buildingId === 'b_cn_2'
          ? 2.45
          : spot.buildingId === 'b_cs_2'
          ? 0.55
          : 1.45;

      const plaqueGroup = new THREE.Group();
      plaqueGroup.position.set(spot.facadeX - spot.x, 0, spot.facadeZ - spot.z);
      plaqueGroup.rotation.y = spot.facing;

      if (spot.buildingId === 'b_home_1') {
        // 208 Maple is your family rowhouse (not for sale): neat wooden mailbox & address post
        const homePost = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 1.28, 0.11),
          new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.78 })
        );
        homePost.position.set(plaqueOffsetX, 0.64, 0.16);
        const addrPlate = this.createSignMesh(
          '208 MAPLE ROWHOUSE',
          'PRIVATE RESIDENCE',
          0.96,
          0.46,
          '#231710',
          '#fef3c7',
          '#b45309',
          'wood'
        );
        addrPlate.position.set(plaqueOffsetX, 1.24, 0.23);
        plaqueGroup.add(homePost, addrPlate);
      } else {
        // Classic white-painted L-frame realtor FOR SALE yard post + double-sided sign board
        const woodPostMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72 });
        const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 });
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.72, 0.1), woodPostMat);
        post.position.set(plaqueOffsetX - 0.48, 0.86, 0.18);
        post.castShadow = true;
        const topArm = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.08), woodPostMat);
        topArm.position.set(plaqueOffsetX + 0.02, 1.66, 0.18);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.14), darkMetalMat);
        cap.position.set(plaqueOffsetX - 0.48, 1.74, 0.18);

        for (const rx of [-0.28, 0.28]) {
          const ringHook = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), darkMetalMat);
          ringHook.position.set(plaqueOffsetX + rx, 1.57, 0.18);
          plaqueGroup.add(ringHook);
        }

        const edgeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
        const frontMat = new THREE.MeshStandardMaterial({
          map: this.textures.forSaleSign,
          roughness: 0.48,
          metalness: 0.04,
        });
        const backMat = new THREE.MeshStandardMaterial({
          map: this.textures.forSaleSign,
          roughness: 0.48,
          metalness: 0.04,
        });
        const signBoard = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, 0.62, 0.05),
          [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]
        );
        signBoard.position.set(plaqueOffsetX + 0.04, 1.24, 0.18);
        signBoard.castShadow = true;

        const riderMat = new THREE.MeshBasicMaterial({ color: '#991b1b' });
        const riderBar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.045), riderMat);
        riderBar.position.set(plaqueOffsetX + 0.04, 0.84, 0.18);

        this.buildingRenoBoards.set(spot.buildingId, { frontMat, backMat, riderMat });
        plaqueGroup.add(post, topArm, cap, signBoard, riderBar);
      }

      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.0, 1.6), bizHitMat);
      hit.position.set((spot.facadeX - spot.x) * 0.45, 1.0, (spot.facadeZ - spot.z) * 0.45);
      rGroup.add(ring, plaqueGroup, hit);
      this.cityGroup.add(rGroup);
      this.cityInteractables.push(rGroup);
    });

    // 10. Interactive Walk-Up Civic Slum Lot Kiosks (All 6 Physical Civic Lots)
    CIVIC_LOT_SPOTS.forEach((spot) => {
      const cGroup = new THREE.Group();
      cGroup.position.set(spot.x, 0, spot.z);
      cGroup.userData.interact = {
        type: 'civic_lot',
        id: spot.upgradeId,
        x: spot.x,
        z: spot.z,
        reach: 3.1,
      } as InteractMeta;

      const ring = this.createProximityHalo('#38bdf8', 1.5, 'city', spot.x, spot.z, {
        y: 0.09,
        radius: 3.5,
        maxOpacity: 0.4,
      });
      ring.position.y = 0.12;
      this.civicLotRings.set(spot.upgradeId, ring);

      const signStand = new THREE.Group();
      signStand.rotation.y = spot.facing;
      const lotDef = CIVIC_SLUM_LOTS.find((l) => l.upgradeId === spot.upgradeId);
      const isClinicLot = spot.upgradeId === 'communityHospital';
      const isWoodLot =
        spot.upgradeId === 'greenwayPark' ||
        spot.upgradeId === 'publicLibrary' ||
        spot.upgradeId === 'publicSchool';
      const postColor = isWoodLot ? '#452c1a' : isClinicLot ? '#cbd5e1' : '#334155';
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.07, 1.38, 8),
        new THREE.MeshStandardMaterial({ color: postColor, metalness: isWoodLot ? 0.1 : 0.5, roughness: 0.6 })
      );
      post.position.y = 0.69;
      const kioskTitle = lotDef
        ? lotDef.name.toUpperCase()
        : spot.upgradeId === 'streetlights'
        ? 'STREETLIGHT GRID'
        : spot.upgradeId === 'repavedRoads'
        ? 'AVENUE REPAVING'
        : 'TRANSIT SHELTERS';
      const kioskSub = lotDef ? 'MUNICIPAL LOT · IN-PERSON' : 'CITY INFRASTRUCTURE';
      const kioskStyle: SignStyle = isClinicLot
        ? 'clinic'
        : isWoodLot
        ? 'wood'
        : 'metal';
      const kioskBg = isClinicLot ? '#f8fafc' : isWoodLot ? '#231710' : '#1b2432';
      const kioskFg = isClinicLot ? '#0f172a' : isWoodLot ? '#fef3c7' : '#f1f5f9';
      const kioskAccent = isClinicLot ? '#059669' : isWoodLot ? '#b45309' : '#64748b';
      const kioskSign = this.createSignMesh(
        kioskTitle,
        kioskSub,
        1.28,
        0.52,
        kioskBg,
        kioskFg,
        kioskAccent,
        kioskStyle
      );
      kioskSign.position.set(0, 1.36, 0.04);
      signStand.add(post, kioskSign);

      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.1, 1.8), bizHitMat);
      hit.position.y = 1.05;
      cGroup.add(ring, signStand, hit);
      this.cityGroup.add(cGroup);
      this.cityInteractables.push(cGroup);
    });

    // 11. Walkable Venue Entrance Portals (all enclosed storefronts, renovated buildings, civic landmarks & 5 rooftop structures)
    this.venuePortalGroups.clear();
    VENUE_DEFS.forEach((v) => {
      if (v.openAirOnly) return;
      const portalY = v.doorY ?? 0;
      const vg = new THREE.Group();
      vg.position.set(v.doorX, portalY, v.doorZ);
      vg.rotation.y = v.doorFacing;
      vg.visible = Boolean(v.alwaysEnterable);
      vg.userData.interact = {
        type: 'enter_venue',
        id: v.id,
        x: v.doorX,
        z: v.doorZ,
        y: v.doorY,
        reach: 2.35,
      } as InteractMeta;

      const vLocalZ = v.id === 'b_cn_3' ? 1.52 : v.isRooftop ? 0.72 : 0.85;
      const vWorldX = v.doorX + Math.sin(v.doorFacing) * vLocalZ;
      const vWorldZ = v.doorZ + Math.cos(v.doorFacing) * vLocalZ;
      const vRing = this.createProximityHalo('#34d399', 1.45, 'city', vWorldX, vWorldZ, {
        y: portalY,
        radius: 3.5,
        maxOpacity: 0.42,
        gateFn: () => vg.visible,
      });
      vRing.position.set(0, v.isRooftop ? 0.04 : 0.11, vLocalZ);

      const neon = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.1, 0.08),
        new THREE.MeshBasicMaterial({ color: v.accentColor })
      );
      neon.position.set(
        0,
        v.id === 'b_cn_3' ? 2.48 : v.isRooftop ? 2.22 : 2.26,
        v.isRooftop ? 0.12 : 0.14
      );

      const threshold = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 0.05, 0.24),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 })
      );
      threshold.position.set(
        0,
        v.id === 'b_cn_3' ? 0.37 : v.isRooftop ? 0.025 : 0.095,
        v.isRooftop ? 0.14 : 0.16
      );

      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.2, 1.4), bizHitMat);
      hit.position.set(0, 1.1, 0.32);

      vg.add(vRing, neon, threshold, hit);
      this.cityGroup.add(vg);
      this.cityInteractables.push(vg);
      this.venuePortalGroups.set(v.id, vg);
    });

    // 12. Open-Air Greenway Park Plaza Perk Spot (unlocked when Greenway Park >= Lv.1)
    const parkVenue = getVenueById('greenwayPark');
    if (parkVenue) {
      const pg = new THREE.Group();
      pg.position.set(parkVenue.doorX, 0.09, parkVenue.doorZ);
      pg.visible = false;
      pg.userData.interact = {
        type: 'venue_perk',
        id: 'greenwayPark',
        x: parkVenue.doorX,
        z: parkVenue.doorZ,
        reach: 2.6,
      } as InteractMeta;

      const rangerRig = buildCharacterRig(parkVenue.npcLook, {
        withBackpack: false,
        withLocatorRing: false,
        pantsColor: '#14532d',
      });
      rangerRig.group.position.set(0, 0, 0.45);
      rangerRig.group.rotation.y = Math.PI;
      this.npcRigs.push(rangerRig);
      this.npcIdleMeshes.push({ obj: rangerRig.group, phase: 2.1 });
      this.parkPerkRig = rangerRig;

      const pRing = this.createProximityHalo('#10b981', 1.5, 'city', parkVenue.doorX, parkVenue.doorZ - 0.35, {
        y: 0.09,
        radius: 3.5,
        maxOpacity: 0.42,
        gateFn: () => Boolean(this.parkPerkGroup?.visible),
      });
      pRing.position.set(0, 0.03, -0.35);
      this.parkPerkRing = pRing;

      const pHit = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.9, 8), bizHitMat);
      pHit.position.set(0, 0.95, 0.35);

      pg.add(rangerRig.group, pRing, pHit);
      this.cityGroup.add(pg);
      this.cityInteractables.push(pg);
      this.parkPerkGroup = pg;
    }

    // 13. Gritty Back-Alley Arms Dealer Booth (Old Foundry Row) & Special Ally NPCs (Doctor Hash & Tasha)
    this.buildArmsDealerBooth(bizHitMat);
    this.buildSpecialCityNpcs(bizHitMat);

    this.buildCityCitizens();
    this.cityGroup.add(this.cityCitizensGroup);
    this.cityGroup.add(this.cityCivicGroup);
  }

  private createProximityHalo(
    colorHex: string,
    size: number,
    zone: WorldZone,
    worldX: number,
    worldZ: number,
    opts: {
      y?: number;
      radius?: number;
      maxOpacity?: number;
      pulsePhase?: number;
      gateFn?: () => boolean;
    } = {}
  ): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.softGlowHalo,
      color: colorHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    const entry: ProximityHalo = {
      mesh,
      mat,
      zone,
      x: worldX,
      z: worldZ,
      y: opts.y,
      radius: opts.radius ?? 3.5,
      maxOpacity: opts.maxOpacity ?? 0.4,
      baseScale: 1,
      pulsePhase: opts.pulsePhase ?? 0,
      gateFn: opts.gateFn,
    };
    if (zone === 'interior') {
      this.interiorHalos.push(entry);
    } else {
      this.proximityHalos.push(entry);
    }
    return mesh;
  }

  private updateHaloAppearance(mesh: THREE.Mesh, colorHex: string, baseScale = 1, enabled = true) {
    (mesh.material as THREE.MeshBasicMaterial).color.set(colorHex);
    this.haloEnabledFlags.set(mesh, enabled);
    for (const h of this.proximityHalos) {
      if (h.mesh === mesh) {
        h.baseScale = baseScale;
        return;
      }
    }
    for (const h of this.interiorHalos) {
      if (h.mesh === mesh) {
        h.baseScale = baseScale;
        return;
      }
    }
  }

  private updateProximityHalos(elapsed: number) {
    const px = this.playerX;
    const pz = this.playerZ;
    const py = this.playerY;

    const tickHalo = (h: ProximityHalo) => {
      if (h.zone !== this.activeZone || this.isCinematicCamera) {
        h.mesh.visible = false;
        h.mat.opacity = 0;
        return;
      }
      const flag = this.haloEnabledFlags.get(h.mesh);
      if (flag === false || (h.gateFn && !h.gateFn())) {
        h.mesh.visible = false;
        h.mat.opacity = 0;
        return;
      }
      if (h.y !== undefined && Math.abs(py - h.y) > 1.85) {
        h.mesh.visible = false;
        h.mat.opacity = 0;
        return;
      }
      const dist = Math.hypot(px - h.x, pz - h.z);
      if (dist >= h.radius) {
        h.mesh.visible = false;
        h.mat.opacity = 0;
        return;
      }
      const inner = Math.min(0.85, h.radius * 0.25);
      const t = 1 - Math.max(0, Math.min(1, (dist - inner) / Math.max(0.4, h.radius - inner)));
      const smooth = t * t * (3 - 2 * t);
      const pulse = 0.94 + Math.sin(elapsed * 2.2 + h.pulsePhase) * 0.06;
      h.mesh.scale.setScalar(h.baseScale * pulse);
      h.mat.opacity = h.maxOpacity * smooth;
      h.mesh.visible = h.mat.opacity > 0.01;
    };

    for (let i = 0; i < this.proximityHalos.length; i++) {
      tickHalo(this.proximityHalos[i]);
    }
    for (let i = 0; i < this.interiorHalos.length; i++) {
      tickHalo(this.interiorHalos[i]);
    }

    if (this.activeZone === 'venue' && !this.isCinematicCamera) {
      for (let i = 0; i < this.venueHalos.length; i++) {
        const vh = this.venueHalos[i];
        const dist = Math.hypot(px - vh.x, pz - vh.z);
        if (dist >= vh.radius) {
          vh.mesh.visible = false;
          vh.mat.opacity = 0;
        } else {
          const t = 1 - Math.max(0, Math.min(1, (dist - 0.7) / Math.max(0.4, vh.radius - 0.7)));
          const smooth = t * t * (3 - 2 * t);
          const pulse = 0.94 + Math.sin(elapsed * 2.2 + i) * 0.06;
          vh.mesh.scale.setScalar(pulse);
          vh.mat.opacity = vh.maxOpacity * smooth;
          vh.mesh.visible = vh.mat.opacity > 0.01;
        }
      }
    } else {
      for (let i = 0; i < this.venueHalos.length; i++) {
        this.venueHalos[i].mesh.visible = false;
      }
    }
  }

  private getScaledBuildingTexture(
    key: string,
    baseTex: THREE.CanvasTexture,
    repeatX: number,
    repeatY: number
  ): THREE.CanvasTexture {
    const cacheKey = `${key}:${repeatX}:${repeatY}`;
    const existing = this.buildingTexCache.get(cacheKey);
    if (existing) return existing;
    const cloned = baseTex.clone();
    cloned.repeat.set(repeatX, repeatY);
    cloned.needsUpdate = true;
    this.buildingTexCache.set(cacheKey, cloned);
    return cloned;
  }

  private getWallFinishPack(
    archStyle: CityBuilding['archStyle'],
    slumStyle: 'brick' | 'tin' | 'concrete',
    level: number,
    variantIdx = 0,
    _isMidtownUv = false
  ): {
    mapKey: string;
    map: THREE.CanvasTexture;
    normalKey: string | null;
    normalMap: THREE.CanvasTexture | null;
  } {
    if (level <= 0) {
      const brickVars = this.textures.slumGraffitiBrickVariants;
      const tinVars = this.textures.slumGraffitiTinVariants;
      const concVars = this.textures.slumGraffitiConcreteVariants;
      const v = Math.abs(variantIdx) % Math.max(1, brickVars.length);
      if (slumStyle === 'tin') {
        return {
          mapKey: `slumGraffitiTin_v${v}`,
          map: tinVars[v] || this.textures.slumGraffitiTin,
          normalKey: 'tinNormal',
          normalMap: this.textures.tinNormal,
        };
      }
      if (slumStyle === 'concrete') {
        return {
          mapKey: `slumGraffitiConcrete_v${v}`,
          map: concVars[v] || this.textures.slumGraffitiConcrete,
          normalKey: null,
          normalMap: null,
        };
      }
      return {
        mapKey: `slumGraffitiBrick_v${v}`,
        map: brickVars[v] || this.textures.slumGraffitiBrick,
        normalKey: 'brickNormal',
        normalMap: this.textures.brickNormal,
      };
    }

    switch (archStyle) {
      case 'duplex_porch':
        return { mapKey: 'paintedClapboard', map: this.textures.paintedClapboard, normalKey: null, normalMap: null };
      case 'brownstone_stoop':
        return {
          mapKey: 'terracottaBrownstone',
          map: this.textures.terracottaBrownstone,
          normalKey: 'brickNormal',
          normalMap: this.textures.brickNormal,
        };
      case 'storefront_awning':
      case 'storefront_glass':
      case 'retro_diner':
      case 'club_marquee':
      case 'apothecary_gable':
        return {
          mapKey: 'glazedStorefrontTile',
          map: this.textures.glazedStorefrontTile,
          normalKey: null,
          normalMap: null,
        };
      case 'garage_bay':
      case 'industrial_sawtooth':
        return {
          mapKey: 'cladWarehouseMetal',
          map: this.textures.cladWarehouseMetal,
          normalKey: 'tinNormal',
          normalMap: this.textures.tinNormal,
        };
      case 'bunker_concrete':
      case 'civic_columns':
      case 'cinema_marquee':
        return {
          mapKey: 'ribbedPrecastConcrete',
          map: this.textures.ribbedPrecastConcrete,
          normalKey: null,
          normalMap: null,
        };
      case 'tenement_fire_escape':
      case 'clocktower_gable':
      default:
        return {
          mapKey: 'buildingBrick',
          map: this.textures.buildingBrick,
          normalKey: 'brickNormal',
          normalMap: this.textures.brickNormal,
        };
    }
  }

  private addArchetypeUpgradeKit(
    group: THREE.Group,
    archStyle: CityBuilding['archStyle'],
    level: number,
    accentColor: string,
    buildingHeight = 7.4
  ) {
    const trimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
    const stoneMat = new THREE.MeshStandardMaterial({ map: this.textures.civicLimestone, roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.65, roughness: 0.32 });
    const woodMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.78 });
    const leafMat = new THREE.MeshStandardMaterial({ map: this.textures.leafPixel, roughness: 0.74 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5 });
    const lanternGlassMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
    const crownBeaconMat = new THREE.MeshBasicMaterial({ color: accentColor });

    if (archStyle === 'duplex_porch' || archStyle === 'brownstone_stoop') {
      const lanternXs = archStyle === 'duplex_porch' ? [-0.68, 0.68] : [-0.95, 0.95];
      for (const lx of lanternXs) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.14), trimMat);
        bracket.position.set(lx, 2.04, 0.08);
        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), lanternGlassMat);
        lantern.position.set(lx, 1.92, 0.14);
        group.add(bracket, lantern);
      }

      if (level >= 2) {
        // Upper window lintel accent & porch-side flowerboxes clear of central window/sign
        const lintelAccent = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.18), brassMat);
        lintelAccent.position.set(0, 5.1, 0.12);
        group.add(lintelAccent);
        const flowerXs = archStyle === 'duplex_porch' ? [-2.65, 2.65] : [-2.3, 2.3];
        for (const px of flowerXs) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.26), woodMat);
          box.position.set(px, 0.36, 0.22);
          const greenery = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.22), leafMat);
          greenery.position.set(px, 0.54, 0.22);
          group.add(box, greenery);
        }
      }
      if (level >= 3) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.1, 1.0), trimMat);
        rack.position.set(0, buildingHeight + 0.18, -0.35);
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(3.0, 0.1, 1.15),
          new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.6, roughness: 0.24 })
        );
        panel.position.set(0, buildingHeight + 0.42, -0.35);
        panel.rotation.x = 0.34;
        const crownStrip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.14), crownBeaconMat);
        crownStrip.position.set(0, buildingHeight + 0.08, 0.2);
        group.add(rack, panel, crownStrip);
      }
      return;
    }

    if (archStyle === 'tenement_fire_escape' || archStyle === 'clocktower_gable' || archStyle === 'civic_columns') {
      const sconceXs =
        archStyle === 'clocktower_gable'
          ? [-1.95, -0.25]
          : archStyle === 'civic_columns'
          ? [-2.25, 2.25]
          : [-0.95, 0.95];
      for (const lx of sconceXs) {
        const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.14), lanternGlassMat);
        sconce.position.set(lx, 2.08, 0.12);
        group.add(sconce);
      }
      if (level >= 2) {
        const planterXs =
          archStyle === 'clocktower_gable'
            ? [-2.1, 2.1]
            : archStyle === 'civic_columns'
            ? [-2.45, 2.45]
            : [-1.02, 1.02];
        for (const px of planterXs) {
          const planter = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.44), stoneMat);
          planter.position.set(px, 0.26, 0.28);
          const shrub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.42, 8), leafMat);
          shrub.position.set(px, 0.64, 0.28);
          group.add(planter, shrub);
        }
      }
      if (level >= 3) {
        const roofBand = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.16), crownBeaconMat);
        roofBand.position.set(0, buildingHeight + 0.08, 0.2);
        group.add(roofBand);
        for (const fx of [-1.45, 0, 1.45]) {
          const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.56, 8), brassMat);
          finial.position.set(fx, buildingHeight + 0.4, 0.08);
          group.add(finial);
        }
      }
      return;
    }

    if (archStyle === 'garage_bay' || archStyle === 'industrial_sawtooth' || archStyle === 'bunker_concrete') {
      if (archStyle === 'bunker_concrete') {
        // West door already has a canopy in base architecture; add matching East door hood
        const eastHood = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.84), trimMat);
        eastHood.position.set(1.7, 2.38, 0.4);
        group.add(eastHood);
      } else {
        const steelHood = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.13, 0.64), trimMat);
        steelHood.position.set(0, 2.48, 0.32);
        group.add(steelHood);
      }
      for (const lx of [-2.08, 2.08]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.14, 8), lanternGlassMat);
        lamp.position.set(lx, 2.6, 0.24);
        group.add(lamp);
      }

      if (level >= 2) {
        const hoodEdgeNeon = new THREE.Mesh(
          new THREE.BoxGeometry(archStyle === 'bunker_concrete' ? 2.12 : 4.42, 0.07, 0.08),
          accentMat
        );
        hoodEdgeNeon.position.set(archStyle === 'bunker_concrete' ? 1.7 : 0, 2.48, archStyle === 'bunker_concrete' ? 0.82 : 0.64);
        group.add(hoodEdgeNeon);
        for (const bx of [-2.45, 2.45]) {
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.84, 8), brassMat);
          bollard.position.set(bx, 0.44, 0.42);
          group.add(bollard);
        }
      }
      if (level >= 3) {
        const turbine = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 0.62, 8), brassMat);
        turbine.position.set(0, buildingHeight + 0.48, -0.45);
        const roofNeon = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.16), crownBeaconMat);
        roofNeon.position.set(0, buildingHeight + 0.08, 0.2);
        group.add(turbine, roofNeon);
      }
      return;
    }

    // Storefronts, Diner, Cinema, Club, Apothecary: complementary sconces, under-canopy glow rail, clear pilasters & rooftop crown
    const sconceXs = archStyle === 'cinema_marquee' ? [-1.25, 1.25] : [-2.2, 2.2];
    for (const sx of sconceXs) {
      const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.14), lanternGlassMat);
      sconce.position.set(sx, 2.04, 0.14);
      group.add(sconce);
    }
    if (archStyle === 'retro_diner') {
      const dinerNeonRail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 0.08), accentMat);
      dinerNeonRail.position.set(0, 2.48, 0.14);
      group.add(dinerNeonRail);
    }

    if (level >= 2) {
      const canopyGlow = new THREE.Mesh(
        new THREE.BoxGeometry(archStyle === 'cinema_marquee' ? 6.4 : 3.2, 0.06, 0.08),
        lanternGlassMat
      );
      canopyGlow.position.set(0, archStyle === 'cinema_marquee' ? 2.38 : 2.22, archStyle === 'cinema_marquee' ? 0.96 : 0.48);
      group.add(canopyGlow);
      const pilasterXs = archStyle === 'cinema_marquee' ? [-4.35, 3.35] : [-2.25, 2.25];
      for (const px of pilasterXs) {
        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.24, 0.14), brassMat);
        pilaster.position.set(px, 1.14, 0.07);
        const planter = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.4), woodMat);
        planter.position.set(px, 0.22, 0.28);
        const shrub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.4, 8), leafMat);
        shrub.position.set(px, 0.56, 0.28);
        group.add(pilaster, planter, shrub);
      }
    }
    if (level >= 3) {
      const crest = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.32, 0.28), stoneMat);
      crest.position.set(0, buildingHeight + 0.32, 0.05);
      const crestTrim = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.32), brassMat);
      crestTrim.position.set(0, buildingHeight + 0.52, 0.05);
      const skylineStrip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.14), crownBeaconMat);
      skylineStrip.position.set(0, buildingHeight + 0.08, 0.2);
      group.add(crest, crestTrim, skylineStrip);
    }
  }

  private buildSubwayStationGeometry(
    sub: SubwayStationDef,
    floorMat: THREE.Material,
    wallMat: THREE.Material,
    trimMat: THREE.Material,
    ironMat: THREE.Material
  ) {
    const sg = new THREE.Group();
    const hw = sub.w / 2;
    const hd = sub.d / 2;
    const depthH = 0.35 - sub.floorY;

    // Sunken concourse pit floor + lower tiled side & back walls
    const pitFloor = new THREE.Mesh(new THREE.BoxGeometry(sub.w + 0.3, 0.16, sub.d + 0.3), floorMat);
    pitFloor.position.set(sub.x, sub.floorY - 0.08, sub.z);
    pitFloor.receiveShadow = true;
    sg.add(pitFloor);

    const wallCenterY = sub.floorY + depthH / 2;
    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, depthH, sub.d + 0.24), wallMat);
      sideWall.position.set(sub.x + side * (hw + 0.12), wallCenterY, sub.z);
      const curbTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, sub.d + 0.32), trimMat);
      curbTop.position.set(sub.x + side * (hw + 0.12), 0.35, sub.z);
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, sub.d + 0.2), ironMat);
      railTop.position.set(sub.x + side * (hw + 0.12), 1.02, sub.z);
      sg.add(sideWall, curbTop, railTop);
      for (let pz = -hd + 0.2; pz <= hd - 0.1; pz += 1.45) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.08), ironMat);
        post.position.set(sub.x + side * (hw + 0.12), 0.68, sub.z + pz);
        sg.add(post);
      }
    }

    const backZ = sub.descendDir === 'south' ? sub.z + hd + 0.12 : sub.z - hd - 0.12;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(sub.w + 0.48, depthH, 0.24), wallMat);
    backWall.position.set(sub.x, wallCenterY, backZ);
    const backCap = new THREE.Mesh(new THREE.BoxGeometry(sub.w + 0.56, 0.12, 0.32), trimMat);
    backCap.position.set(sub.x, 0.35, backZ);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(sub.w + 0.36, 0.06, 0.08), ironMat);
    backRail.position.set(sub.x, 1.02, backZ);
    sg.add(backWall, backCap, backRail);

    // Illuminated Subway Entrance Gantry Arch, Crossbar Housing & Signboard at stair head
    const headZ = sub.descendDir === 'south' ? sub.z - hd + 0.12 : sub.z + hd - 0.12;
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.75, 0.24), ironMat);
      pillar.position.set(sub.x + side * (hw + 0.12), 1.45, headZ);
      sg.add(pillar);
    }
    const headerSign = this.createSignMesh(
      sub.label,
      sub.sublabel,
      sub.w + 0.55,
      0.72,
      '#151c27',
      '#f1f5f9',
      sub.accentColor,
      'metal'
    );
    headerSign.position.set(sub.x, 2.65, headZ);
    headerSign.rotation.y = sub.descendDir === 'south' ? Math.PI : 0;

    // Anchored steel gantry crossbar + underside LED light housing (no floating mid-air strip)
    const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(sub.w + 0.48, 0.16, 0.3), ironMat);
    gantryBeam.position.set(sub.x, 2.22, headZ);
    const gantryLampMat = new THREE.MeshBasicMaterial({ color: sub.accentColor });
    const gantryLampBar = new THREE.Mesh(new THREE.BoxGeometry(sub.w - 0.12, 0.06, 0.16), gantryLampMat);
    gantryLampBar.position.set(sub.x, 2.11, headZ);

    // Recessed stairwell wall sconces bolted directly into the tiled inner walls
    for (const side of [-1, 1]) {
      const sconceX = sub.x + side * (hw - 0.03);
      const sconceZ = sub.z + (sub.descendDir === 'south' ? hd * 0.22 : -hd * 0.22);
      const sconceFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.65), ironMat);
      sconceFrame.position.set(sconceX, sub.floorY + 0.72, sconceZ);
      const sconceLens = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.54), gantryLampMat);
      sconceLens.position.set(sconceX - side * 0.025, sub.floorY + 0.72, sconceZ);
      sg.add(sconceFrame, sconceLens);
    }
    sg.add(headerSign, gantryBeam, gantryLampBar);

    // 10 Descending Stair Treads
    const stairLen = sub.d * 0.66;
    const steps = 10;
    const stepLen = stairLen / steps;
    const totalDrop = 0.08 - sub.floorY;
    const stepH = totalDrop / steps;
    for (let s = 0; s < steps; s++) {
      const tMid = (s + 0.5) / steps;
      const sy = 0.08 - totalDrop * tMid;
      const sz =
        sub.descendDir === 'south'
          ? sub.z - hd + stairLen * tMid
          : sub.z + hd - stairLen * tMid;
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(sub.w - 0.16, stepH + 0.08, stepLen + 0.04),
        trimMat
      );
      tread.position.set(sub.x, sy - stepH * 0.25, sz);
      tread.receiveShadow = true;
      sg.add(tread);
    }

    this.cityGroup.add(sg);
  }

  private buildElevatedStairsAndBalconies(ironMat: THREE.Material, deckMat: THREE.Material) {
    const railAccentMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 });

    for (const surf of ELEVATED_DECK_SURFACES) {
      const sw = surf.maxX - surf.minX;
      const sd = surf.maxZ - surf.minZ;
      const cx = (surf.minX + surf.maxX) / 2;
      const cz = (surf.minZ + surf.maxZ) / 2;

      if (surf.rampAxis && surf.rampStartY !== undefined && surf.rampEndY !== undefined) {
        const span = surf.rampAxis === 'x' ? sw : sd;
        const steps = Math.max(12, Math.round(span * 3.5));
        const startY = surf.rampStartY;
        const endY = surf.rampEndY;
        for (let i = 0; i < steps; i++) {
          const t = (i + 0.5) / steps;
          const stepY = startY + (endY - startY) * t;
          if (surf.rampAxis === 'x') {
            const stepX = surf.minX + sw * t;
            const tread = new THREE.Mesh(
              new THREE.BoxGeometry(sw / steps + 0.04, 0.12, sd - 0.12),
              ironMat
            );
            tread.position.set(stepX, stepY - 0.06, cz);
            tread.castShadow = true;
            tread.receiveShadow = true;
            this.cityGroup.add(tread);
          } else {
            const stepZ = surf.minZ + sd * t;
            const tread = new THREE.Mesh(
              new THREE.BoxGeometry(sw - 0.12, 0.12, sd / steps + 0.04),
              ironMat
            );
            tread.position.set(cx, stepY - 0.06, stepZ);
            tread.castShadow = true;
            tread.receiveShadow = true;
            this.cityGroup.add(tread);
          }
        }

        const rise = endY - startY;
        const slopeLen = Math.hypot(span, rise);
        const angle = Math.atan2(rise, span);
        const midY = (startY + endY) / 2;

        // Twin structural side stringers + safety handrails on both sides of the stair flight
        const sideCoords =
          surf.rampAxis === 'x' ? [surf.minZ + 0.08, surf.maxZ - 0.08] : [surf.minX + 0.08, surf.maxX - 0.08];
        for (const sideC of sideCoords) {
          const stringer = new THREE.Mesh(
            new THREE.BoxGeometry(
              surf.rampAxis === 'x' ? slopeLen + 0.06 : 0.1,
              0.16,
              surf.rampAxis === 'z' ? slopeLen + 0.06 : 0.1
            ),
            ironMat
          );
          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(
              surf.rampAxis === 'x' ? slopeLen : 0.06,
              0.06,
              surf.rampAxis === 'z' ? slopeLen : 0.06
            ),
            railAccentMat
          );
          if (surf.rampAxis === 'x') {
            stringer.position.set(cx, midY - 0.1, sideC);
            stringer.rotation.z = angle;
            rail.position.set(cx, midY + 0.85, sideC);
            rail.rotation.z = angle;
          } else {
            stringer.position.set(sideC, midY - 0.1, cz);
            stringer.rotation.x = -angle;
            rail.position.set(sideC, midY + 0.85, cz);
            rail.rotation.x = -angle;
          }
          this.cityGroup.add(stringer, rail);
        }

        // Ground landing pad at the base of ground-anchored staircases
        if (startY <= 0.15 || endY <= 0.15) {
          const lowAtStart = startY <= endY;
          const pad = new THREE.Mesh(
            new THREE.BoxGeometry(surf.rampAxis === 'x' ? 0.9 : sw, 0.08, surf.rampAxis === 'z' ? 0.9 : sd),
            deckMat
          );
          if (surf.rampAxis === 'x') {
            pad.position.set(lowAtStart ? surf.minX - 0.42 : surf.maxX + 0.42, 0.11, cz);
          } else {
            pad.position.set(cx, 0.11, lowAtStart ? surf.minZ - 0.42 : surf.maxZ + 0.42);
          }
          pad.receiveShadow = true;
          this.cityGroup.add(pad);
        }
      } else {
        // Elevated Balcony / Terrace / Rooftop Deck Slab
        const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.18, sd), deckMat);
        slab.position.set(cx, surf.y - 0.09, cz);
        slab.castShadow = true;
        slab.receiveShadow = true;
        this.cityGroup.add(slab);

        if (surf.isRooftopDeck) {
          // Rooftop terrace sits flush atop its building parapet with corner steel anchor plates
          for (const px of [surf.minX + 0.2, surf.maxX - 0.2]) {
            for (const pz of [surf.minZ + 0.2, surf.maxZ - 0.2]) {
              const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.24), ironMat);
              plate.position.set(px, surf.y - 0.16, pz);
              this.cityGroup.add(plate);
            }
          }
        } else {
          // Grounded structural columns for balconies & landings (grounded cleanly at 0.09m)
          const baseY = 0.09;
          const colH = Math.max(0.4, surf.y - baseY - 0.14);
          const colY = baseY + colH / 2;
          if (surf.id === 'b_cn_5_terrace_3f') {
            const cornerPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, colH, 0.16), ironMat);
            cornerPost.position.set(surf.maxX - 0.18, colY, surf.minZ + 0.18);
            const strut = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.14), ironMat);
            strut.position.set(4.85, surf.y - 0.65, surf.maxZ - 0.25);
            strut.rotation.z = 0.58;
            this.cityGroup.add(cornerPost, strut);
          } else {
            for (const px of [surf.minX + 0.16, surf.maxX - 0.16]) {
              for (const pz of [surf.minZ + 0.16, surf.maxZ - 0.16]) {
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, colH, 0.14), ironMat);
                post.position.set(px, colY, pz);
                this.cityGroup.add(post);
              }
            }
          }
        }

        // Exposed perimeter guardrails respecting openEdges & stair-throat railGaps
        const openSet = new Set(surf.openEdges || []);
        const edges: Array<'north' | 'south' | 'west' | 'east'> = ['north', 'south', 'west', 'east'];
        for (const edge of edges) {
          if (openSet.has(edge)) continue;
          const isNS = edge === 'north' || edge === 'south';
          const rangeMin = isNS ? surf.minX : surf.minZ;
          const rangeMax = isNS ? surf.maxX : surf.maxZ;
          const matchingGaps = (surf.railGaps || []).filter((g) => g.edge === edge);
          const segs = subtractRailGaps(rangeMin, rangeMax, matchingGaps);
          const fixedCoord =
            edge === 'north'
              ? surf.minZ + 0.06
              : edge === 'south'
              ? surf.maxZ - 0.06
              : edge === 'west'
              ? surf.minX + 0.06
              : surf.maxX - 0.06;

          for (const [sA, sB] of segs) {
            const segLen = sB - sA;
            if (segLen < 0.2) continue;
            const segMid = (sA + sB) / 2;

            for (const railY of [surf.y + 0.88, surf.y + 0.46]) {
              const bar = new THREE.Mesh(
                new THREE.BoxGeometry(isNS ? segLen : 0.06, 0.06, isNS ? 0.06 : segLen),
                railAccentMat
              );
              bar.position.set(isNS ? segMid : fixedCoord, railY, isNS ? fixedCoord : segMid);
              this.cityGroup.add(bar);
            }

            const postCount = Math.max(2, Math.round(segLen / 0.95) + 1);
            for (let pi = 0; pi < postCount; pi++) {
              const t = postCount === 1 ? 0.5 : pi / (postCount - 1);
              const coord = sA + segLen * t;
              const vPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 0.06), ironMat);
              vPost.position.set(isNS ? coord : fixedCoord, surf.y + 0.44, isNS ? fixedCoord : coord);
              this.cityGroup.add(vPost);
            }
          }
        }
      }
    }
  }

  private spawnCitizenRuntime(
    cit: CitizenProfile,
    idx: number,
    initialDayProgress: number,
    spawnAtHomeOnly: boolean,
    shadowGeo: THREE.BufferGeometry,
    shadowMat: THREE.Material
  ) {
    if (this.knownCitizenIds.has(cit.id)) return;
    this.knownCitizenIds.add(cit.id);

    const rig = buildCharacterRig(
      {
        gender: cit.gender || 'male',
        skinTone: cit.skinTone,
        hairOrHat: cit.hairOrHat || (cit.hasHat ? 'cap' : 'short_hair'),
        hairColor: cit.hairColor,
        eyeStyle: cit.eyeStyle || 'focused',
        facialHair: cit.facialHair || 'none',
        glasses: cit.glasses || 'none',
        outfitColor: cit.shirtColor,
        accessory: cit.accessory || 'none',
      },
      {
        withBackpack: false,
        withLocatorRing: false,
        pantsColor: cit.pantsColor,
      }
    );
    this.citizenRigs.push(rig);

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.02;
    rig.group.add(shadow);

    const homeNodeId = RESIDENTIAL_DOOR_NODES[cit.homeBuildingId];
    const homeNode = CITY_SIDEWALK_NODES[homeNodeId] || { x: -24.5, z: 5.8 };

    const activeShiftNow = isShiftActiveForProgress(cit.shift, initialDayProgress);
    let activity: CitizenActivityState = 'at_home';
    let targetBusinessId: CityBusinessId | null = null;
    let routeNodeIds: string[] = [homeNodeId];
    let routeIndex = 0;
    let startX = homeNode.x;
    let startZ = homeNode.z;
    let routeSeed = (idx + 1) * 131 + 17;
    let nextTripDelay = 0.8 + ((idx * 19) % 13) * 1.15;

    const unlockedFavs = cit.favoriteBusinesses.filter((bid) =>
      isBusinessUnlockedByGrowth(this.latestState, bid)
    );
    const shopPool = unlockedFavs.length > 0 ? unlockedFavs : cit.favoriteBusinesses;
    let destQueue: CitizenTourStop[] = [];
    let destIndex = 0;

    if (!spawnAtHomeOnly && activeShiftNow && idx % 3 === 0 && shopPool.length > 0) {
      const chosenBiz = shopPool[idx % shopPool.length];
      const shopNodeId = BUSINESS_DOOR_NODES[chosenBiz];
      const secondBiz = shopPool.length > 1 ? shopPool[(idx + 1) % shopPool.length] : null;
      const plazaNode = CITY_CIVIC_HUB_NODES[idx % CITY_CIVIC_HUB_NODES.length];
      destQueue = [{ kind: 'shop', nodeId: shopNodeId, businessId: chosenBiz }];
      if (plazaNode && plazaNode !== shopNodeId && plazaNode !== homeNodeId) {
        destQueue.push({ kind: 'plaza', nodeId: plazaNode });
      }
      if (secondBiz && secondBiz !== chosenBiz) {
        destQueue.push({ kind: 'shop', nodeId: BUSINESS_DOOR_NODES[secondBiz], businessId: secondBiz });
      }

      const path = findUniqueSidewalkPath(homeNodeId, shopNodeId, routeSeed);
      if (path.length >= 2) {
        activity = 'walking_to_shop';
        targetBusinessId = chosenBiz;
        routeNodeIds = path;
        routeIndex = Math.min(path.length - 1, Math.max(1, Math.floor(path.length * (0.28 + (idx % 4) * 0.14))));
        const wp = CITY_SIDEWALK_NODES[path[routeIndex - 1]] || homeNode;
        const citizenColliders = getCitizenAvoidColliders(this.latestState);
        const safeInit = resolveCircleCollisions(
          wp.x,
          wp.z,
          0.34,
          citizenColliders,
          CITY_BOUNDS
        );
        startX = safeInit.x;
        startZ = safeInit.z;
        nextTripDelay = 0;
      }
    }

    const startY = getCityGroundElevation(startX, startZ, 0.09);
    rig.group.position.set(startX, startY, startZ);
    rig.group.visible = activity !== 'at_home';
    this.cityCitizensGroup.add(rig.group);

    this.citizenRuntimes.push({
      id: cit.id,
      homeBuildingId: cit.homeBuildingId,
      startingNodeId: homeNodeId,
      shift: cit.shift,
      favoriteBusinesses: cit.favoriteBusinesses,
      group: rig.group,
      rig,
      x: startX,
      z: startZ,
      yaw: 0,
      walkPhase: idx * 0.7,
      speed: 1.42 + ((idx * 37) % 11) * 0.062,
      activity,
      targetBusinessId,
      destQueue,
      destIndex,
      routeNodeIds,
      routeIndex,
      waitTimer: 0,
      nextTripDelay,
      stuckTimer: 0,
      bestDistToWp: Infinity,
      noProgressTimer: 0,
      strictCenterTimer: 0,
      detourSign: idx % 2 === 0 ? 1 : -1,
      detourTimer: 0,
      tripCount: 1,
      routeSeed,
      lanePref: ((idx % 5) - 2) * 0.12,
    });
  }

  private ensureCitizenShadowAssets(): {
    shadowGeo: THREE.BufferGeometry;
    shadowMat: THREE.Material;
  } {
    if (this.citizenSharedGeos.length > 0 && this.citizenCreatedMats.length > 0) {
      return {
        shadowGeo: this.citizenSharedGeos[0],
        shadowMat: this.citizenCreatedMats[0],
      };
    }
    const shadowGeo = new THREE.PlaneGeometry(0.68, 0.68);
    shadowGeo.rotateX(-Math.PI / 2);
    this.citizenSharedGeos.push(shadowGeo);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.citizenCreatedMats.push(shadowMat);
    return { shadowGeo, shadowMat };
  }

  private buildCityCitizens() {
    this.clearGroup(this.cityCitizensGroup);
    this.citizenRuntimes = [];
    this.knownCitizenIds.clear();
    this.citizenRigs.forEach((r) => r.dispose());
    this.citizenRigs = [];
    this.citizenSharedGeos.forEach((g) => g.dispose());
    this.citizenSharedGeos = [];
    this.citizenCreatedMats.forEach((m) => m.dispose());
    this.citizenCreatedMats = [];

    const { shadowGeo, shadowMat } = this.ensureCitizenShadowAssets();
    const initialDayProgress = this.latestState?.dayProgress ?? 0;

    INITIAL_CITIZENS.forEach((cit, idx) => {
      this.spawnCitizenRuntime(cit, idx, initialDayProgress, false, shadowGeo, shadowMat);
    });
    this.syncCitizensFromState(this.latestState);
  }

  private syncCitizensFromState(state: GameState) {
    const saved = state.citizens || [];
    if (saved.length <= this.knownCitizenIds.size) return;

    const { shadowGeo, shadowMat } = this.ensureCitizenShadowAssets();
    const poolMap = new Map<string, CitizenProfile>();
    for (const c of INITIAL_CITIZENS) poolMap.set(c.id, c);
    for (const c of MOVE_IN_CITIZENS_POOL) poolMap.set(c.id, c);

    saved.forEach((sc, idx) => {
      if (this.knownCitizenIds.has(sc.id)) return;
      const profile = poolMap.get(sc.id);
      if (!profile) return;
      this.spawnCitizenRuntime(
        profile,
        idx + 24,
        state.dayProgress ?? 0,
        true,
        shadowGeo,
        shadowMat
      );
    });
  }

  private updateCitizens(dt: number) {
    if (this.activeZone !== 'city' && !this.isCinematicCamera) return;
    if (this.latestState.paused || this.latestState.raid.active || this.latestState.isArrested) {
      return;
    }

    const dayProgress = this.latestState.dayProgress ?? 0;
    const savedCitizens = this.latestState.citizens || [];
    const simMult = Math.max(1, this.latestState.simSpeed || 1);
    const stepDt = dt * simMult;
    const citizenColliders = getCitizenAvoidColliders(this.latestState);

    // Shared dynamic obstacle circles (moving traffic cars, player, patrolling cops, hitmen)
    const baseDynObstacles: Array<{ x: number; z: number; r: number }> = [];
    for (let ci = 0; ci < this.trafficCars.length; ci++) {
      const car = this.trafficCars[ci];
      baseDynObstacles.push({ x: car.x, z: car.z, r: 1.55 });
    }
    if (!this.isCinematicCamera && this.activeZone === 'city') {
      baseDynObstacles.push({ x: this.playerX, z: this.playerZ, r: 0.42 });
    }
    for (let ci = 0; ci < this.cops.length; ci++) {
      const cp = this.cops[ci];
      baseDynObstacles.push({ x: cp.x, z: cp.z, r: 0.36 });
    }
    for (let hi = 0; hi < this.hitmen.length; hi++) {
      const hm = this.hitmen[hi];
      baseDynObstacles.push({ x: hm.x, z: hm.z, r: 0.4 });
    }

    for (let i = 0; i < this.citizenRuntimes.length; i++) {
      const rt = this.citizenRuntimes[i];
      const profile = savedCitizens.find((c) => c.id === rt.id);
      const homeNodeId = rt.startingNodeId || RESIDENTIAL_DOOR_NODES[rt.homeBuildingId];

      if (rt.strictCenterTimer > 0) {
        rt.strictCenterTimer = Math.max(0, rt.strictCenterTimer - stepDt);
      }

      if (rt.activity === 'at_home') {
        rt.group.visible = false;
        rt.nextTripDelay -= stepDt;
        if (rt.nextTripDelay <= 0) {
          const shiftOn = isShiftActiveForProgress(rt.shift, dayProgress);
          if (!shiftOn) {
            rt.nextTripDelay = 3.2 + (i % 4) * 0.9;
            continue;
          }
          const unlockedFavs = rt.favoriteBusinesses.filter((bid) =>
            isBusinessUnlockedByGrowth(this.latestState, bid)
          );
          const pool = unlockedFavs.length > 0 ? unlockedFavs : rt.favoriteBusinesses;
          const firstIdx = (rt.tripCount + i) % pool.length;
          const biz1 = pool[firstIdx];
          const tourStops: CitizenTourStop[] = [
            { kind: 'shop', nodeId: BUSINESS_DOOR_NODES[biz1], businessId: biz1 },
          ];
          const plazaNode = CITY_CIVIC_HUB_NODES[(i + rt.tripCount) % CITY_CIVIC_HUB_NODES.length];
          if (plazaNode && plazaNode !== tourStops[0].nodeId && plazaNode !== homeNodeId) {
            tourStops.push({ kind: 'plaza', nodeId: plazaNode });
          }
          if (pool.length > 1) {
            const biz2 = pool[(firstIdx + 1) % pool.length];
            const biz2Node = BUSINESS_DOOR_NODES[biz2];
            if (biz2 !== biz1 && biz2Node !== plazaNode) {
              tourStops.push({ kind: 'shop', nodeId: biz2Node, businessId: biz2 });
            }
          }

          rt.tripCount += 1;
          rt.routeSeed = (rt.routeSeed * 1664525 + 1013904223 + rt.tripCount * 97) >>> 0;
          const firstStop = tourStops[0];
          const path = findUniqueSidewalkPath(homeNodeId, firstStop.nodeId, rt.routeSeed);
          const homeNode = CITY_SIDEWALK_NODES[homeNodeId];
          if (homeNode && path.length > 0) {
            const safeStart = resolveCircleCollisions(
              homeNode.x,
              homeNode.z,
              0.34,
              citizenColliders,
              CITY_BOUNDS
            );
            rt.x = safeStart.x;
            rt.z = safeStart.z;
            rt.destQueue = tourStops;
            rt.destIndex = 0;
            rt.routeNodeIds = path;
            rt.routeIndex = path.length > 1 ? 1 : 0;
            rt.targetBusinessId = firstStop.businessId ?? null;
            rt.activity = 'walking_to_shop';
            rt.stuckTimer = 0;
            rt.bestDistToWp = Infinity;
            rt.noProgressTimer = 0;
            rt.strictCenterTimer = 0;
            rt.detourTimer = 0;
            rt.group.visible = true;
            rt.group.position.set(rt.x, getCityGroundElevation(rt.x, rt.z, 0.09), rt.z);
          } else {
            rt.nextTripDelay = 4;
          }
        }
        continue;
      }

      if (rt.activity === 'shopping') {
        rt.group.visible = true;
        rt.waitTimer -= stepDt;
        rt.rig.leftLeg.rotation.x = THREE.MathUtils.damp(rt.rig.leftLeg.rotation.x, 0, 10, dt);
        rt.rig.rightLeg.rotation.x = THREE.MathUtils.damp(rt.rig.rightLeg.rotation.x, 0, 10, dt);
        rt.rig.leftArm.rotation.x = THREE.MathUtils.damp(rt.rig.leftArm.rotation.x, 0, 10, dt);
        rt.rig.rightArm.rotation.x = THREE.MathUtils.damp(rt.rig.rightArm.rotation.x, 0, 10, dt);
        rt.group.position.set(rt.x, getCityGroundElevation(rt.x, rt.z, 0.09), rt.z);

        if (rt.waitTimer <= 0) {
          const curStop = rt.destQueue[rt.destIndex];
          const fromNodeId =
            curStop?.nodeId ??
            (rt.targetBusinessId ? BUSINESS_DOOR_NODES[rt.targetBusinessId] : homeNodeId);
          rt.tripCount += 1;
          rt.routeSeed = (rt.routeSeed * 1664525 + 1013904223 + rt.tripCount * 53) >>> 0;
          rt.destIndex += 1;

          if (rt.destIndex < rt.destQueue.length) {
            const nextStop = rt.destQueue[rt.destIndex];
            const pathNext = findUniqueSidewalkPath(fromNodeId, nextStop.nodeId, rt.routeSeed);
            rt.routeNodeIds = pathNext;
            rt.routeIndex = pathNext.length > 1 ? 1 : 0;
            rt.targetBusinessId = nextStop.businessId ?? null;
            rt.activity = 'walking_to_shop';
          } else {
            const pathHome = findUniqueSidewalkPath(fromNodeId, homeNodeId, rt.routeSeed);
            rt.routeNodeIds = pathHome;
            rt.routeIndex = pathHome.length > 1 ? 1 : 0;
            rt.targetBusinessId = null;
            rt.activity = 'walking_home';
          }
          rt.stuckTimer = 0;
          rt.bestDistToWp = Infinity;
          rt.noProgressTimer = 0;
          rt.strictCenterTimer = 0;
          rt.detourTimer = 0;
        }
        continue;
      }

      // Walking along validated orthogonal sidewalk graph (walking_to_shop or walking_home)
      rt.group.visible = true;
      const wpId = rt.routeNodeIds[rt.routeIndex];
      const wp = CITY_SIDEWALK_NODES[wpId];
      if (!wp) {
        rt.activity = 'at_home';
        rt.targetBusinessId = null;
        rt.nextTripDelay = 4 + (i % 5) * 1.5;
        continue;
      }

      const isFinalWp = rt.routeIndex >= rt.routeNodeIds.length - 1;
      const prevWpIdx = rt.routeIndex > 0 ? rt.routeIndex - 1 : null;
      const prevWp = prevWpIdx !== null ? CITY_SIDEWALK_NODES[rt.routeNodeIds[prevWpIdx]] : null;
      let offX = 0;
      let offZ = 0;
      if (rt.strictCenterTimer <= 0 && !isFinalWp && prevWp) {
        const segX = wp.x - prevWp.x;
        const segZ = wp.z - prevWp.z;
        const segLen = Math.hypot(segX, segZ);
        if (segLen > 0.05) {
          const rx = segZ / segLen;
          const rz = -segX / segLen;
          const laneOffset = THREE.MathUtils.clamp(rt.lanePref * 0.55, -0.14, 0.14);
          const candTx = wp.x + rx * laneOffset;
          const candTz = wp.z + rz * laneOffset;
          const midX = (rt.x + candTx) * 0.5;
          const midZ = (rt.z + candTz) * 0.5;
          if (
            isPointClearOfColliders(candTx, candTz, 0.42, citizenColliders, CITY_BOUNDS) &&
            isPointClearOfColliders(midX, midZ, 0.42, citizenColliders, CITY_BOUNDS)
          ) {
            offX = rx * laneOffset;
            offZ = rz * laneOffset;
          }
        }
      }

      const tx = wp.x + offX;
      const tz = wp.z + offZ;
      const dx = tx - rt.x;
      const dz = tz - rt.z;
      const dist = Math.hypot(dx, dz);
      const captureDist = isFinalWp ? 0.42 : 0.48;

      if (dist < captureDist) {
        rt.stuckTimer = 0;
        rt.bestDistToWp = Infinity;
        rt.noProgressTimer = 0;
        if (rt.routeIndex < rt.routeNodeIds.length - 1) {
          rt.routeIndex += 1;
        } else if (rt.activity === 'walking_to_shop') {
          const curStop = rt.destQueue[rt.destIndex];
          const boughtBiz = curStop?.kind === 'shop' ? (curStop.businessId ?? rt.targetBusinessId) : null;
          rt.activity = 'shopping';
          rt.waitTimer =
            curStop?.kind === 'plaza'
              ? 1.9 + (i % 3) * 0.65
              : 2.3 + (i % 4) * 0.85;
          if (boughtBiz && (!profile || profile.tripsToday < 4)) {
            this.callbacks.onCitizenPurchase?.(rt.id, boughtBiz);
          }
        } else {
          rt.activity = 'at_home';
          rt.targetBusinessId = null;
          rt.nextTripDelay = 4.5 + ((i * 7) % 8) * 1.9;
          rt.group.visible = false;
        }
      } else {
        if (dist < rt.bestDistToWp - 0.04) {
          rt.bestDistToWp = dist;
          rt.noProgressTimer = Math.max(0, rt.noProgressTimer - stepDt * 2.0);
        } else {
          rt.noProgressTimer += stepDt;
        }

        const moveStep = Math.min(dist, rt.speed * stepDt);

        // Disable crowd repulsion briefly if recovering toward node center so citizens never orbit waypoints
        const dynCircles = rt.strictCenterTimer > 0 ? [] : [...baseDynObstacles];
        if (rt.strictCenterTimer <= 0) {
          for (let j = 0; j < this.citizenRuntimes.length; j++) {
            if (j === i) continue;
            const other = this.citizenRuntimes[j];
            if (!other.group.visible || other.activity === 'at_home') continue;
            const dOther = Math.hypot(other.x - rt.x, other.z - rt.z);
            if (dOther < 2.2) {
              dynCircles.push({ x: other.x, z: other.z, r: 0.26 });
            }
          }
        }

        const steered = steerClearStep(
          rt.x,
          rt.z,
          tx,
          tz,
          moveStep,
          0.34,
          citizenColliders,
          CITY_BOUNDS,
          rt.detourSign,
          dynCircles
        );

        let nx = steered.x;
        let nz = steered.z;

        // Soft personal-space repulsion (disabled during strict node-center convergence to prevent orbits)
        if (rt.strictCenterTimer <= 0 && dist > 0.65) {
          for (let j = 0; j < this.citizenRuntimes.length; j++) {
            if (j === i) continue;
            const other = this.citizenRuntimes[j];
            if (!other.group.visible || other.activity === 'at_home') continue;
            const ox = nx - other.x;
            const oz = nz - other.z;
            const oDist = Math.hypot(ox, oz);
            if (oDist > 0.001 && oDist < 0.72) {
              const push = Math.min(0.12, (0.72 - oDist) * 0.3);
              const candX = nx + (ox / oDist) * push;
              const candZ = nz + (oz / oDist) * push;
              if (isPointClearOfColliders(candX, candZ, 0.36, citizenColliders, CITY_BOUNDS)) {
                nx = candX;
                nz = candZ;
              }
            }
          }
        }

        if (!this.isCinematicCamera && this.activeZone === 'city' && this.playerY < 0.7) {
          const pDist = Math.hypot(nx - this.playerX, nz - this.playerZ);
          if (pDist < 0.85) {
            const pAngle =
              pDist > 0.001
                ? Math.atan2(nx - this.playerX, nz - this.playerZ)
                : rt.yaw + Math.PI * 0.5;
            const push = Math.min(moveStep * 1.35 + 0.06, 0.9 - pDist);
            const candX = nx + Math.sin(pAngle) * push;
            const candZ = nz + Math.cos(pAngle) * push;
            if (isPointClearOfColliders(candX, candZ, 0.36, citizenColliders, CITY_BOUNDS)) {
              nx = candX;
              nz = candZ;
            }
          }
        }

        const resolved = resolveCircleCollisions(
          nx,
          nz,
          0.34,
          citizenColliders,
          CITY_BOUNDS
        );
        const moved = Math.hypot(resolved.x - rt.x, resolved.z - rt.z);

        if (moved < moveStep * 0.2) {
          rt.stuckTimer += stepDt;
        } else {
          rt.stuckTimer = Math.max(0, rt.stuckTimer - stepDt * 2);
        }

        if (rt.noProgressTimer > 0.65 && rt.strictCenterTimer <= 0) {
          rt.strictCenterTimer = 1.1;
          rt.detourSign *= -1;
        }

        // Anti-spiral & wall-collision recovery: recompute valid sidewalk path from nearest clear node
        if (rt.noProgressTimer > 1.45 || rt.stuckTimer > 1.1) {
          rt.detourSign *= -1;
          rt.stuckTimer = 0;
          rt.noProgressTimer = 0;
          rt.bestDistToWp = Infinity;
          rt.strictCenterTimer = 1.25;
          rt.tripCount += 1;
          rt.routeSeed = (rt.routeSeed + 313) >>> 0;

          const curStop = rt.destQueue[rt.destIndex];
          const destNodeId =
            rt.activity === 'walking_to_shop'
              ? (curStop?.nodeId ??
                (rt.targetBusinessId ? BUSINESS_DOOR_NODES[rt.targetBusinessId] : homeNodeId))
              : homeNodeId;
          const nearestId = findNearestClearSidewalkNode(resolved.x, resolved.z, (cx, cz) =>
            isPointClearOfColliders(cx, cz, 0.36, citizenColliders, CITY_BOUNDS)
          );
          const nearestNode = CITY_SIDEWALK_NODES[nearestId];
          const reroute = findUniqueSidewalkPath(nearestId, destNodeId, rt.routeSeed);
          if (reroute.length > 0) {
            rt.routeNodeIds = reroute;
            const distToNearest = nearestNode
              ? Math.hypot(nearestNode.x - resolved.x, nearestNode.z - resolved.z)
              : Infinity;
            rt.routeIndex = distToNearest < 0.65 && reroute.length > 1 ? 1 : 0;
          }
        }

        rt.x = resolved.x;
        rt.z = resolved.z;

        const targetYaw = Math.atan2(steered.dirX, steered.dirZ);
        let yawDiff = targetYaw - rt.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        rt.yaw += yawDiff * Math.min(1, dt * 9);

        rt.walkPhase += dt * (6.2 + rt.speed * 1.15);
        const swing = Math.sin(rt.walkPhase) * 0.45;
        rt.rig.leftLeg.rotation.x = swing;
        rt.rig.rightLeg.rotation.x = -swing;
        rt.rig.leftArm.rotation.x = -swing * 0.65;
        rt.rig.rightArm.rotation.x = swing * 0.65;

        const strideBob = Math.abs(Math.sin(rt.walkPhase)) * 0.025;
        const groundY = getCityGroundElevation(rt.x, rt.z, 0.09);
        rt.group.position.set(rt.x, groundY + strideBob, rt.z);
        rt.group.rotation.y = rt.yaw;
      }
    }

    const now = performance.now();
    if (now - this.lastCitizenSyncAt > 900 && this.callbacks.onCitizenActivitySync) {
      this.lastCitizenSyncAt = now;
      this.callbacks.onCitizenActivitySync(
        this.citizenRuntimes.map((c) => ({
          id: c.id,
          activity: c.activity,
          targetBusinessId: c.targetBusinessId,
        }))
      );
    }
  }

  private createSignMesh(
    title: string,
    subtext: string,
    width: number,
    height: number,
    bgHex = '#1b2432',
    fgHex = '#f1f5f9',
    accentHex = '#64748b',
    style: SignStyle = 'metal'
  ): THREE.Group {
    const sg = new THREE.Group();
    const frameColor =
      style === 'wood'
        ? '#3b2416'
        : style === 'brass'
        ? '#78350f'
        : style === 'clinic'
        ? '#cbd5e1'
        : style === 'uv_neon'
        ? '#090d16'
        : '#1e293b';
    const frameMat = new THREE.MeshStandardMaterial({
      color: frameColor,
      metalness: style === 'brass' ? 0.65 : style === 'wood' ? 0.08 : 0.45,
      roughness: style === 'wood' ? 0.78 : 0.45,
    });
    const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.1), frameMat);
    const tex = this.textures.createSignBoardTexture(title, subtext, bgHex, fgHex, accentHex, style);
    const faceMat = new THREE.MeshBasicMaterial({ map: tex });
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(0.4, width - 0.1), Math.max(0.25, height - 0.08)),
      faceMat
    );
    face.position.z = 0.056;
    sg.add(back, face);
    return sg;
  }

  private addBuildingCharacterAndSign(
    bGroup: THREE.Group,
    b: CityBuilding,
    trimMat: THREE.Material,
    stoneMat: THREE.Material,
    ironMat: THREE.Material,
    acMat: THREE.Material
  ): { glassMat: THREE.MeshStandardMaterial; decayGroup: THREE.Group } {
    const facing = b.signFacing || (b.z > 0 ? 'north' : 'south');
    const faceRotY =
      facing === 'north'
        ? Math.PI
        : facing === 'south'
        ? 0
        : facing === 'east'
        ? Math.PI / 2
        : -Math.PI / 2;
    const faceSpan = facing === 'east' || facing === 'west' ? b.d : b.w;
    const sideSpan = facing === 'east' || facing === 'west' ? b.w : b.d;
    const faceHalfDepth = facing === 'east' || facing === 'west' ? b.w / 2 : b.d / 2;
    const sideHalfWidth = faceSpan / 2;

    const frontGroup = new THREE.Group();
    frontGroup.rotation.y = faceRotY;
    const decayGroup = new THREE.Group();

    const accentMat = new THREE.MeshStandardMaterial({
      color: b.accentColor || '#f59e0b',
      roughness: 0.5,
    });
    const darkDoorMat = new THREE.MeshStandardMaterial({
      color: '#2b1d14',
      roughness: 0.72,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d97706',
      metalness: 0.72,
      roughness: 0.3,
    });
    const boardPlankMat = new THREE.MeshStandardMaterial({
      map: this.textures.slumPlywood,
      color: '#8c6943',
      roughness: 0.94,
    });
    const rubbleTrashMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.92,
      flatShading: true,
    });
    const brokenCrateMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodBench,
      color: '#6b4c30',
      roughness: 0.92,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      map: this.textures.windowPaneBroken,
      emissiveMap: null,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
      metalness: 0.1,
      roughness: 0.45,
    });
    this.buildingWindowMats.push(glassMat);

    // Helper: Real 3D Recessed Window Bay + optional Lv.0 nailed plywood boards
    const addRecessedWindow = (
      parent: THREE.Object3D,
      wx: number,
      wy: number,
      wz: number,
      ww: number,
      wh: number,
      rotY = 0,
      boarded = false
    ) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.14, wh + 0.14, 0.08), trimMat);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), glassMat);
      pane.position.z = 0.044;
      const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.22, 0.08, 0.15), stoneMat);
      sill.position.set(0, -wh / 2 - 0.05, 0.05);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.2, 0.11, 0.12), stoneMat);
      lintel.position.set(0, wh / 2 + 0.07, 0.03);
      wg.add(frame, pane, sill, lintel);
      parent.add(wg);

      if (boarded) {
        const bg = new THREE.Group();
        bg.position.set(wx, wy, wz);
        bg.rotation.y = rotY;
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.12, 0.2, 0.05), boardPlankMat);
        p1.position.set(0, wh * 0.18, 0.068);
        p1.rotation.z = 0.14;
        const p2 = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.12, 0.2, 0.05), boardPlankMat);
        p2.position.set(0, -wh * 0.18, 0.068);
        p2.rotation.z = -0.11;
        bg.add(p1, p2);
        decayGroup.add(bg);
      }
    };

    // Primary readable 3D signboard on street-facing facade
    const isStackedSign = b.id === 'b_nw_6' || b.id === 'b_se_3';
    const isModernOffice = b.archStyle === 'modern_office';
    const signW = isModernOffice ? 4.2 : Math.min(Math.max(2.3, faceSpan * 0.74), 4.6);
    const signH = isStackedSign ? 0.56 : isModernOffice ? 0.78 : 0.92;
    const signMesh = this.createSignMesh(
      b.signText,
      b.signSubtext || '',
      signW,
      signH,
      b.signBg || '#1b2432',
      b.signFg || '#f1f5f9',
      b.accentColor || '#64748b',
      b.signStyle || 'metal'
    );
    const signY = isStackedSign
      ? 2.66
      : isModernOffice
      ? 6.76
      : Math.min(b.h - 0.78, b.archStyle === 'cinema_marquee' ? 3.9 : 3.34);
    const signX = isModernOffice ? -1.4 : 0;
    signMesh.position.set(signX, signY, faceHalfDepth + (isStackedSign ? 0.15 : 0.08));
    frontGroup.add(signMesh);

    // Upper-story Real 3D Recessed Window Grid (boarded when Lv.0)
    const winCols = faceSpan >= 10 ? 4 : faceSpan >= 6.8 ? 3 : 2;
    const colSpacing = (faceSpan - 1.5) / Math.max(1, winCols - 1);
    const maxWinY = isModernOffice ? 6.0 : b.h - 1.05;
    let winIdx = 0;
    for (let wy = 4.25; wy <= maxWinY; wy += 2.05) {
      for (let c = 0; c < winCols; c++) {
        const wx = -((winCols - 1) * colSpacing) / 2 + c * colSpacing;
        if (Math.abs(wy - signY) < 0.85 && Math.abs(wx - signX) < signW * 0.55) continue;
        // Skip 2F windows that collide with upper balcony doors on stacked properties
        if (wy < 5.6 && (b.id === 'b_cn_5' || b.id === 'b_nw_6') && Math.abs(wx) < 0.95) continue;
        if (wy < 5.6 && b.id === 'b_se_3' && Math.abs(wx - 1.2) < 0.95) continue;
        addRecessedWindow(frontGroup, wx, wy, faceHalfDepth + 0.02, 0.92, 1.18, 0, winIdx % 2 === 0);
        winIdx++;
      }
    }

    // Side-wall Upper Windows (so street corners look 3D from every angle; 3F East setback wall on modern_office)
    const sideCols = sideSpan >= 6.2 ? 2 : 1;
    for (let wy = 4.25; wy <= b.h - 1.05; wy += 2.05) {
      for (const sideDir of [-1, 1]) {
        if (isModernOffice && sideDir === 1 && wy >= 5.6) continue;
        for (let sc = 0; sc < sideCols; sc++) {
          const sz = sideCols === 1 ? 0 : (sc === 0 ? -sideSpan * 0.22 : sideSpan * 0.22);
          addRecessedWindow(
            frontGroup,
            sideDir * (sideHalfWidth + 0.02),
            wy,
            sz,
            0.88,
            1.14,
            sideDir > 0 ? Math.PI / 2 : -Math.PI / 2,
            sc === 0
          );
        }
      }
    }

    // Ground-floor or upper-deck recessed doorway aligned flush against wall plane & clear of plinth
    const addRecessedDoor = (dx: number, doorW = 1.05, doorH = 2.15, baseY = 0.08, addDecay = true) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.2, doorH + 0.14, 0.12), trimMat);
      frame.position.set(dx, baseY + doorH / 2, faceHalfDepth + 0.07);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.08), darkDoorMat);
      leaf.position.set(dx, baseY + doorH / 2 - 0.02, faceHalfDepth + 0.06);
      const transom = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.16, 0.52, 0.09), glassMat);
      transom.position.set(dx, baseY + doorH * 0.68, faceHalfDepth + 0.068);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.06), brassMat);
      handle.position.set(dx + doorW * 0.34, baseY + 0.98, faceHalfDepth + 0.115);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.24, 0.07, 0.18), stoneMat);
      sill.position.set(dx, baseY - 0.02, faceHalfDepth + 0.09);
      frontGroup.add(frame, leaf, transom, handle, sill);

      if (addDecay) {
        const doorPlank = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.3, 0.22, 0.06), boardPlankMat);
        doorPlank.position.set(dx, baseY + 1.2, faceHalfDepth + 0.12);
        doorPlank.rotation.z = -0.14;
        const hazardTape = new THREE.Mesh(
          new THREE.BoxGeometry(doorW + 0.34, 0.08, 0.04),
          new THREE.MeshBasicMaterial({ color: '#dc2626' })
        );
        hazardTape.position.set(dx, baseY + 1.64, faceHalfDepth + 0.13);
        hazardTape.rotation.z = 0.08;
        decayGroup.add(doorPlank, hazardTape);
      }
    };

    // Distinct grounded street-level architecture by archStyle
    switch (b.archStyle) {
      case 'duplex_porch': {
        const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.26, 1.1), stoneMat);
        porchDeck.position.set(0, 0.14, faceHalfDepth + 0.52);
        const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.14, 1.2), trimMat);
        porchRoof.position.set(0, 2.38, faceHalfDepth + 0.56);
        porchRoof.rotation.x = 0.14;
        for (const px of [-2.15, 2.15]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.12, 0.14), stoneMat);
          post.position.set(px, 1.24, faceHalfDepth + 0.98);
          frontGroup.add(post);
        }
        // Dual entrances: Unit B Basement (-1.35 -> -22.95) & Unit A Lobby (+1.35 -> -25.65)
        addRecessedDoor(-1.35, 1.0, 2.12);
        addRecessedDoor(1.35, 1.0, 2.12);
        addRecessedWindow(frontGroup, 0, 1.38, faceHalfDepth + 0.02, 0.92, 1.15, 0, true);
        frontGroup.add(porchDeck, porchRoof);
        break;
      }
      case 'storefront_awning': {
        const bulkhead = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.78, 4.4), 0.54, 0.12),
          stoneMat
        );
        bulkhead.position.set(0, 0.45, faceHalfDepth + 0.065);
        const displayWin = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.46, 2.6), 1.45, 0.08),
          glassMat
        );
        displayWin.position.set(0.55, 1.46, faceHalfDepth + 0.04);
        // Classic 90s warm window accent bar inside corner shopfront
        const neonWindowBar = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.34, 1.8), 0.07, 0.04),
          new THREE.MeshBasicMaterial({ color: b.accentColor || '#b45309' })
        );
        neonWindowBar.position.set(0.55, 1.92, faceHalfDepth + 0.09);
        addRecessedDoor(-Math.min(faceSpan * 0.28, 1.45), 1.02, 2.1);
        const awningMat = accentMat;
        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.74, 4.0), 0.14, 0.86),
          awningMat
        );
        awning.position.set(0, 2.42, faceHalfDepth + 0.42);
        awning.rotation.x = 0.22;
        for (const [py, rz] of [[1.18, 0.08], [1.68, -0.07]]) {
          const bPlank = new THREE.Mesh(
            new THREE.BoxGeometry(Math.min(faceSpan * 0.48, 2.7), 0.24, 0.06),
            boardPlankMat
          );
          bPlank.position.set(0.55, py, faceHalfDepth + 0.09);
          bPlank.rotation.z = rz;
          decayGroup.add(bPlank);
        }
        frontGroup.add(bulkhead, displayWin, neonWindowBar, awning);
        break;
      }
      case 'storefront_glass': {
        const bayWin = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.54, 3.0), 1.72, 0.12),
          glassMat
        );
        bayWin.position.set(0.6, 1.28, faceHalfDepth + 0.05);
        const neonSignStrip = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.42, 2.2), 0.08, 0.04),
          new THREE.MeshBasicMaterial({ color: b.accentColor || '#38bdf8' })
        );
        neonSignStrip.position.set(0.6, 1.86, faceHalfDepth + 0.12);
        addRecessedDoor(-Math.min(faceSpan * 0.3, 1.55), 1.04, 2.14);
        const header = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.82, 4.4), 0.22, 0.42),
          accentMat
        );
        header.position.set(0, 2.34, faceHalfDepth + 0.18);
        for (const [py, rz] of [[1.02, -0.06], [1.55, 0.09]]) {
          const bPlank = new THREE.Mesh(
            new THREE.BoxGeometry(Math.min(faceSpan * 0.54, 3.0), 0.24, 0.06),
            boardPlankMat
          );
          bPlank.position.set(0.6, py, faceHalfDepth + 0.12);
          bPlank.rotation.z = rz;
          decayGroup.add(bPlank);
        }
        frontGroup.add(bayWin, neonSignStrip, header);
        break;
      }
      case 'tenement_fire_escape': {
        addRecessedDoor(0, 1.05, 2.15);
        addRecessedWindow(frontGroup, -1.85, 1.4, faceHalfDepth + 0.02, 0.92, 1.18, 0, true);
        addRecessedWindow(frontGroup, 1.85, 1.4, faceHalfDepth + 0.02, 0.92, 1.18, 0, true);
        if (b.id === 'b_nw_6') {
          addRecessedDoor(0, 1.05, 2.12, 3.15, false);
        }
        // Decorative Juliette wrought-iron window balconies (all walkable stairs are grounded ELEVATED_DECK_SURFACES)
        const feCenterX = b.id === 'b_nw_6' ? 1.65 : faceSpan * 0.18;
        const feWidth = b.id === 'b_nw_6' ? 1.55 : 1.85;
        for (let fy = 5.65; fy <= b.h - 1.6; fy += 3.8) {
          const deck = new THREE.Mesh(new THREE.BoxGeometry(feWidth, 0.08, 0.42), ironMat);
          deck.position.set(feCenterX, fy, faceHalfDepth + 0.21);
          const frontRail = new THREE.Mesh(new THREE.BoxGeometry(feWidth, 0.42, 0.05), ironMat);
          frontRail.position.set(feCenterX, fy + 0.24, faceHalfDepth + 0.4);
          for (const side of [-1, 1]) {
            const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.4), ironMat);
            sideRail.position.set(feCenterX + side * (feWidth / 2 - 0.03), fy + 0.24, faceHalfDepth + 0.21);
            const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.34), ironMat);
            corbel.position.set(feCenterX + side * (feWidth * 0.35), fy - 0.15, faceHalfDepth + 0.17);
            frontGroup.add(sideRail, corbel);
          }
          frontGroup.add(deck, frontRail);
        }
        break;
      }
      case 'garage_bay': {
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.25, 2.4, 0.14), trimMat);
        doorFrame.position.set(0, 1.24, faceHalfDepth + 0.05);
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.1, 0.08), acMat);
        shutter.position.set(0, 1.15, faceHalfDepth + 0.09);
        for (let sl = 0.55; sl <= 1.95; sl += 0.35) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.04, 0.1), trimMat);
          rib.position.set(0, sl, faceHalfDepth + 0.1);
          frontGroup.add(rib);
        }
        // Walk-in glazed personnel door inset cleanly proud of shutter/ribs
        const walkFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.08, 0.09), trimMat);
        walkFrame.position.set(0, 1.12, faceHalfDepth + 0.125);
        const walkLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.94, 0.06), darkDoorMat);
        walkLeaf.position.set(0, 1.08, faceHalfDepth + 0.145);
        const walkGlass = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.07), glassMat);
        walkGlass.position.set(0, 1.54, faceHalfDepth + 0.15);
        const walkHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), brassMat);
        walkHandle.position.set(0.32, 1.02, faceHalfDepth + 0.185);
        for (const bx of [-1.62, 1.62]) {
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.82, 8), accentMat);
          bollard.position.set(bx, 0.44, faceHalfDepth + 0.42);
          frontGroup.add(bollard);
        }
        frontGroup.add(doorFrame, shutter, walkFrame, walkLeaf, walkGlass, walkHandle);
        break;
      }
      case 'club_marquee': {
        addRecessedDoor(-1.6, 1.2, 2.2);
        addRecessedDoor(1.8, 1.02, 2.15);
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 1.12), trimMat);
        canopy.position.set(-1.6, 2.52, faceHalfDepth + 0.54);
        const brassEdge = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.06, 1.16), brassMat);
        brassEdge.position.set(-1.6, 2.66, faceHalfDepth + 0.54);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.95, 0.56), accentMat);
        blade.position.set(faceSpan * 0.4, 3.6, faceHalfDepth + 0.3);
        frontGroup.add(canopy, brassEdge, blade);
        break;
      }
      case 'retro_diner': {
        const chromeBand = new THREE.Mesh(
          new THREE.BoxGeometry(b.w + 0.18, 0.22, b.d + 0.18),
          acMat
        );
        chromeBand.position.y = 2.48;
        bGroup.add(chromeBand);
        const counterWin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 0.08), glassMat);
        counterWin.position.set(0.55, 1.35, faceHalfDepth + 0.05);
        addRecessedDoor(-1.45, 1.0, 2.1);
        const dPlank = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.24, 0.06), boardPlankMat);
        dPlank.position.set(0.55, 1.35, faceHalfDepth + 0.1);
        dPlank.rotation.z = 0.1;
        decayGroup.add(dPlank);
        frontGroup.add(counterWin);
        break;
      }
      case 'industrial_sawtooth': {
        const hasWalkableRoof = WorldEngine.ROOFTOP_TERRACE_IDS.has(b.id);
        if (!hasWalkableRoof) {
          for (const sx of [-b.w * 0.22, b.w * 0.22]) {
            const ridge = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.32, 0.72, b.d * 0.78), trimMat);
            ridge.position.set(sx, b.h + 0.48, 0);
            ridge.rotation.z = 0.24;
            bGroup.add(ridge);
          }
        }
        if (b.id === 'b_nw_5') {
          addRecessedDoor(-1.35, 1.05, 2.15);
          addRecessedDoor(1.55, 1.1, 2.15);
        } else if (b.id === 'b_ne_1') {
          const loadingDoor = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.2, 0.1), acMat);
          loadingDoor.position.set(-1.7, 1.18, faceHalfDepth + 0.04);
          frontGroup.add(loadingDoor);
          addRecessedDoor(1.9, 1.05, 2.15);
        } else {
          const loadingDoor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 0.1), acMat);
          loadingDoor.position.set(0, 1.22, faceHalfDepth + 0.04);
          frontGroup.add(loadingDoor);
          if (b.id === 'b_se_3') {
            addRecessedDoor(1.2, 1.05, 2.12, 3.15, false);
          }
        }
        if (!hasWalkableRoof) {
          const smokeStack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.1, 8), ironMat);
          smokeStack.position.set(b.w * 0.3, b.h + 1.15, -b.d * 0.22);
          bGroup.add(smokeStack);
        }
        break;
      }
      case 'clocktower_gable': {
        addRecessedDoor(-1.1, 1.02, 2.12);
        addRecessedWindow(frontGroup, 0.9, 1.35, faceHalfDepth + 0.02, 1.15, 1.25, 0, true);
        const pediment = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 0.56), stoneMat);
        pediment.position.set(0, b.h + 0.82, faceHalfDepth - 0.14);
        const clockRing = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 16), trimMat);
        clockRing.rotation.x = Math.PI / 2;
        clockRing.position.set(0, b.h + 0.9, faceHalfDepth + 0.16);
        const clockFace = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.5, 0.14, 16),
          new THREE.MeshBasicMaterial({ color: '#fef3c7' })
        );
        clockFace.rotation.x = Math.PI / 2;
        clockFace.position.set(0, b.h + 0.9, faceHalfDepth + 0.18);
        frontGroup.add(pediment, clockRing, clockFace);
        break;
      }
      case 'cinema_marquee': {
        const marquee = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.68, 1.5), trimMat);
        marquee.position.set(0, 2.75, faceHalfDepth + 0.72);
        const brassRim = new THREE.Mesh(new THREE.BoxGeometry(6.72, 0.1, 1.56), brassMat);
        brassRim.position.set(0, 3.1, faceHalfDepth + 0.72);
        const boxOffice = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, 0.78), glassMat);
        boxOffice.position.set(-2.1, 0.98, faceHalfDepth + 0.38);
        addRecessedDoor(0, 1.45, 2.2);
        for (const px of [-3.6, 2.4]) {
          const poster = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.42, 0.08), accentMat);
          poster.position.set(px, 1.38, faceHalfDepth + 0.06);
          frontGroup.add(poster);
        }
        frontGroup.add(marquee, brassRim, boxOffice);
        break;
      }
      case 'apothecary_gable': {
        addRecessedDoor(-1.1, 1.0, 2.1);
        addRecessedWindow(frontGroup, 0.85, 1.36, faceHalfDepth + 0.02, 1.25, 1.25, 0, true);
        const awning = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.14, 0.78), accentMat);
        awning.position.set(0, 2.38, faceHalfDepth + 0.36);
        awning.rotation.x = 0.2;
        frontGroup.add(awning);
        break;
      }
      case 'civic_columns': {
        const steps = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.28, 1.0), stoneMat);
        steps.position.set(0, 0.14, faceHalfDepth + 0.45);
        const architrave = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.34, 0.88), stoneMat);
        architrave.position.set(0, 2.65, faceHalfDepth + 0.42);
        for (const cx of [-1.75, -0.65, 0.65, 1.75]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.3, 10), stoneMat);
          col.position.set(cx, 1.38, faceHalfDepth + 0.62);
          frontGroup.add(col);
        }
        addRecessedDoor(0, 1.2, 2.2);
        frontGroup.add(steps, architrave);
        break;
      }
      case 'brownstone_stoop': {
        const winOffX = Math.min(2.3, Math.max(1.55, faceSpan * 0.34));
        // Clean two-step brownstone stoop leading smoothly up to flush landing doorway (y = 0.36)
        const stepLower = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.18, 0.68), stoneMat);
        stepLower.position.set(0, 0.09, faceHalfDepth + 0.68);
        const stoopLanding = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.36, 0.56), stoneMat);
        stoopLanding.position.set(0, 0.18, faceHalfDepth + 0.26);
        const railL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.92), ironMat);
        railL.position.set(-1.02, 0.78, faceHalfDepth + 0.52);
        const railR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.92), ironMat);
        railR.position.set(1.02, 0.78, faceHalfDepth + 0.52);
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.74, 0.11), ironMat);
        postL.position.set(-1.02, 0.72, faceHalfDepth + 0.98);
        const postR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.74, 0.11), ironMat);
        postR.position.set(1.02, 0.72, faceHalfDepth + 0.98);
        const porchCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 0.74), trimMat);
        porchCanopy.position.set(0, 2.52, faceHalfDepth + 0.38);
        const warmBulb = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.22, 0.16),
          new THREE.MeshBasicMaterial({ color: '#fde68a' })
        );
        warmBulb.position.set(-0.78, 2.16, faceHalfDepth + 0.12);
        const isPlayerHome = b.id === 'b_home_1';
        addRecessedDoor(0, 1.04, 2.02, 0.36, !isPlayerHome);
        for (const wx of [-winOffX, winOffX]) {
          addRecessedWindow(frontGroup, wx, 1.54, faceHalfDepth + 0.02, 0.88, 1.18, 0, !isPlayerHome);
        }
        frontGroup.add(stepLower, stoopLanding, railL, railR, postL, postR, porchCanopy, warmBulb);
        break;
      }
      case 'bunker_concrete': {
        for (const bx of [-faceSpan * 0.36, faceSpan * 0.36]) {
          const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.55, b.h * 0.72, 0.55), stoneMat);
          buttress.position.set(bx, b.h * 0.36, faceHalfDepth + 0.22);
          frontGroup.add(buttress);
        }
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 0.92), trimMat);
        canopy.position.set(-1.7, 2.35, faceHalfDepth + 0.42);
        addRecessedDoor(-1.7, 1.05, 2.15);
        addRecessedDoor(1.7, 1.1, 2.15);
        frontGroup.add(canopy);
        break;
      }
      case 'modern_office': {
        const lobbyWin = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.78, 0.1), glassMat);
        lobbyWin.position.set(-1.6, 1.26, faceHalfDepth + 0.05);
        const steelCanopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 0.92), trimMat);
        steelCanopy.position.set(1.4, 2.42, faceHalfDepth + 0.42);
        addRecessedDoor(1.6, 1.2, 2.2);
        addRecessedDoor(0, 1.08, 2.14, 3.15, false);

        // Flush 3F East Setback Tower Penthouse Door facing +X onto the 3F terrace
        const pentDoorGroup = new THREE.Group();
        pentDoorGroup.position.set(1.92, 6.2 + 1.07, -1.65);
        pentDoorGroup.rotation.y = Math.PI / 2;
        const pFrame = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.24, 0.1), trimMat);
        pFrame.position.z = -0.01;
        const pLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.1, 0.07), darkDoorMat);
        pLeaf.position.z = 0.025;
        const pTransom = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.5, 0.08), glassMat);
        pTransom.position.set(0, 0.4, 0.03);
        const pHandle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.06), brassMat);
        pHandle.position.set(0.36, -0.05, 0.065);
        pentDoorGroup.add(pFrame, pLeaf, pTransom, pHandle);
        bGroup.add(pentDoorGroup);

        // 3F East setback wall windows (South of penthouse door) & 3F front windows above 3F fascia sign
        for (const wy of [7.9, 9.8]) {
          if (wy > b.h - 0.8) continue;
          for (const wx of [-3.4, -1.6, 0.2]) {
            addRecessedWindow(frontGroup, wx, wy, faceHalfDepth + 0.02, 1.1, 1.24, 0, true);
          }
          for (const sz of [0.55, 1.7]) {
            addRecessedWindow(bGroup, 1.92, wy, sz, 0.88, 1.14, Math.PI / 2, sz < 1.0);
          }
        }
        frontGroup.add(lobbyWin, steelCanopy);
        break;
      }
    }

    // Lv.0 Curbside Rubble, Broken Crate & Garbage Bags tucked neatly flush against facade base
    const trashEdgeX = faceSpan * 0.36;
    const bagA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), rubbleTrashMat);
    bagA.scale.set(1.15, 0.78, 0.95);
    bagA.position.set(trashEdgeX, 0.22, faceHalfDepth + 0.28);
    const bagB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), rubbleTrashMat);
    bagB.scale.set(1.0, 0.85, 1.1);
    bagB.position.set(trashEdgeX - 0.36, 0.18, faceHalfDepth + 0.32);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.42), brokenCrateMat);
    crate.position.set(-faceSpan * 0.35, 0.22, faceHalfDepth + 0.26);
    crate.rotation.set(0.14, 0.38, -0.18);
    const plankDebris = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.18), boardPlankMat);
    plankDebris.position.set(-faceSpan * 0.24, 0.11, faceHalfDepth + 0.34);
    plankDebris.rotation.y = 0.45;
    decayGroup.add(bagA, bagB, crate, plankDebris);

    // Wall-mounted gutter downspout & utility meter box
    const pipeX = faceSpan * 0.45;
    const downspout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, b.h, 6), ironMat);
    downspout.position.set(pipeX, b.h / 2, faceHalfDepth + 0.04);
    const meterBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.14), acMat);
    meterBox.position.set(-faceSpan * 0.42, 1.38, faceHalfDepth + 0.05);
    frontGroup.add(downspout, meterBox, decayGroup);

    bGroup.add(frontGroup);
    return { glassMat, decayGroup };
  }

  private buildSlumLotDecals(lotId: string, name: string, slumName: string, x: number, z: number, w: number, d: number, facing: number) {
    const g = new THREE.Group();
    g.position.set(x, 0.09, z);

    const dirtMat = new THREE.MeshStandardMaterial({
      map: this.textures.soilDry,
      color: '#3a342c',
      roughness: 0.96,
    });
    const rubbleMat = new THREE.MeshStandardMaterial({ color: '#52525b', roughness: 0.92, flatShading: true });
    const tinMat = new THREE.MeshStandardMaterial({
      map: this.textures.slumTin,
      normalMap: this.textures.tinNormal,
      roughness: 0.85,
      metalness: 0.25,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      map: this.textures.slumBrick,
      normalMap: this.textures.brickNormal,
      color: '#57534e',
      roughness: 0.9,
    });
    const plyMat = new THREE.MeshStandardMaterial({ map: this.textures.slumPlywood, roughness: 0.9 });
    const postMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.65, roughness: 0.45 });

    const pad = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.04, d - 0.3), dirtMat);
    pad.position.y = 0.02;
    g.add(pad);

    for (const px of [-w / 2 + 0.4, w / 2 - 0.4]) {
      for (const pz of [-d / 2 + 0.4, d / 2 - 0.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), postMat);
        post.position.set(px, 0.75, pz);
        g.add(post);
      }
    }

    if (lotId === 'greenwayPark') {
      // Run-down neighborhood park: patchy overgrown grass, cracked cross-paths, dry fountain, gnarled corner trees, and weathered benches
      const scrubGrassMat = new THREE.MeshStandardMaterial({ color: '#3b4f2d', roughness: 0.94 });
      const dryLawnPatchMat = new THREE.MeshStandardMaterial({ color: '#5b5634', roughness: 0.95 });
      const crackedWalkMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.9 });
      const dryStoneMat = new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.92, flatShading: true });
      const oldWoodMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, color: '#6b5644', roughness: 0.92 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#57412d', roughness: 0.95 });
      const sparseLeafMat = new THREE.MeshStandardMaterial({ color: '#4d6134', roughness: 0.88, flatShading: true });

      const scrubPad = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.05, d - 0.3), scrubGrassMat);
      scrubPad.position.y = 0.028;
      const walkX = new THREE.Mesh(new THREE.BoxGeometry(w - 0.35, 0.058, 1.35), crackedWalkMat);
      walkX.position.y = 0.036;
      const walkZ = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, d - 0.35), crackedWalkMat);
      walkZ.position.y = 0.038;
      g.add(scrubPad, walkX, walkZ);

      // Dry turf weed patches
      for (const [px, pz, pw, pd] of [
        [-2.8, -1.9, 2.2, 1.5],
        [2.7, 2.0, 2.4, 1.6],
        [2.6, -2.1, 1.8, 1.4],
      ]) {
        const patch = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.056, pd), dryLawnPatchMat);
        patch.position.set(px, 0.032, pz);
        g.add(patch);
      }

      // Dry cracked stone fountain at center (0, 0) matching fountain collider
      const dryBasin = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.58, 0.42, 14), dryStoneMat);
      dryBasin.position.y = 0.22;
      const dryBed = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.14, 14), dirtMat);
      dryBed.position.y = 0.38;
      const crackedSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.72, 8), dryStoneMat);
      crackedSpout.position.y = 0.58;
      crackedSpout.rotation.z = 0.09;
      g.add(dryBasin, dryBed, crackedSpout);

      // 4 gnarled sparse corner trees matching GREENWAY_FEATURE_COLLIDERS
      for (const [tx, tz] of [
        [-3.6, -2.8],
        [3.6, -2.8],
        [-3.6, 2.8],
        [3.6, 2.8],
      ]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.65, 6), trunkMat);
        trunk.position.set(tx, 0.84, tz);
        trunk.rotation.z = tx < 0 ? 0.06 : -0.05;
        const branchA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), sparseLeafMat);
        branchA.position.set(tx, 1.95, tz);
        const branchB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), dryLawnPatchMat);
        branchB.position.set(tx + 0.28, 2.35, tz - 0.15);
        g.add(trunk, branchA, branchB);
      }

      // 2 weathered crooked wooden park benches matching bench colliders
      for (const [bx, bz, tilt] of [
        [-2.4, 0.95, 0.07],
        [2.4, -0.95, -0.06],
      ]) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.1, 0.44), oldWoodMat);
        seat.position.set(bx, 0.4, bz);
        seat.rotation.z = tilt;
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.34, 0.07), oldWoodMat);
        back.position.set(bx, 0.64, bz + (bz > 0 ? 0.18 : -0.18));
        back.rotation.z = tilt;
        g.add(seat, back);
      }

      // Overturned park trash bin & small concrete curb chunk in West gazebo collider area
      const overturnedBin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.72, 8),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88 })
      );
      overturnedBin.position.set(-2.9, 0.24, 0.1);
      overturnedBin.rotation.z = Math.PI / 2 - 0.12;
      const parkDebris = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rubbleMat);
      parkDebris.scale.set(1.2, 0.55, 0.9);
      parkDebris.position.set(-2.45, 0.22, -0.25);
      g.add(overturnedBin, parkDebris);
    } else if (lotId === 'newApartments') {
      const shanty1 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.3, 3.2), tinMat);
      shanty1.position.set(-2.0, 1.15, -1.2);
      const roof1 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 3.6), plyMat);
      roof1.position.set(-2.0, 2.34, -1.2);
      roof1.rotation.z = -0.06;

      const shanty2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.1, 3.0), plyMat);
      shanty2.position.set(2.0, 1.05, -0.3);
      const roof2 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 3.3), tinMat);
      roof2.position.set(2.0, 2.14, -0.3);
      roof2.rotation.z = 0.08;

      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.85, 8),
        new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.85 })
      );
      barrel.position.set(1.6, 0.43, -2.2);
      g.add(shanty1, roof1, shanty2, roof2, barrel);
    } else {
      const shellW = w * 0.72;
      const shellD = d * 0.66;
      const shellH = lotId === 'communityHospital' ? 3.8 : 3.2;
      const shell = new THREE.Mesh(
        new THREE.BoxGeometry(shellW, shellH, shellD),
        lotId === 'fireStation' ? tinMat : brickMat
      );
      shell.position.y = shellH / 2;
      const sagRoof = new THREE.Mesh(new THREE.BoxGeometry(shellW + 0.3, 0.22, shellD + 0.3), tinMat);
      sagRoof.position.y = shellH + 0.1;
      sagRoof.rotation.z = 0.03;

      for (const bx of [-shellW * 0.25, 0, shellW * 0.25]) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.08), plyMat);
        board.position.set(bx, 1.25, shellD / 2 + 0.04);
        board.rotation.z = bx === 0 ? 0 : 0.06;
        g.add(board);
      }

      const barrier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.68, 0.42), rubbleMat);
      barrier.position.set(-shellW * 0.2, 0.34, shellD / 2 + 0.9);
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.82, 8),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.8 })
      );
      drum.position.set(shellW * 0.32, 0.41, shellD / 2 + 0.85);

      g.add(shell, sagRoof, barrier, drum);
    }

    // Readable lot designation sign on condemned site (anchored on grounded steel posts)
    const lotSignW = Math.min(w * 0.62, 4.4);
    const lotStyle: SignStyle =
      lotId === 'communityHospital'
        ? 'clinic'
        : lotId === 'greenwayPark' || lotId === 'publicLibrary' || lotId === 'publicSchool'
        ? 'wood'
        : 'metal';
    const lotBg =
      lotStyle === 'clinic' ? '#f8fafc' : lotStyle === 'wood' ? '#26180f' : '#1b2432';
    const lotFg =
      lotStyle === 'clinic' ? '#0f172a' : lotStyle === 'wood' ? '#fef3c7' : '#e2e8f0';
    const lotAcc =
      lotStyle === 'clinic' ? '#059669' : lotStyle === 'wood' ? '#b45309' : '#64748b';
    const lotSign = this.createSignMesh(
      slumName.toUpperCase(),
      `CIVIC LOT: ${name.toUpperCase()}`,
      lotSignW,
      0.86,
      lotBg,
      lotFg,
      lotAcc,
      lotStyle
    );
    const signGroup = new THREE.Group();
    if (Math.abs(Math.abs(facing) - Math.PI / 2) < 0.2) {
      signGroup.position.set(-w * 0.38, 0, 0);
      signGroup.rotation.y = -Math.PI / 2;
      lotSign.position.set(0, 2.3, 0);
    } else if (z > 0) {
      signGroup.position.set(0, 0, -d * 0.34);
      signGroup.rotation.y = Math.PI;
      lotSign.position.set(0, 2.45, 0);
    } else {
      signGroup.position.set(0, 0, d * 0.34);
      signGroup.rotation.y = 0;
      lotSign.position.set(0, 2.45, 0);
    }
    const postH = lotSign.position.y - 0.1;
    for (const px of [-lotSignW * 0.34, lotSignW * 0.34]) {
      const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, postH, 6), postMat);
      sPost.position.set(px, postH / 2, -0.04);
      signGroup.add(sPost);
    }
    signGroup.add(lotSign);
    g.add(signGroup);

    this.cityCivicGroup.add(g);
  }

  private buildCivicLandmark(
    lotId: string,
    name: string,
    x: number,
    z: number,
    w: number,
    d: number,
    level: number
  ) {
    const g = new THREE.Group();
    g.position.set(x, 0.09, z);

    const limestoneMat = new THREE.MeshStandardMaterial({ map: this.textures.civicLimestone, roughness: 0.6 });
    const cleanBrickMat = new THREE.MeshStandardMaterial({
      map: this.textures.buildingBrick,
      normalMap: this.textures.brickNormal,
      color: '#991b1b',
      roughness: 0.72,
    });
    const slateMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      metalness: 0.45,
      roughness: 0.18,
    });
    const trimWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
    const lawnMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.88 });
    const benchMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.75 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 });
    const crownMat = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.75, flatShading: true });
    const doorWoodMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55, metalness: 0.25 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.7, roughness: 0.32 });

    const addCivicDoor = (dx: number, dz: number, rotY: number, doorW = 1.15, doorH = 2.15) => {
      const dg = new THREE.Group();
      dg.position.set(dx, 0.05, dz);
      dg.rotation.y = rotY;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.18, doorH + 0.12, 0.12), slateMat);
      frame.position.set(0, doorH / 2, 0.02);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.08), doorWoodMat);
      leaf.position.set(0, doorH / 2 - 0.02, 0.045);
      const transom = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.18, 0.54, 0.09), glassMat);
      transom.position.set(0, doorH * 0.68, 0.052);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.06), brassMat);
      handle.position.set(doorW * 0.34, 0.98, 0.095);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.24, 0.07, 0.2), limestoneMat);
      sill.position.set(0, 0.02, 0.08);
      dg.add(frame, leaf, transom, handle, sill);
      g.add(dg);
    };

    let signPos: [number, number, number] = [0, 3.2, z > 0 ? -d * 0.35 : d * 0.35];
    let signRotY = z > 0 ? Math.PI : 0;
    let signAccent = '#2dd4bf';
    let mountSignOnPosts = false;

    if (lotId === 'greenwayPark') {
      signAccent = '#22c55e';
      signPos = [-2.6, 2.25, -d / 2 + 0.35];
      signRotY = Math.PI;
      mountSignOnPosts = true;
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.06, d - 0.2), lawnMat);
      lawn.position.y = 0.03;
      const walkX = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.07, 1.5), trimWhiteMat);
      walkX.position.y = 0.04;
      const walkZ = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.072, d - 0.2), trimWhiteMat);
      walkZ.position.y = 0.042;
      g.add(lawn, walkX, walkZ);

      const basin = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.65, 0.45, 16),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.6 })
      );
      basin.position.y = 0.25;
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(1.25, 1.25, 0.32, 16),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.15, metalness: 0.35 })
      );
      water.position.y = 0.34;
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 1.1, 8), trimWhiteMat);
      spout.position.y = 0.75;
      g.add(basin, water, spout);

      for (const [tx, tz] of [
        [-3.6, -2.8],
        [3.6, -2.8],
        [-3.6, 2.8],
        [3.6, 2.8],
      ]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.6, 6), trunkMat);
        trunk.position.set(tx, 0.8, tz);
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), crownMat);
        c1.position.set(tx, 2.1, tz);
        const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), crownMat);
        c2.position.set(tx + 0.22, 2.75, tz - 0.12);
        g.add(trunk, c1, c2);
      }

      for (const [bx, bz] of [
        [-2.4, 0.95],
        [2.4, -0.95],
      ]) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.46), benchMat);
        seat.position.set(bx, 0.42, bz);
        g.add(seat);
      }

      if (level >= 2) {
        // Bandstand Gazebo on West Lawn
        const gDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.7, 0.32, 8), limestoneMat);
        gDeck.position.set(-2.9, 0.2, 0);
        const gRoof = new THREE.Mesh(
          new THREE.ConeGeometry(1.9, 1.1, 8),
          new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.6 })
        );
        gRoof.position.set(-2.9, 2.65, 0);
        g.add(gDeck, gRoof);
        for (let p = 0; p < 4; p++) {
          const ang = (p * Math.PI) / 2 + Math.PI / 4;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.95, 6), trimWhiteMat);
          post.position.set(-2.9 + Math.cos(ang) * 1.25, 1.25, Math.sin(ang) * 1.25);
          g.add(post);
        }
      }
      if (level >= 3) {
        // Open Arboretum Trellis Pavilion on East Lawn (replaces closed glass dome)
        const cedarMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, color: '#9a5b32', roughness: 0.78 });
        const trellisIronMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.55, roughness: 0.45 });
        const vineMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.72, flatShading: true });
        const lanternMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });

        // Low limestone border curb + corner planter beds
        const curbBase = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 2.9), limestoneMat);
        curbBase.position.set(2.9, 0.08, 0);
        curbBase.receiveShadow = true;
        g.add(curbBase);

        for (const px of [1.75, 4.05]) {
          for (const pz of [-1.15, 1.15]) {
            const planterBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.42), limestoneMat);
            planterBox.position.set(px, 0.24, pz);
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 0.14), cedarMat);
            post.position.set(px, 1.38, pz);
            post.castShadow = true;
            const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), lanternMat);
            lantern.position.set(px, 2.15, pz + (pz < 0 ? 0.14 : -0.14));
            g.add(planterBox, post, lantern);
          }
        }

        // Open perimeter header beams
        for (const bz of [-1.15, 1.15]) {
          const beamX = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.16, 0.14), trellisIronMat);
          beamX.position.set(2.9, 2.55, bz);
          g.add(beamX);
        }
        for (const bx of [1.75, 4.05]) {
          const beamZ = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.65), trellisIronMat);
          beamZ.position.set(bx, 2.55, 0);
          g.add(beamZ);
        }

        // Slatted open-sky pergola rafters + trailing arboretum vines
        for (let rx = 1.85; rx <= 3.96; rx += 0.42) {
          const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 2.9), cedarMat);
          rafter.position.set(rx, 2.68, 0);
          rafter.castShadow = true;
          g.add(rafter);
        }
        for (const [vx, vy, vz, s] of [
          [2.05, 2.74, -0.75, 0.42],
          [3.65, 2.74, 0.72, 0.44],
          [2.85, 2.74, 0.15, 0.48],
          [1.82, 1.85, -1.08, 0.34],
          [3.98, 1.92, 1.08, 0.34],
        ] as Array<[number, number, number, number]>) {
          const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), vineMat);
          foliage.position.set(vx, vy, vz);
          g.add(foliage);
        }
      }
    } else if (lotId === 'publicLibrary') {
      signAccent = '#38bdf8';
      signPos = level >= 2 ? [-3.24, 3.88, 0] : [-2.24, 3.65, 0];
      signRotY = -Math.PI / 2;

      const pad = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.06, d - 0.2), lawnMat);
      pad.position.y = 0.03;
      const mainHall = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.6, 5.2), limestoneMat);
      mainHall.position.set(0.9, 2.3, 0);
      mainHall.castShadow = true;
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.32, 5.5), cleanBrickMat);
      cornice.position.set(0.9, 4.72, 0);
      const steps = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.28, 3.2), limestoneMat);
      steps.position.set(-2.5, 0.16, 0);
      for (const gz of [-1.48, 1.48]) {
        const readingGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 1.12), glassMat);
        readingGlass.position.set(-2.22, 1.65, gz);
        g.add(readingGlass);
      }
      addCivicDoor(-2.22, 0, -Math.PI / 2, 1.12, 2.15);
      g.add(pad, mainHall, cornice, steps);

      if (level >= 2) {
        const pediment = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 4.2), limestoneMat);
        pediment.position.set(-2.6, 3.85, 0);
        g.add(pediment);
        for (const cz of [-1.6, -0.55, 0.55, 1.6]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.4, 8), trimWhiteMat);
          col.position.set(-2.75, 1.9, cz);
          g.add(col);
        }
        for (const bz of [-2.5, 2.5]) {
          const bench = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 1.2), benchMat);
          bench.position.set(-3.6, 0.25, bz);
          g.add(bench);
        }
      }
      if (level >= 3) {
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.72, 1.05, 8), limestoneMat);
        drum.position.set(0.9, 5.3, 0);
        const skylight = new THREE.Mesh(
          new THREE.CylinderGeometry(1.36, 1.56, 0.62, 8),
          glassMat
        );
        skylight.position.set(0.9, 6.12, 0);
        const copperCap = new THREE.Mesh(
          new THREE.ConeGeometry(1.52, 0.78, 8),
          new THREE.MeshStandardMaterial({ color: '#0f766e', metalness: 0.55, roughness: 0.35 })
        );
        copperCap.position.set(0.9, 6.82, 0);
        const lantern = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.55, 0.42),
          new THREE.MeshBasicMaterial({ color: '#fde68a' })
        );
        lantern.position.set(0.9, 7.36, 0);
        g.add(drum, skylight, copperCap, lantern);
      }
    } else if (lotId === 'publicSchool') {
      signAccent = '#f59e0b';
      signPos = [-2.0, 3.65, 1.14];
      signRotY = 0;

      const pad = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.05, d - 0.2), lawnMat);
      pad.position.y = 0.025;
      const hall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 5.2, 4.4), cleanBrickMat);
      hall.position.set(-2.0, 2.6, -1.2);
      hall.castShadow = true;
      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.3, 4.7), trimWhiteMat);
      roofTrim.position.set(-2.0, 5.3, -1.2);
      const portico = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 0.9), limestoneMat);
      portico.position.set(-2.0, 1.3, 1.35);
      addCivicDoor(-2.0, 1.8, 0, 1.15, 2.15);
      const cupola = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.35, 1.3), trimWhiteMat);
      cupola.position.set(-2.0, 6.05, -1.2);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.4, 8), trimWhiteMat);
      pole.position.set(-4.6, 2.2, 2.6);
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.55, 0.04),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      flag.position.set(-4.15, 4.05, 2.6);

      const court = new THREE.Mesh(
        new THREE.PlaneGeometry(4.0, 5.2),
        new THREE.MeshStandardMaterial({ map: this.textures.courtSurface, roughness: 0.78 })
      );
      court.rotation.x = -Math.PI / 2;
      court.position.set(3.4, 0.06, 0.4);
      const hoopPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.7, 6), slateMat);
      hoopPost.position.set(3.4, 1.35, -2.0);
      const backboard = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 0.06), trimWhiteMat);
      backboard.position.set(3.4, 2.5, -1.78);
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.03, 6, 12),
        new THREE.MeshStandardMaterial({ color: '#f97316' })
      );
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(3.4, 2.28, -1.52);

      g.add(pad, hall, roofTrim, portico, cupola, pole, flag, court, hoopPost, backboard, hoop);

      if (level >= 2) {
        const stemWing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.0, 3.6), limestoneMat);
        stemWing.position.set(2.4, 2.0, -1.5);
        const bleachers = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 3.6), slateMat);
        bleachers.position.set(5.6, 0.45, 0.4);
        g.add(stemWing, bleachers);
      }
      if (level >= 3) {
        const clockTower = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.6), cleanBrickMat);
        clockTower.position.set(-2.0, 7.6, -1.2);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.5, 4), slateMat);
        spire.rotation.y = Math.PI / 4;
        spire.position.set(-2.0, 9.4, -1.2);
        g.add(clockTower, spire);
      }
    } else if (lotId === 'policeStation') {
      signAccent = '#38bdf8';
      signPos = [0, 3.45, 1.3];
      signRotY = 0;

      const apron = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.05, d - 0.2), slateMat);
      apron.position.y = 0.025;
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(8.2, 5.4, 4.8), limestoneMat);
      bldg.position.set(0, 2.7, -1.2);
      bldg.castShadow = true;
      const blueBand = new THREE.Mesh(
        new THREE.BoxGeometry(8.36, 0.42, 4.96),
        new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.45 })
      );
      blueBand.position.set(0, 5.3, -1.2);
      for (const gx of [-1.42, 1.42]) {
        const lobbyGlass = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.0, 0.14), glassMat);
        lobbyGlass.position.set(gx, 1.15, 1.2);
        g.add(lobbyGlass);
      }
      addCivicDoor(0, 1.2, 0, 1.18, 2.15);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 2.8, 8), slateMat);
      mast.position.set(-2.5, 6.8, -1.4);

      const precinctLampMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
      for (const gx of [-1.7, 1.7]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), slateMat);
        post.position.set(gx, 0.7, 1.75);
        const lanternBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.26), precinctLampMat);
        lanternBox.position.set(gx, 1.54, 1.75);
        const lanternCap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.34), slateMat);
        lanternCap.position.set(gx, 1.74, 1.75);
        g.add(post, lanternBox, lanternCap);
      }

      const cruiser = new THREE.Group();
      cruiser.position.set(2.8, 0.05, 2.4);
      cruiser.rotation.y = -0.35;
      const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 2.9), trimWhiteMat);
      cBody.position.y = 0.42;
      const cCab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 1.45), slateMat);
      cCab.position.y = 0.9;
      const barR = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 0.22),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      barR.position.set(-0.24, 1.18, 0);
      const barB = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 0.22),
        new THREE.MeshBasicMaterial({ color: '#3b82f6' })
      );
      barB.position.set(0.24, 1.18, 0);
      cruiser.add(cBody, cCab, barR, barB);
      g.add(apron, bldg, blueBand, mast, cruiser);

      if (level >= 2) {
        const radarDish = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.45, 10, 1, true), trimWhiteMat);
        radarDish.position.set(2.0, level >= 3 ? 7.82 : 5.78, -1.2);
        radarDish.rotation.x = 0.5;
        const cruiser2 = cruiser.clone();
        cruiser2.position.set(-3.1, 0.05, 2.45);
        cruiser2.rotation.y = 0.25;
        g.add(radarDish, cruiser2);
      }
      if (level >= 3) {
        const commandUpper = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 3.6), slateMat);
        commandUpper.position.set(0, 6.5, -1.2);
        const shieldSign = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, 0.22, 0.2),
          new THREE.MeshBasicMaterial({ color: '#38bdf8' })
        );
        shieldSign.position.set(0, 7.6, 0.62);
        g.add(commandUpper, shieldSign);
      }
    } else if (lotId === 'fireStation') {
      signAccent = '#ef4444';
      signPos = [0.8, 3.45, -2.96];
      signRotY = Math.PI;

      const apron = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.05, d - 0.2), slateMat);
      apron.position.y = 0.025;
      const hall = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.4, 4.2), cleanBrickMat);
      hall.position.set(0.8, 2.2, -0.8);
      hall.castShadow = true;
      const hoseTower = new THREE.Mesh(new THREE.BoxGeometry(1.9, 7.6, 2.2), cleanBrickMat);
      hoseTower.position.set(-2.9, 3.8, -0.8);
      hoseTower.castShadow = true;
      const redTrim = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 0.3, 4.4),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 })
      );
      redTrim.position.set(0.8, 4.5, -0.8);
      const bayDoor = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.5, 0.12),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 })
      );
      bayDoor.position.set(-0.35, 1.25, -2.92);
      addCivicDoor(2.25, -2.9, Math.PI, 1.08, 2.15);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      beacon.position.set(-2.9, 7.75, -0.8);

      const truck = new THREE.Group();
      truck.position.set(-2.05, 0.05, -3.65);
      const tBody = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 1.2, 1.35),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 })
      );
      tBody.position.y = 0.78;
      const ladder = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.52), trimWhiteMat);
      ladder.position.set(-0.08, 1.45, 0);
      truck.add(tBody, ladder);
      g.add(apron, hall, hoseTower, redTrim, bayDoor, beacon, truck);

      if (level >= 2) {
        const watchBayWin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 0.12), glassMat);
        watchBayWin.position.set(-0.35, 3.3, -2.92);
        const doorHood = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.16, 0.72),
          new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 })
        );
        doorHood.position.set(2.25, 2.38, -3.26);
        hoseTower.scale.y = 1.2;
        hoseTower.position.y = 4.55;
        beacon.position.y = 9.25;
        g.add(watchBayWin, doorHood);
      }
      if (level >= 3) {
        const rescueWing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.1, 3.6), limestoneMat);
        rescueWing.position.set(0.8, 5.65, -0.8);
        g.add(rescueWing);
      }
    } else if (lotId === 'communityHospital') {
      signAccent = '#0ea5e9';
      signPos = [0, 4.15, -3.76];
      signRotY = Math.PI;

      const apron = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.05, d - 0.2), slateMat);
      apron.position.y = 0.025;
      const mainWing = new THREE.Mesh(new THREE.BoxGeometry(6.8, 7.2, 5.2), limestoneMat);
      mainWing.position.set(0, 3.6, -1.1);
      mainWing.castShadow = true;
      const erCanopy = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.22, 1.8),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.45 })
      );
      erCanopy.position.set(-0.6, 2.35, -4.1);
      addCivicDoor(-0.6, -3.7, Math.PI, 1.28, 2.18);
      const redCrossMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.1, 0.12), redCrossMat);
      crossV.position.set(0, 5.8, -3.74);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 0.12), redCrossMat);
      crossH.position.set(0, 5.8, -3.74);

      const padBase = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.12, 16), slateMat);
      padBase.position.set(0, 7.26, -1.1);
      const hMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
      const hL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 1.2), hMat);
      hL.position.set(-0.35, 7.33, -1.1);
      const hR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 1.2), hMat);
      hR.position.set(0.35, 7.33, -1.1);
      const hC = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.22), hMat);
      hC.position.set(0, 7.33, -1.1);

      const amb = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 1.35), trimWhiteMat);
      amb.position.set(2.3, 0.65, -4.1);
      const ambStripe = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.22, 1.38), redCrossMat);
      ambStripe.position.set(2.3, 0.72, -4.1);

      g.add(apron, mainWing, erCanopy, crossV, crossH, padBase, hL, hR, hC, amb, ambStripe);

      if (level >= 2) {
        // Cantilevered upper glass solarium wing (keeps pedestrian path clear at ground level)
        const glassWing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.6, 4.0), glassMat);
        glassWing.position.set(-3.7, 5.1, -1.0);
        const solariumPier = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.3, 0.45), limestoneMat);
        solariumPier.position.set(-3.2, 1.65, -1.0);
        g.add(glassWing, solariumPier);
      }
      if (level >= 3) {
        const towerPent = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 3.8), limestoneMat);
        towerPent.position.set(0, 8.4, -1.1);
        padBase.position.y = 9.66;
        hL.position.y = 9.73;
        hR.position.y = 9.73;
        hC.position.y = 9.73;
        g.add(towerPent);
      }
    } else if (lotId === 'newApartments') {
      signAccent = '#10b981';
      signPos = [0, 3.05, -2.96];
      signRotY = Math.PI;

      const lawn = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.05, d - 0.2), lawnMat);
      lawn.position.y = 0.025;
      const towerA = new THREE.Mesh(new THREE.BoxGeometry(4.2, 7.4, 4.6), cleanBrickMat);
      towerA.position.set(-2.3, 3.7, -0.6);
      towerA.castShadow = true;
      const towerB = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 4.6), limestoneMat);
      towerB.position.set(2.3, 3.1, -0.6);
      towerB.castShadow = true;
      const lobbyPodium = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 4.6), limestoneMat);
      lobbyPodium.position.set(0, 1.8, -0.6);
      lobbyPodium.castShadow = true;
      addCivicDoor(0, -2.9, Math.PI, 1.2, 2.15);

      const balMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.45 });
      for (const fl of [2.2, 4.0, 5.8]) {
        const balA = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.65), balMat);
        balA.position.set(-2.3, fl, -3.15);
        g.add(balA);
        if (fl < 5.5) {
          const balB = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.65), balMat);
          balB.position.set(2.3, fl, -3.15);
          g.add(balB);
        }
      }
      const lobbyAwning = new THREE.Mesh(
        new THREE.BoxGeometry(3.0, 0.18, 1.2),
        new THREE.MeshStandardMaterial({ color: '#059669' })
      );
      lobbyAwning.position.set(0, 2.38, -3.45);
      g.add(lawn, towerA, towerB, lobbyPodium, lobbyAwning);

      if (level >= 2) {
        const skyBridge = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.6, 2.4), glassMat);
        skyBridge.position.set(0, 4.8, -0.6);
        g.add(skyBridge);
      }
      if (level >= 3) {
        const pent = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 3.4), glassMat);
        pent.position.set(-2.3, 8.5, -0.6);
        const roofGarden = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 3.8), lawnMat);
        roofGarden.position.set(2.3, 6.3, -0.6);
        g.add(pent, roofGarden);
      }
    }

    const landmarkSignW = Math.min(w * 0.56, 4.2);
    const landmarkSign = this.createSignMesh(
      name,
      `CIVIC LANDMARK · LV.${level}`,
      landmarkSignW,
      0.88,
      '#0f172a',
      '#f8fafc',
      signAccent
    );
    landmarkSign.position.set(signPos[0], signPos[1], signPos[2]);
    landmarkSign.rotation.y = signRotY;
    g.add(landmarkSign);

    if (mountSignOnPosts) {
      const postH = signPos[1] - 0.1;
      for (const px of [-landmarkSignW * 0.34, landmarkSignW * 0.34]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, postH, 6), slateMat);
        p.position.set(signPos[0] + px, postH / 2, signPos[2] + 0.04);
        g.add(p);
      }
    }

    this.cityCivicGroup.add(g);
  }

  private rebuildBuildingSkylineExtension(bv: BuildingVisualRef, level: number) {
    this.clearGroup(bv.skylineExtGroup);
    if (level <= 0) return;

    const b = bv.building;
    const isModernOffice = b.archStyle === 'modern_office';
    const topW = isModernOffice ? Math.max(3.2, b.w - 2.8) : b.w;
    const offsetX = isModernOffice ? -(b.w - topW) / 2 : 0;
    const isTallTower = b.h >= 14;
    const baseTopY = b.h + (b.archStyle === 'industrial_sawtooth' ? 0.5 : 0.35);

    const facadeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(bv.upgradedColor).lerp(new THREE.Color('#f8fafc'), level >= 3 ? 0.25 : 0.1),
      roughness: level >= 3 ? 0.38 : 0.58,
      metalness: level >= 3 ? 0.22 : 0.08,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#252629',
      metalness: 0.45,
      roughness: 0.58,
    });
    const glassGlowMat = new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: new THREE.Color(level >= 3 ? '#fef08a' : '#38bdf8'),
      emissiveIntensity: level >= 3 ? 0.55 : 0.28,
      roughness: 0.18,
      metalness: 0.55,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: b.accentColor || '#64748b',
      roughness: 0.65,
      metalness: 0.2,
    });

    // Lv.1+: architectural parapet coping trim
    const parapetAccent = new THREE.Mesh(
      new THREE.BoxGeometry(topW + 0.26, 0.08, b.d + 0.26),
      beaconMat
    );
    parapetAccent.position.set(offsetX, b.h + 0.02, 0);
    bv.skylineExtGroup.add(parapetAccent);

    // Preserve walkable open rooftops & stairways on all 5 rooftop-venue / mining buildings
    if (WorldEngine.ROOFTOP_TERRACE_IDS.has(b.id)) {
      return;
    }

    // Lv.2+: Stepped setback upper stories (+2.5m..+4.2m physically taller)
    const tier2H = isTallTower ? 4.2 : 2.5;
    if (level >= 2) {
      const t2W = Math.max(2.8, topW * 0.78);
      const t2D = Math.max(2.6, b.d * 0.76);
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(t2W, tier2H, t2D), facadeMat);
      tier2.position.set(offsetX, baseTopY + tier2H / 2, 0);
      tier2.castShadow = true;
      tier2.receiveShadow = true;

      const glassBand = new THREE.Mesh(
        new THREE.BoxGeometry(t2W + 0.06, Math.min(1.15, tier2H * 0.42), t2D + 0.06),
        glassGlowMat
      );
      glassBand.position.set(offsetX, baseTopY + tier2H * 0.56, 0);

      const t2Cap = new THREE.Mesh(new THREE.BoxGeometry(t2W + 0.22, 0.2, t2D + 0.22), trimMat);
      t2Cap.position.set(offsetX, baseTopY + tier2H + 0.08, 0);
      bv.skylineExtGroup.add(tier2, glassBand, t2Cap);
    }

    // Lv.3: Illuminated penthouse glass crown & rooftop spire/garden
    if (level >= 3) {
      const t2W = Math.max(2.8, topW * 0.78);
      const t2D = Math.max(2.6, b.d * 0.76);
      const tier3H = isTallTower ? 4.4 : 2.6;
      const tier3Y = baseTopY + tier2H + 0.16;
      const t3W = Math.max(2.2, t2W * 0.72);
      const t3D = Math.max(2.2, t2D * 0.72);

      const crown = new THREE.Mesh(new THREE.BoxGeometry(t3W, tier3H, t3D), glassGlowMat);
      crown.position.set(offsetX, tier3Y + tier3H / 2, 0);
      crown.castShadow = true;

      const crownCap = new THREE.Mesh(new THREE.BoxGeometry(t3W + 0.28, 0.22, t3D + 0.28), trimMat);
      crownCap.position.set(offsetX, tier3Y + tier3H + 0.1, 0);

      const glowTrim = new THREE.Mesh(new THREE.BoxGeometry(t3W + 0.3, 0.1, t3D + 0.3), beaconMat);
      glowTrim.position.set(offsetX, tier3Y + tier3H + 0.22, 0);
      bv.skylineExtGroup.add(crown, crownCap, glowTrim);

      if (isTallTower) {
        const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 1.4, 8), trimMat);
        spireBase.position.set(offsetX, tier3Y + tier3H + 0.9, 0);
        const spireTip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 2.2, 8), beaconMat);
        spireTip.position.set(offsetX, tier3Y + tier3H + 2.5, 0);
        bv.skylineExtGroup.add(spireBase, spireTip);
      }
    }
  }

  private buildArmsDealerBooth(hitMat: THREE.Material) {
    const spot = ARMS_DEALER_SPOT;
    const boothGroup = new THREE.Group();
    boothGroup.position.set(spot.x, 0.09, spot.z);
    boothGroup.rotation.y = spot.facing;

    // Unmarked weathered olive/charcoal corrugated 20ft shipping container tucked in back alley
    const containerMat = new THREE.MeshStandardMaterial({
      map: this.textures.slumTin,
      normalMap: this.textures.tinNormal,
      color: '#2b342d',
      roughness: 0.82,
      metalness: 0.48,
    });
    const containerDoorMat = new THREE.MeshStandardMaterial({
      map: this.textures.slumTin,
      normalMap: this.textures.tinNormal,
      color: '#242c26',
      roughness: 0.85,
      metalness: 0.5,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.68, roughness: 0.46 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.92 });
    const oakMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, color: '#784e2a', roughness: 0.78 });
    const pegMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, color: '#52341c', roughness: 0.86 });
    const glassCaseMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.34,
      metalness: 0.28,
      roughness: 0.14,
    });
    const velvetMat = new THREE.MeshStandardMaterial({ color: '#450a0a', roughness: 0.92 });
    const crateMat = new THREE.MeshStandardMaterial({ color: '#4a5532', roughness: 0.86, flatShading: true });
    const palletMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, color: '#6b4c2f', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.75, roughness: 0.3 });
    const dimWorkLampMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    const privacyFenceMat = new THREE.MeshStandardMaterial({
      map: this.textures.chainLinkFence,
      color: '#64748b',
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.75,
    });
    const tarpMat = new THREE.MeshStandardMaterial({
      color: '#1f2937',
      roughness: 0.9,
      side: THREE.DoubleSide,
    });

    const pad = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.08, 2.7), concreteMat);
    pad.position.set(0, 0.04, -0.05);
    pad.receiveShadow = true;

    // Corner container frame rails & bottom sill
    for (const px of [-1.96, 1.96]) {
      for (const pz of [-1.22, 1.18]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.58, 0.14), steelMat);
        corner.position.set(px, 1.3, pz);
        corner.castShadow = true;
        boothGroup.add(corner);
      }
    }

    // Back wall, West side wall, East side wall, corrugated steel roof (no bright roof signage!)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.92, 2.48, 0.12), containerMat);
    backWall.position.set(0, 1.28, -1.22);
    backWall.castShadow = true;

    const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.48, 2.44), containerMat);
    westWall.position.set(-1.96, 1.28, -0.02);
    westWall.castShadow = true;

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.48, 2.44), containerMat);
    eastWall.position.set(1.96, 1.28, -0.02);
    eastWall.castShadow = true;

    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.08, 0.12, 2.58), containerMat);
    roof.position.set(0, 2.56, -0.02);
    roof.castShadow = true;

    // Swung-open corrugated cargo doors on the South opening
    const leftDoorPivot = new THREE.Group();
    leftDoorPivot.position.set(-1.96, 1.28, 1.18);
    leftDoorPivot.rotation.y = 1.92;
    const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.38, 0.08), containerDoorMat);
    leftDoor.position.set(0.56, 0, 0);
    leftDoor.castShadow = true;
    const leftLockBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.24, 6), steelMat);
    leftLockBar.position.set(0.88, 0, 0.06);
    leftDoorPivot.add(leftDoor, leftLockBar);

    const rightDoorPivot = new THREE.Group();
    rightDoorPivot.position.set(1.96, 1.28, 1.18);
    rightDoorPivot.rotation.y = -1.92;
    const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.38, 0.08), containerDoorMat);
    rightDoor.position.set(-0.56, 0, 0);
    rightDoor.castShadow = true;
    const rightLockBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.24, 6), steelMat);
    rightLockBar.position.set(-0.88, 0, 0.06);
    rightDoorPivot.add(rightDoor, rightLockBar);
    boothGroup.add(leftDoorPivot, rightDoorPivot);

    // Subtle interior stencil plaque only (hidden from exterior alley)
    const stencilPlate = this.createSignMesh(
      'UNIT 04-C',
      'SURPLUS & HARDWARE',
      1.35,
      0.34,
      '#18181b',
      '#d4d4d8',
      '#a16207',
      'metal'
    );
    stencilPlate.position.set(-1.12, 2.22, -1.14);

    // Slatted oak pegboard gun rack panel mounted flush inside back wall
    const pegboard = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.48, 0.06), pegMat);
    pegboard.position.set(0, 1.56, -1.11);
    boothGroup.add(pegboard);
    for (const railY of [1.1, 1.5, 1.9]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.05, 0.04), steelMat);
      slat.position.set(0, railY, -1.07);
      boothGroup.add(slat);
    }

    // Fixed horizontal wall-mounted firearms (barrels along +X, optics upright +Y, grips down -Y)
    const wallRackSpecs: Array<{
      cls: 'shotgun' | 'rifle' | 'dmr' | 'lmg';
      col: string;
      x: number;
      y: number;
      scale: number;
    }> = [
      { cls: 'shotgun', col: '#d97706', x: -0.7, y: 1.94, scale: 1.16 },
      { cls: 'rifle', col: '#94a3b8', x: 0.64, y: 1.94, scale: 1.1 },
      { cls: 'dmr', col: '#0ea5e9', x: -0.7, y: 1.54, scale: 1.12 },
      { cls: 'lmg', col: '#65a30d', x: 0.64, y: 1.54, scale: 1.1 },
    ];
    for (const sp of wallRackSpecs) {
      for (const hx of [sp.x - 0.24, sp.x + 0.18]) {
        const hook = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.1), brassMat);
        hook.position.set(hx, sp.y - 0.05, -1.03);
        boothGroup.add(hook);
      }
      const wMesh = buildWeaponMeshGroup(
        sp.cls,
        sp.col,
        (g) => g,
        (m) => m
      );
      wMesh.position.set(sp.x - 0.2, sp.y, -0.99);
      // buildWeaponMeshGroup builds barrel along -Y and optics along +Z:
      // Rz(+PI/2) maps -Y -> +X; Rx(-PI/2) maps +Z (optics) -> +Y (UP) and -Z (grip) -> -Y (DOWN)
      wMesh.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      wMesh.scale.setScalar(sp.scale);
      boothGroup.add(wMesh);
    }

    // Muted low-glare industrial worklamp inside the container ceiling only
    const backLamp = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.05, 0.09), dimWorkLampMat);
    backLamp.position.set(0, 2.38, -0.72);
    const counterLamp = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.09), dimWorkLampMat);
    counterLamp.position.set(0, 2.38, 0.56);

    // Front glass-top pistol showcase counter tucked inside the container doors
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.68, 0.58), oakMat);
    counterBase.position.set(0, 0.38, 0.62);
    counterBase.castShadow = true;
    const velvetTray = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.06, 0.46), velvetMat);
    velvetTray.position.set(0, 0.74, 0.62);
    const glassTop = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 0.54), glassCaseMat);
    glassTop.position.set(0, 0.87, 0.62);
    const trimRail = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.05, 0.58), steelMat);
    trimRail.position.set(0, 1.0, 0.62);
    boothGroup.add(counterBase, velvetTray, glassTop, trimRail);

    // Pistols lying flat on the velvet counter tray with profile visible from above
    const counterPistols: Array<{ cls: 'pistol' | 'pdw'; col: string; x: number }> = [
      { cls: 'pistol', col: '#94a3b8', x: -0.72 },
      { cls: 'pdw', col: '#f59e0b', x: 0.72 },
    ];
    for (const cp of counterPistols) {
      const pMesh = buildWeaponMeshGroup(
        cp.cls,
        cp.col,
        (g) => g,
        (m) => m
      );
      pMesh.position.set(cp.x + 0.14, 0.79, 0.62);
      // Rz(+PI/2) puts flat profile facing +Y (UP); Ry(PI) points barrel left (-X) and grip toward viewer (+Z)
      pMesh.rotation.set(0, Math.PI, Math.PI / 2);
      pMesh.scale.setScalar(1.1);
      boothGroup.add(pMesh);
    }

    // Gunsmith workbench & ammo crates inside container sides
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 1.05), oakMat);
    bench.position.set(-1.46, 0.42, -0.38);
    const vise = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.22), steelMat);
    vise.position.set(-1.32, 0.88, -0.22);
    const oilCan = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8), brassMat);
    oilCan.position.set(-1.54, 0.88, -0.58);

    const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.44, 0.5), crateMat);
    crateA.position.set(1.44, 0.28, -0.34);
    const ammoTinA = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.2), crateMat);
    ammoTinA.position.set(1.42, 0.6, -0.34);
    const ammoBand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.21), brassMat);
    ammoBand.position.set(1.42, 0.62, -0.34);

    // Alley privacy chain-link fence + tarp & cargo crates screening the container from street view
    // Matches ARMS_BOOTH_COLLIDERS screen at x: -35.8..-32.2, z: -16.25..-15.35 (local x: -3.0..+0.6, z: +3.55..+4.45)
    for (const fx of [-2.85, -1.15, 0.52]) {
      const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.98, 8), steelMat);
      fPost.position.set(fx, 0.99, 4.0);
      fPost.castShadow = true;
      boothGroup.add(fPost);
    }
    const fenceMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.88), privacyFenceMat);
    fenceMesh.position.set(-1.16, 0.98, 4.0);
    const tarpPanel = new THREE.Mesh(new THREE.PlaneGeometry(3.32, 1.56), tarpMat);
    tarpPanel.position.set(-1.16, 0.92, 4.015);
    const screenCrateA = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 0.72), palletMat);
    screenCrateA.position.set(-2.22, 0.41, 3.92);
    screenCrateA.castShadow = true;
    const screenCrateB = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.64, 0.64), crateMat);
    screenCrateB.position.set(-1.18, 0.32, 3.88);
    screenCrateB.castShadow = true;
    const screenCrateTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.56), crateMat);
    screenCrateTop.position.set(-2.18, 1.08, 3.92);
    screenCrateTop.castShadow = true;
    boothGroup.add(fenceMesh, tarpPanel, screenCrateA, screenCrateB, screenCrateTop);

    // Vance "Iron" Krell behind counter
    const dealerRig = buildCharacterRig(
      {
        gender: 'male',
        skinTone: '#c68642',
        hairOrHat: 'beanie',
        hairColor: '#292524',
        eyeStyle: 'focused',
        facialHair: 'full_beard',
        glasses: 'shades',
        outfitColor: '#3f3f46',
      },
      {
        withBackpack: false,
        withLocatorRing: false,
        pantsColor: '#18181b',
        isArmsDealer: true,
        weaponColor: '#d97706',
        weaponClass: 'shotgun',
      }
    );
    dealerRig.group.position.set(0, 0.06, -0.24);
    if (dealerRig.gunGroup) {
      dealerRig.rightArm.rotation.x = -0.35;
      dealerRig.rightArm.rotation.z = -0.12;
    }
    this.npcRigs.push(dealerRig);
    this.npcIdleMeshes.push({ obj: dealerRig.group, phase: 0.9 });

    boothGroup.add(
      pad,
      backWall,
      westWall,
      eastWall,
      roof,
      stencilPlate,
      backLamp,
      counterLamp,
      bench,
      vise,
      oilCan,
      crateA,
      ammoTinA,
      ammoBand,
      dealerRig.group
    );
    this.cityGroup.add(boothGroup);

    // Muted amber ring tucked discreetly inside the container alley approach
    const interactGroup = new THREE.Group();
    interactGroup.position.set(spot.interactX, 0, spot.interactZ);
    interactGroup.userData.interact = {
      type: 'arms_dealer',
      id: spot.id,
      x: spot.interactX,
      z: spot.interactZ,
      reach: 2.9,
    } as InteractMeta;

    const ring = this.createProximityHalo('#c2410c', 1.35, 'city', spot.interactX, spot.interactZ, {
      y: 0.09,
      radius: 3.4,
      maxOpacity: 0.38,
      pulsePhase: 0.3,
    });
    ring.position.y = 0.12;
    this.armsDealerRing = ring;

    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.2, 8), hitMat);
    hit.position.set(0, 1.1, -1.7);
    interactGroup.add(ring, hit);
    this.cityGroup.add(interactGroup);
    this.cityInteractables.push(interactGroup);
  }

  private buildSpecialCityNpcs(hitMat: THREE.Material) {
    // 1. Doctor Hash — Outside Mercy Neighborhood Clinic (Medical Contracts & Heat Relief)
    const docSpot = DOCTOR_HASH_SPOT;
    const docGroup = new THREE.Group();
    docGroup.position.set(docSpot.x, docSpot.y, docSpot.z);
    docGroup.rotation.y = docSpot.facing;
    docGroup.userData.interact = {
      type: 'doctor_hash',
      id: docSpot.id,
      x: docSpot.x,
      z: docSpot.z,
      y: docSpot.y,
      reach: 2.9,
    } as InteractMeta;

    const docRig = buildCharacterRig(
      {
        gender: 'male',
        skinTone: '#7c4e32',
        hairOrHat: 'short_hair',
        hairColor: '#1e293b',
        eyeStyle: 'focused',
        facialHair: 'full_beard',
        glasses: 'round',
        outfitColor: '#f8fafc',
      },
      {
        withBackpack: false,
        withLocatorRing: false,
        pantsColor: '#065f46',
        badgeColor: '#10b981',
      }
    );
    this.npcRigs.push(docRig);
    this.npcIdleMeshes.push({ obj: docRig.group, phase: 0.4 });

    const docRing = this.createProximityHalo(
      '#10b981',
      1.45,
      'city',
      docSpot.x + Math.sin(docSpot.facing) * 0.65,
      docSpot.z + Math.cos(docSpot.facing) * 0.65,
      { y: docSpot.y, radius: 3.5, maxOpacity: 0.42, pulsePhase: 0.8 }
    );
    docRing.position.set(0, 0.04, 0.65);
    this.doctorHashRing = docRing;

    const crateMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.55 });
    const crossMat = new THREE.MeshBasicMaterial({ color: '#10b981' });
    const medCrate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 0.44), crateMat);
    medCrate.position.set(-0.68, 0.23, 0.08);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.04), crossMat);
    crossH.position.set(-0.68, 0.24, 0.31);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.04), crossMat);
    crossV.position.set(-0.68, 0.24, 0.31);

    // Grounded steel clinic sign stand placed completely clear of Doctor Hash & med crate
    const standMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.4 });
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.34), standMat);
    standBase.position.set(-1.34, 0.03, 0.14);
    for (const px of [-1.52, -1.16]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.05, 8), standMat);
      post.position.set(px, 0.525, 0.14);
      docGroup.add(post);
    }

    const docSign = this.createSignMesh(
      'DOCTOR HASH',
      'MERCY CLINIC · MED CONTRACTS',
      1.36,
      0.52,
      '#f8fafc',
      '#0f172a',
      '#059669',
      'clinic'
    );
    docSign.position.set(-1.34, 1.08, 0.14);

    const docHit = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.0, 8), hitMat);
    docHit.position.set(0, 1.0, 0.2);
    docGroup.add(docRig.group, docRing, medCrate, crossH, crossV, standBase, docSign, docHit);
    this.cityGroup.add(docGroup);
    this.cityInteractables.push(docGroup);

    // 2. Tasha — Oak & 4th LTC Co-Op Mining Hub (Multi-Tier Passive Hash Operations)
    const tSpot = TASHA_MINING_SPOT;
    const tGroup = new THREE.Group();
    tGroup.position.set(tSpot.x, tSpot.y, tSpot.z);
    tGroup.rotation.y = tSpot.facing;
    tGroup.userData.interact = {
      type: 'tasha_mining',
      id: tSpot.id,
      x: tSpot.x,
      z: tSpot.z,
      y: tSpot.y,
      reach: 2.9,
    } as InteractMeta;

    const tashaRig = buildCharacterRig(
      {
        gender: 'female',
        skinTone: '#9e623d',
        hairOrHat: 'ponytail',
        hairColor: '#0f172a',
        eyeStyle: 'focused',
        facialHair: 'none',
        glasses: 'shades',
        outfitColor: '#0284c7',
      },
      {
        withBackpack: false,
        withLocatorRing: false,
        pantsColor: '#0f172a',
        badgeColor: '#38bdf8',
      }
    );
    this.npcRigs.push(tashaRig);
    this.npcIdleMeshes.push({ obj: tashaRig.group, phase: 2.3 });

    const tRing = this.createProximityHalo(
      '#38bdf8',
      1.45,
      'city',
      tSpot.x + Math.sin(tSpot.facing) * 0.68,
      tSpot.z + Math.cos(tSpot.facing) * 0.68,
      { y: tSpot.y, radius: 3.5, maxOpacity: 0.42, pulsePhase: 1.6 }
    );
    tRing.position.set(0, 0.04, 0.68);
    this.tashaMiningRing = tRing;

    const kioskChassisMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.68,
      roughness: 0.35,
    });
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.18, 0.44), kioskChassisMat);
    kiosk.position.set(0.76, 0.59, 0.08);
    const oled = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.32),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    oled.position.set(0.76, 0.86, 0.31);
    const asicFan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.06, 10),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.8 })
    );
    asicFan.rotation.x = Math.PI / 2;
    asicFan.position.set(0.76, 0.42, 0.3);

    const tashaSign = this.createSignMesh(
      'TASHA · LTC CO-OP',
      'FOUNDRY HASH RIGS',
      1.68,
      0.56,
      '#1b2432',
      '#f1f5f9',
      '#d97706',
      'metal'
    );
    tashaSign.position.set(0.76, 1.56, 0.08);

    const tHit = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.0, 8), hitMat);
    tHit.position.set(0, 1.0, 0.2);
    tGroup.add(tashaRig.group, tRing, kiosk, oled, asicFan, tashaSign, tHit);
    this.cityGroup.add(tGroup);
    this.cityInteractables.push(tGroup);
  }

  private buildRooftopStructure(spec: RooftopStructureSpec, level: number) {
    const cx = (spec.minX + spec.maxX) / 2;
    const cz = (spec.minZ + spec.maxZ) / 2;
    const w = spec.maxX - spec.minX;
    const d = spec.maxZ - spec.minZ;
    const h = spec.height;

    const g = new THREE.Group();
    g.position.set(cx, spec.deckY, cz);

    const wallMat = new THREE.MeshStandardMaterial({
      map: spec.style === 'nodehouse' ? this.textures.slumTin : this.textures.buildingBrick,
      color: spec.wallTone || '#3a2d28',
      roughness: 0.84,
      metalness: spec.style === 'nodehouse' ? 0.22 : 0.06,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: spec.roofTone || '#1f1b19',
      roughness: 0.78,
      metalness: 0.2,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#2d333b',
      metalness: 0.64,
      roughness: 0.48,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      map: this.textures.windowPaneDay,
      emissiveMap: this.textures.windowPaneGlow,
      emissive: new THREE.Color('#fde68a'),
      emissiveIntensity: level > 0 ? 0.58 : 0.34,
      roughness: 0.22,
      metalness: 0.25,
    });
    const primaryTrim = new THREE.MeshStandardMaterial({
      color: spec.accentColor || '#b45309',
      roughness: 0.65,
      metalness: 0.18,
    });
    const secondaryTrim = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.68,
      metalness: 0.32,
    });
    const awningMat = new THREE.MeshStandardMaterial({
      map: this.textures.uvCheckeredAwning,
      color: '#d6c7b2',
      roughness: 0.72,
    });

    // Gritty brick/tin rooftop cabin body with weathered steel plinth & cornice
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.14, d + 0.14), steelMat);
    plinth.position.y = 0.07;
    const plinthRail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.05, d + 0.18), secondaryTrim);
    plinthRail.position.y = 0.13;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.14, d), wallMat);
    body.position.y = 0.14 + (h - 0.14) / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.2, d + 0.24), trimMat);
    roofCap.position.y = h + 0.07;
    const corniceBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.08, d + 0.28), primaryTrim);
    corniceBand.position.y = h + 0.19;
    g.add(plinth, plinthRail, body, roofCap, corniceBand);

    // Weathered steel corner pilasters
    for (const cxOff of [-w / 2 - 0.02, w / 2 + 0.02]) {
      for (const czOff of [-d / 2 - 0.02, d / 2 + 0.02]) {
        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.06), steelMat);
        pilaster.position.set(cxOff, h / 2, czOff);
        g.add(pilaster);
      }
    }

    if (spec.style === 'conservatory' || spec.style === 'apothecary') {
      const glassRoof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.26, d * 0.78), glassMat);
      glassRoof.position.y = h + 0.28;
      const winBandFront = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.08, d * 0.56), glassMat);
      winBandFront.position.set(spec.doorFacing > 0 ? -w / 2 - 0.01 : w / 2 + 0.01, 1.38, 0);
      const winSideN = new THREE.Mesh(new THREE.BoxGeometry(w * 0.58, 1.08, 0.06), glassMat);
      winSideN.position.set(0, 1.38, -d / 2 - 0.01);
      g.add(glassRoof, winBandFront, winSideN);
    } else if (spec.style === 'studio') {
      const monitorTop = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, 0.42, d * 0.64), steelMat);
      monitorTop.position.y = h + 0.34;
      const stripeW = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.08, d * 0.68), secondaryTrim);
      stripeW.position.y = h + 0.54;
      const winSideS = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.9, 0.06), glassMat);
      winSideS.position.set(0, 1.48, d / 2 + 0.01);
      g.add(monitorTop, stripeW, winSideS);
    } else if (spec.style === 'skyexchange') {
      const pentClerestory = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.36, d * 0.7), glassMat);
      pentClerestory.position.y = h + 0.32;
      const crownCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.1, d * 0.76), trimMat);
      crownCap.position.y = h + 0.54;
      const southWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.58, 1.1, 0.06), glassMat);
      southWin.position.set(0, 1.38, d / 2 + 0.01);
      g.add(pentClerestory, crownCap, southWin);
    } else {
      const intakeBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.38, 1.1), steelMat);
      intakeBox.position.set(0.65, h + 0.34, 0.55);
      const ventGrate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.95), secondaryTrim);
      ventGrate.position.set(0.65, h + 0.54, 0.55);
      const sideSlot = new THREE.Mesh(new THREE.BoxGeometry(w * 0.58, 0.52, 0.06), glassMat);
      sideSlot.position.set(0, 1.55, d / 2 + 0.01);
      g.add(intakeBox, ventGrate, sideSlot);
    }

    // Grounded rooftop doorway assembly + weathered canopy & shop plaque
    const doorGroup = new THREE.Group();
    doorGroup.position.set(spec.doorX - cx, 0, spec.doorZ - cz);
    doorGroup.rotation.y = spec.doorFacing;
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.16, 0.1), steelMat);
    doorFrame.position.set(0, 1.08, 0.02);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.98, 0.06), glassMat);
    doorGlass.position.set(0, 1.04, 0.05);
    const doorCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 0.54), awningMat);
    doorCanopy.position.set(0, 2.24, 0.26);
    const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.58), secondaryTrim);
    canopyTrim.position.set(0, 2.31, 0.26);
    const roofSign = this.createSignMesh(
      spec.title,
      level > 0 ? `${spec.subtitle} · LV.${level}` : `${spec.subtitle} · OPEN`,
      2.35,
      0.56,
      spec.signStyle === 'clinic' ? '#f8fafc' : '#231c16',
      spec.signStyle === 'clinic' ? '#0f172a' : '#fef3c7',
      spec.accentColor,
      spec.signStyle || 'metal'
    );
    roofSign.position.set(0, h + 0.54, 0.14);
    doorGroup.add(doorFrame, doorGlass, doorCanopy, canopyTrim, roofSign);
    g.add(doorGroup);

    this.cityCivicGroup.add(g);
  }

  private buildRooftopBusinessProps(
    businessId: CityBusinessId,
    _rx: number,
    ry: number,
    _rz: number,
    level: number,
    accentColor: string
  ) {
    // Group positioned at world origin XZ so prop positions match getRooftopColliders() verbatim
    const g = new THREE.Group();
    g.position.set(0, ry, 0);

    const timberMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodBench,
      color: '#8c6b4a',
      roughness: 0.86,
      metalness: 0.06,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#2b3036', metalness: 0.65, roughness: 0.45 });
    const leafMat = new THREE.MeshStandardMaterial({ map: this.textures.leafPixel, roughness: 0.72 });
    const brassTrimMat = new THREE.MeshStandardMaterial({ color: '#b45309', metalness: 0.55, roughness: 0.38 });
    const slateTrimMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.35, roughness: 0.65 });
    const awningFabricMat = new THREE.MeshStandardMaterial({
      map: this.textures.uvCheckeredAwning,
      color: '#d6c7b2',
      roughness: 0.72,
    });

    if (businessId === 'biz_roof_hydro') {
      const zBeds = level >= 2 ? [8.7, 11.4] : [8.7];
      for (const bz of zBeds) {
        const planter = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 1.1), timberMat);
        planter.position.set(-29.45, 0.28, bz);
        const trimRail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 1.14), steelMat);
        trimRail.position.set(-29.45, 0.55, bz);
        const soil = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.1, 0.94),
          new THREE.MeshStandardMaterial({ color: '#2e221b', roughness: 0.95 })
        );
        soil.position.set(-29.45, 0.56, bz);
        const foliage = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.8), leafMat);
        foliage.position.set(-29.45, 0.78, bz);
        g.add(planter, trimRail, soil, foliage);
      }
      if (level >= 3) {
        const pergola = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.1, 3.45), timberMat);
        pergola.position.set(-29.45, 2.24, 10.05);
        const warmBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.05, 3.2),
          new THREE.MeshBasicMaterial({ color: '#fde68a' })
        );
        warmBar.position.set(-29.45, 2.17, 10.05);
        g.add(pergola, warmBar);
      }
    } else if (businessId === 'biz_roof_lounge') {
      const booth = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.94, 0.74), timberMat);
      booth.position.set(-3.1, 0.47, 8.55);
      const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 0.06), brassTrimMat);
      topTrim.position.set(-3.1, 0.96, 8.93);
      const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.06, 0.06), slateTrimMat);
      kickPlate.position.set(-3.1, 0.14, 8.93);
      for (const tx of [-3.4, -2.8]) {
        const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), steelMat);
        deck.position.set(tx, 0.96, 8.55);
        g.add(deck);
      }
      const rug = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.03, 2.24), awningFabricMat);
      rug.position.set(-3.1, 0.015, 10.7);
      g.add(booth, topTrim, kickPlate, rug);
      const tables = level >= 2 ? [[-2.9, 11.4], [-2.9, 9.9]] : [[-2.9, 11.4]];
      for (const [tx, tz] of tables) {
        const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 12), timberMat);
        tbl.position.set(tx, 0.72, tz);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.03, 12), brassTrimMat);
        rim.position.set(tx, 0.72, tz);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.7, 8), steelMat);
        leg.position.set(tx, 0.35, tz);
        g.add(tbl, rim, leg);
      }
    } else if (businessId === 'biz_roof_apothecary') {
      const glassMat = new THREE.MeshStandardMaterial({
        map: this.textures.windowPaneDay,
        emissiveMap: this.textures.windowPaneGlow,
        emissive: new THREE.Color('#fde68a'),
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: 0.65,
        roughness: 0.22,
      });
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.94, 0.66), timberMat);
      counter.position.set(34.55, 0.47, 8.45);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 0.68), slateTrimMat);
      trim.position.set(34.55, 0.95, 8.45);
      g.add(counter, trim);
      const rackZs = level >= 2 ? [10.1, 11.6] : [10.1];
      for (const rzOff of rackZs) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.55, 1.02), steelMat);
        frame.position.set(35.85, 0.78, rzOff);
        const herbs = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.86), leafMat);
        herbs.position.set(35.85, 1.05, rzOff);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 1.06), brassTrimMat);
        bar.position.set(35.85, 1.56, rzOff);
        g.add(frame, herbs, bar);
      }
      if (level >= 3) {
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 3.6), glassMat);
        canopy.position.set(34.9, 2.35, 10.25);
        g.add(canopy);
      }
    } else if (businessId === 'biz_roof_skyexchange') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.94, 0.64), timberMat);
      bar.position.set(3.85, 0.47, -20.04);
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.36, 0.1), slateTrimMat);
      board.position.set(3.85, 1.42, -19.72);
      // Weathered copper & ceramic coffee kettle sculpture above the espresso counter
      const kettleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.72, 12), brassTrimMat);
      kettleBody.position.set(3.85, 2.02, -20.04);
      const kettleBand = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.28, 12), steelMat);
      kettleBand.position.set(3.85, 2.02, -20.04);
      const kettleLid = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.35, 0.12, 12), slateTrimMat);
      kettleLid.position.set(3.85, 2.42, -20.04);
      g.add(bar, board, kettleBody, kettleBand, kettleLid);

      const cafeSets = level >= 2 ? [[3.15, -22.85], [3.15, -20.85]] : [[3.15, -22.85]];
      for (const [tx, tz] of cafeSets) {
        const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 10), timberMat);
        tbl.position.set(tx, 0.74, tz);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 2.1, 8), steelMat);
        pole.position.set(tx, 1.05, tz);
        const umbrella = new THREE.Mesh(
          new THREE.ConeGeometry(0.95, 0.4, 8),
          awningFabricMat
        );
        umbrella.position.set(tx, 2.15, tz);
        g.add(tbl, pole, umbrella);
      }
      void accentColor;
    }

    this.cityCivicGroup.add(g);
  }

  private buildTashaRoofMiningArray(tier: number) {
    if (tier <= 0) return;
    const g = new THREE.Group();
    g.position.set(0, TASHA_ROOF_RIG_SPOT.y, 0);

    const chassisMat = new THREE.MeshStandardMaterial({ color: '#24292e', metalness: 0.72, roughness: 0.38 });
    const fanMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.75, roughness: 0.32 });
    const solarMat = new THREE.MeshStandardMaterial({ color: '#1b2838', metalness: 0.55, roughness: 0.28 });
    const ledMat = new THREE.MeshBasicMaterial({ color: '#10b981' });
    const amberLedMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });

    const southRacks: Array<[number, number]> = [
      [-44.0, -8.25],
      [-42.85, -8.25],
      [-41.7, -8.25],
      [-40.55, -8.25],
    ];
    const activeSouth = Math.min(4, tier * 2);
    for (let i = 0; i < activeSouth; i++) {
      const [rx, rz] = southRacks[i];
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.38, 0.58), chassisMat);
      rack.position.set(rx, 0.69, rz);
      rack.castShadow = true;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.04), i % 2 === 0 ? ledMat : amberLedMat);
      strip.position.set(rx, 1.18, rz - 0.3);
      const fan1 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 10), fanMat);
      fan1.rotation.x = Math.PI / 2;
      fan1.position.set(rx - 0.17, 0.68, rz - 0.3);
      const fan2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 10), fanMat);
      fan2.rotation.x = Math.PI / 2;
      fan2.position.set(rx + 0.17, 0.68, rz - 0.3);
      g.add(rack, strip, fan1, fan2);
    }

    if (tier >= 2) {
      // Mount solar panels cleanly atop Oak Hash Node House roof (y = 2.55)
      const panelCount = Math.min(3, tier);
      for (let p = 0; p < panelCount; p++) {
        const px = -43.7 + p * 0.92;
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.08), chassisMat);
        stand.position.set(px, 2.72, -11.05);
        const solar = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.06, 1.25), solarMat);
        solar.position.set(px, 2.92, -11.05);
        solar.rotation.x = 0.28;
        g.add(stand, solar);
      }
    }

    if (tier >= 3) {
      for (const [rx, rz] of [[-38.85, -8.3], [-38.85, -9.45]]) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.38, 0.68), chassisMat);
        rack.position.set(rx, 0.69, rz);
        rack.castShadow = true;
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.56), amberLedMat);
        strip.position.set(rx - 0.39, 1.18, rz);
        g.add(rack, strip);
      }
      const cooler = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.92, 0.48), fanMat);
      cooler.position.set(-43.9, 0.46, -12.9);
      g.add(cooler);
    }

    if (tier >= 4) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.4, 8), chassisMat);
      mast.position.set(-38.82, 1.2, -11.02);
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), ledMat);
      beacon.position.set(-38.82, 2.55, -11.02);
      g.add(mast, beacon);
    }

    const tierInfo = TASHA_MINING_TIERS.find((t) => t.tier === tier);
    const rigSub = tierInfo
      ? `${
          tierInfo.hashRateMHs >= 1000
            ? `${(tierInfo.hashRateMHs / 1000).toFixed(2)} GH/s`
            : `${tierInfo.hashRateMHs} MH/s`
        } · +${tierInfo.dailyPayoutLTC.toFixed(2)} LTC/DAY`
      : 'MINING ACTIVE';
    const rigSign = this.createSignMesh(
      `OAK CO-OP RIG · TIER ${tier}`,
      rigSub,
      2.1,
      0.52,
      '#1b2432',
      '#e2e8f0',
      '#d97706',
      'metal'
    );
    rigSign.position.set(-42.3, 1.72, -8.25);
    rigSign.rotation.y = Math.PI;
    g.add(rigSign);

    this.cityCivicGroup.add(g);
  }

  private getCivicLevel(state: GameState, id: CityUpgradeId): number {
    return state.civicLevels?.[id] ?? (state.cityUpgrades?.[id] ? 1 : 0);
  }

  private syncCityCivic(state: GameState) {
    const sig = `${JSON.stringify(state.ownedBusinesses || {})}#${JSON.stringify(
      state.cityUpgrades || {}
    )}#${JSON.stringify(state.civicLevels || {})}#${JSON.stringify(
      state.buildingUpgrades || {}
    )}#${state.day}#${JSON.stringify(state.venuePerkUsedDay || {})}#${getTownGrowthTier(state)}#${
      state.tashaMining?.tier ?? 0
    }#${state.doctorHash?.contractsCompleted ?? 0}`;
    if (sig === this.lastCivicSig) return;
    this.lastCivicSig = sig;

    this.clearGroup(this.cityCivicGroup);

    // Toggle enterable venue doorway portals (rooftop buildings are always enterable at Lv.0+)
    this.venuePortalGroups.forEach((vg, vid) => {
      const vDef = getVenueById(vid);
      vg.visible = vDef ? (getVenueLevel(state, vDef) >= 1 || Boolean(vDef.alwaysEnterable)) : false;
    });
    if (this.parkPerkGroup) {
      const parkDef = getVenueById('greenwayPark');
      const parkBuilt = parkDef ? getVenueLevel(state, parkDef) >= 1 : false;
      this.parkPerkGroup.visible = parkBuilt;
      if (this.parkPerkRing) {
        const claimedToday = state.venuePerkUsedDay?.['greenwayPark'] === state.day;
        (this.parkPerkRing.material as THREE.MeshBasicMaterial).color.set(
          claimedToday ? '#64748b' : '#10b981'
        );
      }
    }

    const owned = state.ownedBusinesses || ({} as GameState['ownedBusinesses']);
    const bUpgrades = state.buildingUpgrades || {};

    // Swap road material between cracked slum asphalt and clean repaved asphalt
    const repavedLvl = this.getCivicLevel(state, 'repavedRoads');
    if (this.roadGroundMat) {
      this.roadGroundMat.map = repavedLvl > 0
        ? this.textures.cleanAsphaltRoad
        : this.textures.asphaltRoad;
      this.roadGroundMat.needsUpdate = true;
    }

    // Upgrade building masonry, decay overlays, window glass, and skyline growth tiers cleanly (Lv.0..3)
    for (const bv of this.buildingVisuals) {
      const lvl = getEffectiveBuildingLevel(state, bv.buildingId);
      if (bv.lastLevel !== lvl) {
        this.rebuildBuildingSkylineExtension(bv, lvl);
      }
      bv.lastLevel = lvl;
      bv.decayGroup.visible = lvl === 0;

      const pack = this.getWallFinishPack(bv.archStyle, bv.slumStyle, lvl, bv.variantIdx, bv.isMidtownUv);
      const targetTex = this.getScaledBuildingTexture(pack.mapKey, pack.map, bv.repeatX, bv.repeatY);
      const targetNorm = pack.normalMap
        ? this.getScaledBuildingTexture(pack.normalKey!, pack.normalMap, bv.repeatX, bv.repeatY)
        : null;

      if (bv.wallMat.map !== targetTex || bv.wallMat.normalMap !== targetNorm) {
        bv.wallMat.map = targetTex;
        bv.wallMat.normalMap = targetNorm;
        bv.wallMat.needsUpdate = true;
      }

      if (lvl === 0) {
        this.colorA.set(bv.baseColor).lerp(this.colorB.set('#22201e'), 0.32);
        bv.wallMat.roughness = bv.slumStyle === 'tin' ? 0.72 : 0.88;
        bv.wallMat.metalness = bv.slumStyle === 'tin' ? 0.22 : 0.04;
        bv.wallMat.color.copy(this.colorA);

        if (bv.glassMat.map !== this.textures.windowPaneBroken) {
          bv.glassMat.map = this.textures.windowPaneBroken;
          bv.glassMat.emissiveMap = null;
          bv.glassMat.emissive.set('#000000');
          bv.glassMat.emissiveIntensity = 0;
          bv.glassMat.roughness = 0.45;
          bv.glassMat.needsUpdate = true;
        }
      } else {
        this.colorA.set(bv.upgradedColor);
        if (lvl === 2) this.colorA.lerp(this.colorB.set('#cbd5e1'), 0.14);
        if (lvl >= 3) this.colorA.lerp(this.colorB.set('#e2e8f0'), 0.26);
        bv.wallMat.roughness = lvl >= 3 ? 0.42 : lvl === 2 ? 0.56 : 0.7;
        bv.wallMat.metalness = lvl >= 3 ? 0.2 : lvl === 2 ? 0.1 : 0.05;
        bv.wallMat.color.copy(this.colorA);

        const targetWinTex = this.textures.windowPaneDay;
        const targetGlowTex = this.textures.windowPaneGlow;
        if (bv.glassMat.map !== targetWinTex) {
          bv.glassMat.map = targetWinTex;
          bv.glassMat.emissiveMap = targetGlowTex;
          bv.glassMat.emissive.set(lvl >= 3 ? '#fef08a' : '#fde68a');
          bv.glassMat.emissiveIntensity =
            this.lastWindowEmissiveLevel >= 0 ? this.lastWindowEmissiveLevel : 0.45;
          bv.glassMat.roughness = 0.16;
          bv.glassMat.needsUpdate = true;
        }
      }
    }

    // Exterior Building Renovation Facades (Direct Upgrades + Auto-Growth Residential Towers Lv 1-3)
    BUILDING_RENOVATION_SPOTS.forEach((spot) => {
      const directLvl = bUpgrades[spot.buildingId] ?? 0;
      const effectiveLvl = getEffectiveBuildingLevel(state, spot.buildingId);
      const ring = this.buildingRenoRings.get(spot.buildingId);
      if (ring) {
        this.updateHaloAppearance(
          ring,
          effectiveLvl >= 3 ? '#10b981' : effectiveLvl > 0 ? '#34d399' : '#f59e0b',
          effectiveLvl > 0 ? 1.08 : 0.92,
          true
        );
      }

      const boardEntry = this.buildingRenoBoards.get(spot.buildingId);
      if (boardEntry) {
        const targetTex = effectiveLvl > 0 ? this.textures.renovatedSign : this.textures.forSaleSign;
        if (boardEntry.frontMat.map !== targetTex) {
          boardEntry.frontMat.map = targetTex;
          boardEntry.backMat.map = targetTex;
          boardEntry.frontMat.needsUpdate = true;
          boardEntry.backMat.needsUpdate = true;
        }
        boardEntry.riderMat.color.set(effectiveLvl > 0 ? '#065f46' : '#991b1b');
      }

      if (effectiveLvl <= 0 && directLvl <= 0) return;

      const bldg = CITY_BUILDINGS.find((cb) => cb.id === spot.buildingId);
      const fg = new THREE.Group();
      fg.position.set(spot.facadeX, 0, spot.facadeZ);
      fg.rotation.y = spot.facing;
      this.addArchetypeUpgradeKit(
        fg,
        bldg?.archStyle || 'tenement_fire_escape',
        Math.max(directLvl, effectiveLvl),
        bldg?.accentColor || (effectiveLvl >= 2 ? '#10b981' : '#d97706'),
        bldg?.h ?? 7.4
      );
      this.cityCivicGroup.add(fg);
    });

    // Update civic lot kiosk halos (reflecting Lv.0 -> Lv.3)
    CIVIC_LOT_SPOTS.forEach((spot) => {
      const lvl = this.getCivicLevel(state, spot.upgradeId);
      const ring = this.civicLotRings.get(spot.upgradeId);
      if (ring) {
        this.updateHaloAppearance(
          ring,
          lvl >= 3 ? '#10b981' : lvl > 0 ? '#2dd4bf' : '#94a3b8',
          lvl >= 3 ? 1.18 : lvl > 0 ? 1.08 : 0.94,
          true
        );
      }
    });

    // 1. Owned Storefront Facade Upgrades & Growth-Locked Indicators (All 13 Businesses)
    CITY_BUSINESS_SPOTS.forEach((spot) => {
      const st = owned[spot.businessId];
      const level = st?.level ?? 0;
      const unlockedByGrowth = isBusinessUnlockedByGrowth(state, spot.businessId);
      const ring = this.businessDoorRings.get(spot.businessId);
      if (ring) {
        this.updateHaloAppearance(
          ring,
          level > 0 ? '#10b981' : unlockedByGrowth ? '#38bdf8' : '#64748b',
          level > 0 ? 1.12 : unlockedByGrowth ? 0.96 : 0.82,
          true
        );
      }

      if (level <= 0) return;

      if (spot.y !== undefined) {
        this.buildRooftopBusinessProps(spot.businessId, spot.x, spot.y, spot.z, level, spot.accentColor);
        return;
      }

      const bizDef = CITY_BUSINESSES.find((d) => d.id === spot.businessId);
      const bldg = bizDef ? CITY_BUILDINGS.find((cb) => cb.id === bizDef.buildingId) : undefined;
      const storeGroup = new THREE.Group();
      storeGroup.position.set(spot.facadeX, 0, spot.facadeZ);
      storeGroup.rotation.y = spot.facing;
      this.addArchetypeUpgradeKit(
        storeGroup,
        bldg?.archStyle || 'storefront_awning',
        level,
        spot.accentColor,
        bldg?.h ?? 7.2
      );
      this.cityCivicGroup.add(storeGroup);
    });

    // Permanent Rooftop Structures present at Lv.0+ across all 5 accessible roofs
    for (const rSpec of ROOFTOP_STRUCTURES) {
      const rLvl =
        rSpec.venueId === 'roof_tasha_coop'
          ? state.tashaMining?.tier ?? 0
          : owned[rSpec.venueId as CityBusinessId]?.level ?? 0;
      this.buildRooftopStructure(rSpec, rLvl);
    }

    // Tasha's Foundry Press Roof Mining Rig (b_nw_5 roof)
    this.buildTashaRoofMiningArray(state.tashaMining?.tier ?? 0);

    // 2. Render all 7 Physical Civic Slum Lots -> Multi-Level Modern Landmarks
    CIVIC_SLUM_LOTS.forEach((lot) => {
      const lvl = this.getCivicLevel(state, lot.upgradeId);
      if (lvl > 0) {
        this.buildCivicLandmark(lot.upgradeId, lot.name, lot.x, lot.z, lot.w, lot.d, lvl);
      } else {
        this.buildSlumLotDecals(lot.upgradeId, lot.name, lot.slumName, lot.x, lot.z, lot.w, lot.d, lot.facing);
      }
    });

    // 3. Infrastructure Upgrade: Solar LED Streetlights along 6-block avenues (Lv.1-3)
    const lightsLvl = this.getCivicLevel(state, 'streetlights');
    if (lightsLvl > 0) {
      const ledPoleMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.72, roughness: 0.35 });
      const ledBulbMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe' });
      const ledConeMat = new THREE.MeshBasicMaterial({
        color: '#bae6fd',
        transparent: true,
        opacity: 0.09,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ledPoolMat = new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        color: '#bae6fd',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const tier1Lamps: Array<[number, number, number]> = [
        [-28.5, 4.6, 1],
        [28.5, -4.6, -1],
        [-1.5, 4.6, 1],
        [1.5, -4.6, -1],
        [-17.9, -16.5, 1],
        [17.9, 16.5, -1],
      ];
      const tier2Lamps: Array<[number, number, number]> = [
        [-37.8, -4.55, 1],
        [37.8, 4.55, -1],
        [-10.1, 18.5, -1],
        [10.1, -18.5, 1],
      ];
      const tier3Lamps: Array<[number, number, number]> = [
        [-17.9, 26.5, 1],
        [17.9, -26.5, -1],
        [-10.1, -28.0, -1],
        [10.1, 28.0, 1],
      ];
      const activeLamps = [
        ...tier1Lamps,
        ...(lightsLvl >= 2 ? tier2Lamps : []),
        ...(lightsLvl >= 3 ? tier3Lamps : []),
      ];
      for (const [lx, lz, dir] of activeLamps) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.4, 8), ledPoleMat);
        pole.position.set(lx, 2.2, lz);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.1), ledPoleMat);
        arm.position.set(lx + dir * 0.42, 4.35, lz);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.22), ledBulbMat);
        bulb.position.set(lx + dir * 0.85, 4.29, lz);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.0, 12, 1, true), ledConeMat);
        cone.position.set(lx + dir * 0.85, 2.2, lz);
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), ledPoolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(lx + dir * 0.85, 0.06, lz);
        this.cityCivicGroup.add(pole, arm, bulb, cone, pool);
      }
    }

    // 4. Infrastructure Upgrade: Repaved Bike Lanes (Zero pothole discs!)
    if (repavedLvl > 0) {
      const bikeLineMat = new THREE.MeshBasicMaterial({
        color: repavedLvl >= 3 ? '#10b981' : '#38bdf8',
        transparent: true,
        opacity: 0.78,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      for (const zOff of [-3.4, 3.4]) {
        for (const xSeg of [-32.0, 0.0, 32.0]) {
          const len = xSeg === 0 ? 19.0 : 26.0;
          const laneX = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.12), bikeLineMat);
          laneX.rotation.x = -Math.PI / 2;
          laneX.position.set(xSeg, 0.03, zOff);
          this.cityCivicGroup.add(laneX);
        }
      }
      if (repavedLvl >= 2) {
        for (const aveX of [-14, 14]) {
          for (const xSide of [-3.0, 3.0]) {
            for (const zSeg of [-20.5, 20.5]) {
              const laneZ = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 29.0), bikeLineMat);
              laneZ.rotation.x = -Math.PI / 2;
              laneZ.position.set(aveX + xSide, 0.03, zSeg);
              this.cityCivicGroup.add(laneZ);
            }
          }
        }
      }
    }

    // 5. Infrastructure Upgrade: Smart Transit Shelters (2 -> 4 -> 6 stops)
    const transitLvl = this.getCivicLevel(state, 'transitShelters');
    if (transitLvl > 0) {
      const steelMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.72, roughness: 0.35 });
      const glassMat = new THREE.MeshStandardMaterial({
        color: '#7dd3fc',
        transparent: true,
        opacity: 0.38,
        roughness: 0.15,
      });
      const benchMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.7 });
      const shelters: Array<[number, number, number]> = [
        [-18.0, 14.2, Math.PI / 2],
        [18.15, -22.4, -Math.PI / 2],
        ...(transitLvl >= 2
          ? ([
              [-10.0, 15.6, -Math.PI / 2],
              [10.0, -15.2, Math.PI / 2],
            ] as Array<[number, number, number]>)
          : []),
        ...(transitLvl >= 3
          ? ([
              [-41.2, 4.65, Math.PI],
              [36.2, -4.65, 0],
            ] as Array<[number, number, number]>)
          : []),
      ];
      for (const [sx, sz, rot] of shelters) {
        const sg = new THREE.Group();
        sg.position.set(sx, 0.09, sz);
        sg.rotation.y = rot;
        const backGlass = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.0, 0.08), glassMat);
        backGlass.position.set(0, 1.05, -0.45);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.12, 1.3), steelMat);
        roof.position.set(0, 2.15, 0.05);
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.15, 0.1), steelMat);
        postL.position.set(-1.25, 1.08, -0.45);
        const postR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.15, 0.1), steelMat);
        postR.position.set(1.25, 1.08, -0.45);
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.42), benchMat);
        seat.position.set(0, 0.46, -0.18);
        const routeSign = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.82, 0.14),
          new THREE.MeshBasicMaterial({ color: '#38bdf8' })
        );
        routeSign.position.set(1.28, 1.35, 0.32);
        sg.add(backGlass, roof, postL, postR, seat, routeSign);
        this.cityCivicGroup.add(sg);
      }
    }
  }

  private initPlantGeos() {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.015, 0.045);
    shape.lineTo(0.042, 0.095);
    shape.lineTo(0.028, 0.11);
    shape.lineTo(0.045, 0.165);
    shape.lineTo(0.029, 0.18);
    shape.lineTo(0.036, 0.235);
    shape.lineTo(0.02, 0.245);
    shape.lineTo(0, 0.32);
    shape.lineTo(-0.02, 0.245);
    shape.lineTo(-0.036, 0.235);
    shape.lineTo(-0.029, 0.18);
    shape.lineTo(-0.045, 0.165);
    shape.lineTo(-0.028, 0.11);
    shape.lineTo(-0.042, 0.095);
    shape.lineTo(-0.015, 0.045);
    shape.closePath();

    const leafletGeo = new THREE.ShapeGeometry(shape);
    leafletGeo.rotateX(Math.PI / 2);

    this.plantGeos = {
      shadowPlane: new THREE.PlaneGeometry(1.12, 1.12),
      tray: new THREE.BoxGeometry(0.84, 0.05, 0.84),
      hitBox: new THREE.BoxGeometry(0.95, 1.35, 0.95),
      emptyRing: new THREE.RingGeometry(0.22, 0.29, 10),
      saucer: new THREE.CylinderGeometry(0.29, 0.27, 0.04, 10),
      potBody: new THREE.CylinderGeometry(0.28, 0.21, 0.34, 10),
      potRim: new THREE.CylinderGeometry(0.31, 0.3, 0.06, 10),
      soil: new THREE.CylinderGeometry(0.27, 0.26, 0.05, 10),
      dripStake: new THREE.CylinderGeometry(0.015, 0.015, 0.22, 5),
      dripRing: new THREE.TorusGeometry(0.14, 0.014, 5, 10),
      standLeg: new THREE.BoxGeometry(0.05, 0.14, 0.05),
      standRim: new THREE.BoxGeometry(0.86, 0.04, 0.86),
      stem: new THREE.CylinderGeometry(0.022, 0.044, 0.88, 6),
      branch: new THREE.CylinderGeometry(0.011, 0.017, 0.24, 5),
      leaflet: leafletGeo,
      cotyledon: new THREE.SphereGeometry(0.045, 5, 4),
      colaCone: new THREE.ConeGeometry(0.095, 0.26, 6),
      colaNode: new THREE.DodecahedronGeometry(0.072, 0),
      sideCola: new THREE.DodecahedronGeometry(0.058, 0),
      pistilCluster: new THREE.DodecahedronGeometry(0.04, 0),
      frostTip: new THREE.ConeGeometry(0.058, 0.12, 5),
    };
  }

  private disposePlantGeos() {
    if (!this.plantGeos) return;
    Object.values(this.plantGeos).forEach((geo) => geo.dispose());
  }

  private disposeMaterialsOnly(group: THREE.Group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    }
  }

  private clearGroup(group: THREE.Group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    }
  }

  private rebuildVenue(state: GameState) {
    const vid = state.activeVenueId;
    if (!vid) {
      if (this.lastVenueSig !== '') {
        this.lastVenueSig = '';
        this.venueNpcRigs.forEach((r) => r.dispose());
        this.venueNpcRigs = [];
        this.venueIdleMeshes = [];
        this.venueInteractables = [];
        this.venueColliders = [];
        this.venueHalos = [];
        this.clearGroup(this.venueGroup);
      }
      return;
    }

    const venue = getVenueById(vid);
    if (!venue || venue.openAirOnly) return;
    const lvl = getVenueLevel(state, venue);
    const claimedToday = state.venuePerkUsedDay?.[vid] === state.day;
    const sig = `${vid}#${lvl}#${claimedToday ? 1 : 0}`;
    if (sig === this.lastVenueSig) return;
    this.lastVenueSig = sig;

    this.venueNpcRigs.forEach((r) => r.dispose());
    this.venueNpcRigs = [];
    this.venueIdleMeshes = [];
    this.venueInteractables = [];
    this.venueColliders = [];
    this.venueHalos = [];
    this.clearGroup(this.venueGroup);

    const res = buildVenueInterior(venue, Math.max(1, lvl), claimedToday, this.textures, this.venueGroup);
    this.venueColliders = res.colliders;
    this.venueInteractables = res.interactables;
    this.venueBounds = res.bounds;
    this.venueExitPos = res.exitPos;
    this.venuePerkPos = res.perkPos;
    this.venueUpgradePos = res.upgradePos;
    this.venueNpcRigs = res.npcRigs;
    this.venueIdleMeshes = res.npcIdleMeshes;
    this.venueHalos = res.halos;
  }

  private snapToLayoutGrid(v: number): number {
    return Math.round(v * 2) / 2;
  }

  private rotateLocalBox(box: AABBBox, ox: number, oz: number, rot: InteriorQuarterTurn): AABBBox {
    let rMinX = box.minX;
    let rMaxX = box.maxX;
    let rMinZ = box.minZ;
    let rMaxZ = box.maxZ;
    if (rot === 1) {
      rMinX = -box.maxZ;
      rMaxX = -box.minZ;
      rMinZ = box.minX;
      rMaxZ = box.maxX;
    } else if (rot === 2) {
      rMinX = -box.maxX;
      rMaxX = -box.minX;
      rMinZ = -box.maxZ;
      rMaxZ = -box.minZ;
    } else if (rot === 3) {
      rMinX = box.minZ;
      rMaxX = box.maxZ;
      rMinZ = -box.maxX;
      rMaxZ = -box.minX;
    }
    return {
      minX: ox + rMinX,
      maxX: ox + rMaxX,
      minZ: oz + rMinZ,
      maxZ: oz + rMaxZ,
    };
  }

  private rotateLocalPoint(lx: number, lz: number, rot: InteriorQuarterTurn): { x: number; z: number } {
    if (rot === 1) return { x: -lz, z: lx };
    if (rot === 2) return { x: -lx, z: -lz };
    if (rot === 3) return { x: lz, z: -lx };
    return { x: lx, z: lz };
  }

  private boxesOverlap(a: AABBBox, b: AABBBox, pad = 0.04): boolean {
    return (
      a.minX < b.maxX + pad &&
      a.maxX > b.minX - pad &&
      a.minZ < b.maxZ + pad &&
      a.maxZ > b.minZ - pad
    );
  }

  private getInteriorLayoutSpec(state: GameState) {
    const siteKey = state.activeSiteId || state.facilityTier;
    const propDef = getGrowPropertyDef(siteKey);
    const w = propDef.roomWidth + 2;
    const d = propDef.roomDepth + 2;
    const slotsCount = Math.max(1, state.growSlots.length);
    const cols = slotsCount <= 4 ? 2 : slotsCount <= 8 ? 2 : slotsCount <= 12 ? 3 : 4;
    const rows = Math.ceil(slotsCount / cols);
    const spacingX = 1.65;
    const spacingZ = 1.65;
    const rigSpanX = Math.max(1.8, cols * 1.45);
    const rigSpanZ = Math.max(1.4, rows * 1.25);
    const growHalfX = Math.max(rigSpanX * 0.5, ((cols - 1) * spacingX) / 2 + 0.5);
    const growHalfZ = Math.max(rigSpanZ * 0.45, ((rows - 1) * spacingZ) / 2 + 0.5);
    const crateRelX = Math.min(1.02, Math.max(0.92, w * 0.11));

    const footprintOf: Record<InteriorItemId, AABBBox> = {
      growZone: { minX: -growHalfX, maxX: growHalfX, minZ: -growHalfZ, maxZ: growHalfZ },
      bench: { minX: -1.3, maxX: 1.3, minZ: -0.56, maxZ: 0.56 },
      desk: { minX: -0.88, maxX: Math.max(0.88, crateRelX + 0.3), minZ: -0.48, maxZ: 0.9 },
      reservoir: { minX: -0.42, maxX: 0.42, minZ: -0.56, maxZ: 0.56 },
      co2: { minX: -0.3, maxX: 0.3, minZ: -0.3, maxZ: 0.3 },
      climateFan: { minX: -0.38, maxX: 0.38, minZ: -0.38, maxZ: 0.38 },
      hygro: { minX: -0.28, maxX: 0.28, minZ: -0.28, maxZ: 0.28 },
    };

    const isMapleHome = siteKey === 'prop_childhood_home';
    const fixedObstacles: AABBBox[] = isMapleHome
      ? [
          // Open archway divider pillars separating Primary Grow Bay from Living/Kitchen
          { minX: 1.62, maxX: 1.98, minZ: -4.85, maxZ: -4.35 },
          { minX: 1.62, maxX: 1.98, minZ: -0.95, maxZ: -0.5 },
          // Kitchenette (NE): wall counter + sink + mini-fridge + bistro dining table & stools
          { minX: 2.15, maxX: 5.82, minZ: -4.85, maxZ: -3.85 },
          { minX: 3.1, maxX: 4.65, minZ: -3.0, maxZ: -1.45 },
          // Living Area (E/SE): sofa, coffee table, media console, bookshelf/lamp
          { minX: 2.25, maxX: 3.35, minZ: 0.75, maxZ: 3.2 },
          { minX: 3.65, maxX: 4.35, minZ: 1.25, maxZ: 2.75 },
          { minX: 4.92, maxX: 5.82, minZ: 0.85, maxZ: 3.15 },
          { minX: 4.45, maxX: 5.82, minZ: 3.65, maxZ: 4.75 },
          // Entryway (SW): bench & coat rack
          { minX: -5.7, maxX: -4.15, minZ: 3.8, maxZ: 4.78 },
        ]
      : [];

    const defaults: Record<InteriorItemId, InteriorItemPlacement> = isMapleHome
      ? {
          growZone: { x: -1.0, z: -0.5, rot: 0 },
          bench: { x: -1.0, z: -3.5, rot: 0 },
          desk: { x: -4.5, z: 0.0, rot: 0 },
          reservoir: { x: -5.0, z: -2.5, rot: 0 },
          co2: { x: -5.0, z: 2.0, rot: 0 },
          climateFan: { x: -5.0, z: -4.0, rot: 0 },
          hygro: { x: 0.5, z: -4.0, rot: 0 },
        }
      : {
          growZone: { x: this.snapToLayoutGrid(-w * 0.2), z: -0.5, rot: 0 },
          bench: { x: this.snapToLayoutGrid(w * 0.26), z: this.snapToLayoutGrid(-d * 0.22), rot: 0 },
          desk: { x: this.snapToLayoutGrid(w * 0.24), z: this.snapToLayoutGrid(d * 0.2), rot: 0 },
          reservoir: { x: Math.ceil((-w / 2 + 0.72) * 2) / 2, z: 0, rot: 0 },
          co2: {
            x: Math.ceil((-w / 2 + 0.6) * 2) / 2,
            z: Math.floor((d / 2 - 0.9) * 2) / 2,
            rot: 0,
          },
          climateFan: {
            x: Math.ceil((-w / 2 + 0.68) * 2) / 2,
            z: Math.ceil((-d / 2 + 0.78) * 2) / 2,
            rot: 0,
          },
          hygro: { x: 0, z: Math.ceil((-d / 2 + 0.55) * 2) / 2, rot: 0 },
        };

    const items: Array<{ id: InteriorItemId; label: string }> = [
      { id: 'growZone', label: 'Grow Area' },
      { id: 'bench', label: 'Proc. Bench' },
      { id: 'desk', label: 'Office PC' },
    ];
    if (state.upgrades.irrigation !== 'manual') {
      items.push({ id: 'reservoir', label: 'Irrigation' });
    }
    if (state.upgrades.co2Tank) {
      items.push({ id: 'co2', label: 'CO2 Tank' });
    }
    if (state.upgrades.climate !== 'none') {
      items.push({ id: 'climateFan', label: 'Fan / Filter' });
    }
    if (state.upgrades.smartHygrometer) {
      items.push({ id: 'hygro', label: 'Hygrometer' });
    }

    const activeSite = state.activeSiteId ? state.sites?.[state.activeSiteId] : undefined;
    const saved: InteriorLayoutMap = activeSite?.interiorLayout || {};
    const placements: Record<InteriorItemId, InteriorItemPlacement> = {
      growZone: saved.growZone || defaults.growZone,
      bench: saved.bench || defaults.bench,
      desk: saved.desk || defaults.desk,
      reservoir: saved.reservoir || defaults.reservoir,
      co2: saved.co2 || defaults.co2,
      climateFan: saved.climateFan || defaults.climateFan,
      hygro: saved.hygro || defaults.hygro,
    };

    const doorwayKeepClear: AABBBox = {
      minX: -1.12,
      maxX: 1.12,
      minZ: d / 2 - 1.55,
      maxZ: d / 2 - 0.1,
    };

    return {
      w,
      d,
      cols,
      rows,
      spacingX,
      spacingZ,
      rigSpanX,
      rigSpanZ,
      crateRelX,
      footprintOf,
      defaults,
      items,
      placements,
      doorwayKeepClear,
      fixedObstacles,
    };
  }

  private validateInteriorPlacement(
    state: GameState,
    itemId: InteriorItemId,
    candidate: InteriorItemPlacement
  ): { valid: boolean; box: AABBBox } {
    const spec = this.getInteriorLayoutSpec(state);
    const rotNorm = (((Math.round(candidate.rot) % 4) + 4) % 4) as InteriorQuarterTurn;
    const box = this.rotateLocalBox(spec.footprintOf[itemId], candidate.x, candidate.z, rotNorm);
    const wallMargin = 0.2;
    if (
      box.minX < -spec.w / 2 + wallMargin ||
      box.maxX > spec.w / 2 - wallMargin ||
      box.minZ < -spec.d / 2 + wallMargin ||
      box.maxZ > spec.d / 2 - wallMargin
    ) {
      return { valid: false, box };
    }
    if (this.boxesOverlap(box, spec.doorwayKeepClear, 0.02)) {
      return { valid: false, box };
    }
    for (const obs of spec.fixedObstacles) {
      if (this.boxesOverlap(box, obs, 0.04)) {
        return { valid: false, box };
      }
    }
    for (const item of spec.items) {
      if (item.id === itemId) continue;
      const otherPl = spec.placements[item.id];
      const otherBox = this.rotateLocalBox(spec.footprintOf[item.id], otherPl.x, otherPl.z, otherPl.rot);
      if (this.boxesOverlap(box, otherBox, 0.06)) {
        return { valid: false, box };
      }
    }
    return { valid: true, box };
  }

  private refreshLayoutOverlayVisuals() {
    this.clearGroup(this.layoutVisualGroup);
    this.layoutGhostMesh = null;
    this.layoutSelectionOutline = null;

    if (!this.interiorLayoutMode || this.activeZone !== 'interior') {
      this.layoutVisualGroup.visible = false;
      return;
    }

    this.layoutVisualGroup.visible = true;
    const spec = this.getInteriorLayoutSpec(this.latestState);
    const halfW = spec.w / 2 - 0.16;
    const halfD = spec.d / 2 - 0.16;

    // 0.5m Floor Placement Grid
    const gridPts: number[] = [];
    for (let x = Math.ceil(-halfW * 2) / 2; x <= Math.floor(halfW * 2) / 2 + 0.001; x += 0.5) {
      gridPts.push(x, 0.02, -halfD, x, 0.02, halfD);
    }
    for (let z = Math.ceil(-halfD * 2) / 2; z <= Math.floor(halfD * 2) / 2 + 0.001; z += 0.5) {
      gridPts.push(-halfW, 0.02, z, halfW, 0.02, z);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
    const gridMat = new THREE.LineBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.24,
    });
    this.layoutVisualGroup.add(new THREE.LineSegments(gridGeo, gridMat));

    // Doorway Keep-Clear Pad
    const kc = spec.doorwayKeepClear;
    const doorPad = new THREE.Mesh(
      new THREE.PlaneGeometry(kc.maxX - kc.minX, kc.maxZ - kc.minZ),
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    doorPad.rotation.x = -Math.PI / 2;
    doorPad.position.set((kc.minX + kc.maxX) / 2, 0.025, (kc.minZ + kc.maxZ) / 2);
    this.layoutVisualGroup.add(doorPad);

    for (const obs of spec.fixedObstacles) {
      const obsPad = new THREE.Mesh(
        new THREE.PlaneGeometry(obs.maxX - obs.minX, obs.maxZ - obs.minZ),
        new THREE.MeshBasicMaterial({
          color: '#64748b',
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      obsPad.rotation.x = -Math.PI / 2;
      obsPad.position.set((obs.minX + obs.maxX) / 2, 0.024, (obs.minZ + obs.maxZ) / 2);
      this.layoutVisualGroup.add(obsPad);
    }

    if (this.selectedLayoutItem && spec.items.some((it) => it.id === this.selectedLayoutItem)) {
      const selPl = spec.placements[this.selectedLayoutItem];
      const selBox = this.rotateLocalBox(
        spec.footprintOf[this.selectedLayoutItem],
        selPl.x,
        selPl.z,
        selPl.rot
      );
      const bw = Math.max(0.4, selBox.maxX - selBox.minX);
      const bd = Math.max(0.4, selBox.maxZ - selBox.minZ);
      const outlineGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(bw + 0.08, 0.42, bd + 0.08));
      const outlineMat = new THREE.LineBasicMaterial({ color: '#10b981' });
      const outline = new THREE.LineSegments(outlineGeo, outlineMat);
      outline.position.set((selBox.minX + selBox.maxX) / 2, 0.24, (selBox.minZ + selBox.maxZ) / 2);
      this.layoutSelectionOutline = outline;
      this.layoutVisualGroup.add(outline);

      // Ghost footprint preview (follows cursor on floor)
      const ghost = new THREE.Mesh(
        new THREE.BoxGeometry(bw, 0.12, bd),
        new THREE.MeshBasicMaterial({
          color: '#10b981',
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        })
      );
      ghost.position.set((selBox.minX + selBox.maxX) / 2, 0.07, (selBox.minZ + selBox.maxZ) / 2);
      ghost.visible = false;
      this.layoutGhostMesh = ghost;
      this.layoutVisualGroup.add(ghost);
    }
  }

  public setInteriorLayoutMode(active: boolean) {
    const next = Boolean(active) && this.activeZone === 'interior';
    if (this.interiorLayoutMode === next) return;
    this.interiorLayoutMode = next;
    if (next) {
      this.exitPointerLock();
      const spec = this.getInteriorLayoutSpec(this.latestState);
      if (!this.selectedLayoutItem || !spec.items.some((i) => i.id === this.selectedLayoutItem)) {
        this.selectedLayoutItem = spec.items[0]?.id ?? 'growZone';
      }
      this.callbacks.onLayoutItemsChange?.(spec.items);
      const curPl = this.selectedLayoutItem ? spec.placements[this.selectedLayoutItem] : null;
      this.callbacks.onLayoutSelectionChange?.(
        this.selectedLayoutItem,
        true,
        curPl?.rot ?? 0
      );
    } else {
      this.callbacks.onLayoutSelectionChange?.(null, true, 0);
    }
    this.refreshLayoutOverlayVisuals();
  }

  public selectInteriorLayoutItem(itemId: InteriorItemId | null) {
    const spec = this.getInteriorLayoutSpec(this.latestState);
    if (itemId && !spec.items.some((i) => i.id === itemId)) return;
    this.selectedLayoutItem = itemId;
    const pl = itemId ? spec.placements[itemId] : null;
    this.callbacks.onLayoutSelectionChange?.(itemId, true, pl?.rot ?? 0);
    this.refreshLayoutOverlayVisuals();
  }

  public rotateSelectedInteriorItem(): boolean {
    if (!this.interiorLayoutMode || !this.selectedLayoutItem || this.activeZone !== 'interior') {
      return false;
    }
    const spec = this.getInteriorLayoutSpec(this.latestState);
    const cur = spec.placements[this.selectedLayoutItem];
    if (!cur) return false;
    const nextRot = ((cur.rot + 1) % 4) as InteriorQuarterTurn;
    const candidate: InteriorItemPlacement = { x: cur.x, z: cur.z, rot: nextRot };
    const check = this.validateInteriorPlacement(this.latestState, this.selectedLayoutItem, candidate);
    if (!check.valid) {
      ps1Audio.playError();
      this.callbacks.onOutOfReachHint?.('Cannot rotate here — move slightly away from wall, doorway, or another station.');
      return false;
    }
    ps1Audio.playClick();
    this.callbacks.onInteriorLayoutChange?.(this.selectedLayoutItem, candidate);
    this.callbacks.onLayoutSelectionChange?.(this.selectedLayoutItem, true, nextRot);
    return true;
  }

  public nudgeSelectedInteriorItem(dx: number, dz: number): boolean {
    if (!this.interiorLayoutMode || !this.selectedLayoutItem || this.activeZone !== 'interior') {
      return false;
    }
    const spec = this.getInteriorLayoutSpec(this.latestState);
    const cur = spec.placements[this.selectedLayoutItem];
    if (!cur) return false;
    const candidate: InteriorItemPlacement = {
      x: this.snapToLayoutGrid(cur.x + dx * 0.5),
      z: this.snapToLayoutGrid(cur.z + dz * 0.5),
      rot: cur.rot,
    };
    const check = this.validateInteriorPlacement(this.latestState, this.selectedLayoutItem, candidate);
    if (!check.valid) {
      ps1Audio.playError();
      this.callbacks.onOutOfReachHint?.('Blocked by wall, doorway clear zone, or another station.');
      return false;
    }
    ps1Audio.playClick();
    this.callbacks.onInteriorLayoutChange?.(this.selectedLayoutItem, candidate);
    return true;
  }

  private updateLayoutHoverGhost() {
    if (!this.interiorLayoutMode || this.activeZone !== 'interior' || !this.layoutGhostMesh || !this.selectedLayoutItem) {
      return;
    }
    if (!this.hasPointerHover) {
      this.layoutGhostMesh.visible = false;
      return;
    }
    this.hoverRaycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = this.hoverRaycaster.ray.intersectPlane(this.layoutFloorPlane, this.layoutPlaneHit);
    if (!hit) {
      this.layoutGhostMesh.visible = false;
      return;
    }
    const spec = this.getInteriorLayoutSpec(this.latestState);
    const cur = spec.placements[this.selectedLayoutItem];
    if (!cur) {
      this.layoutGhostMesh.visible = false;
      return;
    }
    const snapX = this.snapToLayoutGrid(hit.x);
    const snapZ = this.snapToLayoutGrid(hit.z);
    if (
      Math.abs(snapX) > spec.w / 2 ||
      Math.abs(snapZ) > spec.d / 2
    ) {
      this.layoutGhostMesh.visible = false;
      return;
    }
    const check = this.validateInteriorPlacement(this.latestState, this.selectedLayoutItem, {
      x: snapX,
      z: snapZ,
      rot: cur.rot,
    });
    this.layoutGhostMesh.position.set(
      (check.box.minX + check.box.maxX) / 2,
      0.07,
      (check.box.minZ + check.box.maxZ) / 2
    );
    this.layoutGhostMesh.visible = true;
    (this.layoutGhostMesh.material as THREE.MeshBasicMaterial).color.set(
      check.valid ? '#10b981' : '#ef4444'
    );
  }

  private handleInteriorLayoutClick(): boolean {
    if (!this.interiorLayoutMode || this.activeZone !== 'interior') return false;
    this.hoverRaycaster.setFromCamera(this.pointerNdc, this.camera);

    // 1. Check if clicking an existing station mesh to select it
    const pickRoots = this.layoutPickables.map((p) => p.obj);
    const hits = this.hoverRaycaster.intersectObjects(pickRoots, true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur) {
        if (cur.userData?.layoutItemId) {
          const pickedId = cur.userData.layoutItemId as InteriorItemId;
          if (pickedId !== this.selectedLayoutItem) {
            ps1Audio.playClick();
            this.selectInteriorLayoutItem(pickedId);
            return true;
          }
          break;
        }
        cur = cur.parent;
      }
    }

    // 2. Otherwise snap-move currently selected item to clicked floor coordinate
    if (!this.selectedLayoutItem) return true;
    const hit = this.hoverRaycaster.ray.intersectPlane(this.layoutFloorPlane, this.layoutPlaneHit);
    if (!hit) return true;
    const spec = this.getInteriorLayoutSpec(this.latestState);
    const curPl = spec.placements[this.selectedLayoutItem];
    if (!curPl) return true;

    const snapX = this.snapToLayoutGrid(hit.x);
    const snapZ = this.snapToLayoutGrid(hit.z);
    const candidate: InteriorItemPlacement = { x: snapX, z: snapZ, rot: curPl.rot };
    const check = this.validateInteriorPlacement(this.latestState, this.selectedLayoutItem, candidate);
    if (!check.valid) {
      ps1Audio.playError();
      this.callbacks.onOutOfReachHint?.('Cannot place here — clear of walls, doorway, and other equipment required.');
      return true;
    }

    ps1Audio.playClick();
    this.callbacks.onInteriorLayoutChange?.(this.selectedLayoutItem, candidate);
    return true;
  }

  private rebuildInterior(state: GameState) {
    const activeSite = state.activeSiteId ? state.sites?.[state.activeSiteId] : undefined;
    const hasDryingBuds = state.processingBatches.length > 0 || state.inventory.wetBudGrams > 0 ? 1 : 0;
    const sig = `${state.activeSiteId}#${JSON.stringify(state.upgrades)}#${state.employees.length}#${hasDryingBuds}#${JSON.stringify(activeSite?.interiorLayout || {})}`;
    if (sig === this.lastInteriorSig) return;
    this.lastInteriorSig = sig;

    const prevStaff = this.staffRuntimes.map((s) => ({
      x: s.x,
      z: s.z,
      yaw: s.yaw,
      walkPhase: s.walkPhase,
      targetX: s.targetX,
      targetZ: s.targetZ,
      lookAtX: s.lookAtX,
      lookAtZ: s.lookAtZ,
      patrolTimer: s.patrolTimer,
    }));

    this.clearGroup(this.interiorDynamicGroup);
    this.disposeMaterialsOnly(this.interiorBaysGroup);
    this.fanBlades = [];
    this.dryingBuds = [];
    this.growBayRuntimes = [];
    this.staffRuntimes = [];
    this.slotPositions = [];
    this.interiorColliders = [];
    this.interiorInteractables = [];
    this.interiorHalos = [];
    this.layoutPickables = [];
    this.growLightRigFade = null;

    const siteKey = state.activeSiteId || state.facilityTier;
    const propDef = getGrowPropertyDef(siteKey);
    const tierId = propDef.tierId;
    const propKind = propDef.kind;
    const w = propDef.roomWidth + 2;
    const d = propDef.roomDepth + 2;
    const h = 3.9;

    this.interiorBounds = {
      minX: -w / 2 + 0.4,
      maxX: w / 2 - 0.4,
      minZ: -d / 2 + 0.4,
      maxZ: d / 2 - 0.4,
    };

    const isStacked = propKind === 'stacked_2f' || propKind === 'stacked_3f';
    const isSubway = propKind === 'subway';

    // Floor & Property-Specific Ceiling
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.2, d),
      new THREE.MeshStandardMaterial({
        map:
          isStacked || tierId === 'studio'
            ? this.textures.venueWoodFloor
            : this.textures.concreteFloor,
        color: isSubway ? '#94a3b8' : tierId === 'bunker' ? '#cbd5e1' : '#ffffff',
        roughness: isStacked || tierId === 'studio' ? 0.68 : 0.88,
      })
    );
    floor.position.set(0, -0.1, 0);
    floor.receiveShadow = true;
    this.interiorDynamicGroup.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.25, 0.2, d + 0.25),
      new THREE.MeshStandardMaterial({
        map: isStacked || tierId === 'studio' ? this.textures.cofferedCeiling : this.textures.concreteFloor,
        color: isStacked || tierId === 'studio' ? '#94a3b8' : '#262d38',
        roughness: 0.9,
      })
    );
    ceiling.position.set(0, h + 0.1, 0);
    this.interiorDynamicGroup.add(ceiling);

    // Walls (Back, Left, Right, plus South Doorway Wall)
    const wallMat = new THREE.MeshStandardMaterial({
      map: state.upgrades.mylarWalls
        ? this.textures.mylarWall
        : isStacked || tierId === 'studio'
        ? this.textures.interiorPlaster
        : this.textures.cinderWall,
      color: state.upgrades.mylarWalls
        ? '#ffffff'
        : isSubway
        ? '#cbd5e1'
        : isStacked || tierId === 'studio'
        ? '#cbd5e1'
        : tierId === 'bunker'
        ? '#94a3b8'
        : '#ffffff',
      roughness: state.upgrades.mylarWalls ? 0.34 : 0.85,
      metalness: state.upgrades.mylarWalls ? 0.55 : 0.06,
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.25), wallMat);
    backWall.position.set(0, h / 2, -d / 2);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, h, d - 0.25), wallMat);
    leftWall.position.set(-w / 2, h / 2, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, h, d - 0.25), wallMat);
    rightWall.position.set(w / 2, h / 2, 0);

    const sideSpan = Math.max(0.5, (w - 1.5) / 2);
    const southLeft = new THREE.Mesh(new THREE.BoxGeometry(sideSpan, h, 0.25), wallMat);
    southLeft.position.set(-w / 2 + sideSpan / 2, h / 2, d / 2);
    const southRight = new THREE.Mesh(new THREE.BoxGeometry(sideSpan, h, 0.25), wallMat);
    southRight.position.set(w / 2 - sideSpan / 2, h / 2, d / 2);
    const southHeader = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.25), wallMat);
    southHeader.position.set(0, h - 0.75, d / 2);
    this.interiorDynamicGroup.add(
      backWall,
      leftWall,
      rightWall,
      southLeft,
      southRight,
      southHeader
    );

    // Baseboard trim, electrical conduit pipes & breaker panel
    const conduitMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.65, roughness: 0.4 });
    const timberMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.8 });
    const trimDarkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });

    for (const [bx, bz, bw, bd] of [
      [0, -d / 2 + 0.14, w - 0.2, 0.05],
      [-w / 2 + 0.14, 0, 0.05, d - 0.2],
      [w / 2 - 0.14, 0, 0.05, d - 0.2],
    ]) {
      const bb = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.16, bd), trimDarkMat);
      bb.position.set(bx, 0.08, bz);
      this.interiorDynamicGroup.add(bb);
    }

    const pipeBack = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, w - 0.5, 6), conduitMat);
    pipeBack.rotation.z = Math.PI / 2;
    pipeBack.position.set(0, 2.85, -d / 2 + 0.15);
    const breakerBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.1), conduitMat);
    breakerBox.position.set(w / 2 - 0.16, 1.55, -d * 0.22);
    const breakerLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.1, 0.02),
      new THREE.MeshBasicMaterial({ color: '#22c55e' })
    );
    breakerLed.position.set(w / 2 - 0.21, 1.65, -d * 0.22);
    this.interiorDynamicGroup.add(pipeBack, breakerBox, breakerLed);

    // Property Kind & Tier Structural Details
    if (isSubway) {
      // Subway Vault Tunnel Ribs, Tiled Wainscot Band & Safety Stripe
      const tileBandMat = new THREE.MeshStandardMaterial({
        map: this.textures.glazedStorefrontTile,
        color: '#94a3b8',
        roughness: 0.5,
      });
      const wainscotBack = new THREE.Mesh(new THREE.BoxGeometry(w - 0.25, 1.32, 0.04), tileBandMat);
      wainscotBack.position.set(0, 0.84, -d / 2 + 0.135);
      this.interiorDynamicGroup.add(wainscotBack);
      for (let rx = -w * 0.34; rx <= w * 0.34; rx += w * 0.34) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 0.24), trimDarkMat);
        rib.position.set(rx, h / 2, -d / 2 + 0.16);
        const archBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, d - 0.2), conduitMat);
        archBeam.position.set(rx, h - 0.12, 0);
        this.interiorDynamicGroup.add(rib, archBeam);
      }
      const platformStripe = new THREE.Mesh(
        new THREE.BoxGeometry(w - 1.2, 0.02, 0.14),
        new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.7 })
      );
      platformStripe.position.set(0, 0.015, d / 2 - 1.05);
      this.interiorDynamicGroup.add(platformStripe);
    } else if (isStacked) {
      // Loft / High-Rise Windows overlooking skyline + Steel Ceiling Beams
      for (const wx of [-w * 0.26, 0, w * 0.26]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.45, 0.08), trimDarkMat);
        frame.position.set(wx, 2.08, -d / 2 + 0.14);
        const pane = new THREE.Mesh(
          new THREE.PlaneGeometry(1.44, 1.3),
          new THREE.MeshStandardMaterial({
            map: this.textures.windowPaneDay,
            emissive: propKind === 'stacked_3f' ? '#0ea5e9' : '#fde68a',
            emissiveIntensity: 0.25,
            roughness: 0.3,
          })
        );
        pane.position.set(wx, 2.08, -d / 2 + 0.19);
        this.interiorDynamicGroup.add(frame, pane);
      }
    } else if (tierId === 'basement') {
      for (let jz = -d / 2 + 1.2; jz <= d / 2 - 1.2; jz += 1.8) {
        const joist = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.18, 0.14), timberMat);
        joist.position.set(0, h - 0.09, jz);
        this.interiorDynamicGroup.add(joist);
      }

      if (siteKey === 'prop_childhood_home') {
        // 208 Maple Multi-Room Rowhouse: Primary Grow Bay (West/Center) + Kitchenette (NE) + Living Area (SE) + Entryway (SW)
        const oakFloorMat = new THREE.MeshStandardMaterial({ map: this.textures.venueWoodFloor, roughness: 0.65 });
        const kitchenTileMat = new THREE.MeshStandardMaterial({ map: this.textures.venueTileFloor, roughness: 0.55 });
        const fabricSofaMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.86 });
        const cushionMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 });
        const rugMat = new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.92 });
        const applianceMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.5, roughness: 0.35 });
        const counterMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 });
        const cabinetMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, color: '#6b4c30', roughness: 0.78 });
        const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.4 });
        const plantLeafMat = new THREE.MeshStandardMaterial({ map: this.textures.leafPixel, roughness: 0.76 });

        // Warm hardwood inlay in East Living Zone + tiled floor inlay in NE Kitchenette
        const livingFloor = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.4), oakFloorMat);
        livingFloor.rotation.x = -Math.PI / 2;
        livingFloor.position.set(3.85, 0.006, 2.2);
        const kitchenFloor = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.4), kitchenTileMat);
        kitchenFloor.rotation.x = -Math.PI / 2;
        kitchenFloor.position.set(3.85, 0.007, -2.7);
        this.interiorDynamicGroup.add(livingFloor, kitchenFloor);

        // Open-plan Timber & Dark Steel Archway Partition between Grow Bay and Living/Kitchen
        for (const pz of [-4.6, -0.72]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, h, 0.24), timberMat);
          pillar.position.set(1.8, h / 2, pz);
          this.interiorDynamicGroup.add(pillar);
        }
        const archHeader = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.65, d - 0.3), timberMat);
        archHeader.position.set(1.8, h - 0.34, 0);
        this.interiorDynamicGroup.add(archHeader);

        // NE Kitchenette: Countertop, Sink, Faucet, Microwave, Mini-Fridge, Cafe Table & Stools
        const counterBase = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.86, 0.76), cabinetMat);
        counterBase.position.set(3.52, 0.43, -4.36);
        const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.06, 0.82), counterMat);
        counterTop.position.set(3.52, 0.89, -4.36);
        const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.44), applianceMat);
        sinkBasin.position.set(2.85, 0.91, -4.36);
        const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.24, 6), applianceMat);
        faucet.position.set(2.85, 1.04, -4.56);
        const microwave = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.38), darkMetalMat);
        microwave.position.set(4.2, 1.09, -4.42);
        const microDoor = new THREE.Mesh(
          new THREE.PlaneGeometry(0.36, 0.22),
          new THREE.MeshBasicMaterial({ color: '#38bdf8' })
        );
        microDoor.position.set(4.15, 1.1, -4.225);
        const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.56, 0.74), applianceMat);
        fridge.position.set(5.36, 0.78, -4.32);
        const cafeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 12), cabinetMat);
        cafeTop.position.set(3.85, 0.74, -2.22);
        const cafeLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.72, 8), darkMetalMat);
        cafeLeg.position.set(3.85, 0.36, -2.22);
        this.interiorDynamicGroup.add(counterBase, counterTop, sinkBasin, faucet, microwave, microDoor, fridge, cafeTop, cafeLeg);
        for (const sx of [3.22, 4.48]) {
          const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 10), cushionMat);
          stoolSeat.position.set(sx, 0.52, -2.22);
          const stoolPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.5, 6), darkMetalMat);
          stoolPost.position.set(sx, 0.25, -2.22);
          this.interiorDynamicGroup.add(stoolSeat, stoolPost);
        }

        // E/SE Living Room: Woven Rug, Sofa, Coffee Table, Media Console + Retro TV, Bookshelf & Lamp
        const livingRug = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.8), rugMat);
        livingRug.rotation.x = -Math.PI / 2;
        livingRug.position.set(3.9, 0.012, 2.0);
        const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 2.25), fabricSofaMat);
        sofaSeat.position.set(2.8, 0.21, 1.98);
        const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 2.25), fabricSofaMat);
        sofaBack.position.set(2.46, 0.62, 1.98);
        const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 1.32), cabinetMat);
        coffeeTable.position.set(4.0, 0.19, 1.98);
        const mediaConsole = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.54, 1.95), cabinetMat);
        mediaConsole.position.set(5.38, 0.27, 1.98);
        const livingTv = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.78), darkMetalMat);
        livingTv.position.set(5.38, 0.8, 1.98);
        const livingTvScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(0.64, 0.38),
          new THREE.MeshBasicMaterial({ color: '#7dd3fc' })
        );
        livingTvScreen.rotation.y = -Math.PI / 2;
        livingTvScreen.position.set(5.16, 0.8, 1.98);
        const bookshelf = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.78, 0.46), cabinetMat);
        bookshelf.position.set(5.14, 0.89, 4.34);
        const floorLampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.62, 6), darkMetalMat);
        floorLampPole.position.set(2.75, 0.81, 3.62);
        const floorLampShade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.24, 0.28, 10),
          new THREE.MeshBasicMaterial({ color: '#fef3c7' })
        );
        floorLampShade.position.set(2.75, 1.68, 3.62);
        const housePot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.32, 8), cabinetMat);
        housePot.position.set(4.15, 0.16, 4.35);
        const houseLeaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), plantLeafMat);
        houseLeaf.position.set(4.15, 0.54, 4.35);
        this.interiorDynamicGroup.add(
          livingRug,
          sofaSeat,
          sofaBack,
          coffeeTable,
          mediaConsole,
          livingTv,
          livingTvScreen,
          bookshelf,
          floorLampPole,
          floorLampShade,
          housePot,
          houseLeaf
        );

        // SW Entryway: Coat Rack, Shoe Bench & Welcome Doormat
        const doormat = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.02, 0.7), rugMat);
        doormat.position.set(0, 0.014, d / 2 - 0.88);
        const shoeBench = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.44, 0.48), cabinetMat);
        shoeBench.position.set(-4.92, 0.22, 4.38);
        const coatPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 1.72, 6), darkMetalMat);
        coatPole.position.set(-5.45, 0.86, 4.02);
        this.interiorDynamicGroup.add(doormat, shoeBench, coatPole);

        // Register all fixed living/kitchen/entry colliders
        const mapleSpec = this.getInteriorLayoutSpec(state);
        for (const obs of mapleSpec.fixedObstacles) {
          this.interiorColliders.push(obs);
        }
      }
    } else if (tierId === 'studio') {
      for (const wx of [-w * 0.24, w * 0.24]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 0.08), trimDarkMat);
        frame.position.set(wx, 2.05, -d / 2 + 0.14);
        const blind = new THREE.Mesh(
          new THREE.PlaneGeometry(1.36, 1.16),
          new THREE.MeshStandardMaterial({ map: this.textures.windowPaneDay, roughness: 0.35 })
        );
        blind.position.set(wx, 2.05, -d / 2 + 0.19);
        this.interiorDynamicGroup.add(frame, blind);
      }
    } else if (tierId === 'warehouse') {
      for (const colX of [-w / 2 + 0.22, w / 2 - 0.22]) {
        for (const colZ of [-d * 0.25, d * 0.25]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.18), conduitMat);
          col.position.set(colX, h / 2, colZ);
          this.interiorDynamicGroup.add(col);
          this.interiorColliders.push({
            minX: colX - 0.16,
            maxX: colX + 0.16,
            minZ: colZ - 0.16,
            maxZ: colZ + 0.16,
          });
        }
      }
      for (const tz of [-d * 0.25, d * 0.25]) {
        const truss = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.24, 0.14), conduitMat);
        truss.position.set(0, h - 0.14, tz);
        this.interiorDynamicGroup.add(truss);
      }
    } else if (tierId === 'bunker') {
      for (const rx of [-w * 0.28, 0, w * 0.28]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, h, 0.22), trimDarkMat);
        rib.position.set(rx, h / 2, -d / 2 + 0.18);
        this.interiorDynamicGroup.add(rib);
      }
      const hazardMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.7 });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, 0.02, 0.1), hazardMat);
      strip.position.set(0, 0.015, d / 2 - 1.05);
      this.interiorDynamicGroup.add(strip);
    }

    // Exit Doorway at South edge
    this.exitPos = { x: 0, z: d / 2 - 0.55 };
    const exitGroup = new THREE.Group();
    exitGroup.position.set(this.exitPos.x, 0, this.exitPos.z);
    exitGroup.userData.interact = {
      type: 'exit_facility',
      id: 'exit',
      x: this.exitPos.x,
      z: this.exitPos.z,
      reach: 2.2,
    } as InteractMeta;
    const exitRing = this.createProximityHalo('#38bdf8', 1.45, 'interior', this.exitPos.x, this.exitPos.z, {
      radius: 3.2,
      maxOpacity: 0.42,
    });
    exitRing.position.y = 0.04;
    const exitMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.5, roughness: 0.55 });
    const exitFrame = new THREE.Mesh(new THREE.BoxGeometry(1.44, 2.34, 0.12), trimDarkMat);
    exitFrame.position.set(0, 1.17, 0.41);
    const exitDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.24, 2.2, 0.06), exitMat);
    exitDoorLeaf.position.set(0, 1.1, 0.43);
    const exitHandle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), conduitMat);
    exitHandle.position.set(-0.38, 1.04, 0.38);
    const exitBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    exitBeacon.position.set(0, 2.42, 0.38);
    const exitHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 2.2, 1.15),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    exitHit.position.set(0, 1.1, 0.15);
    exitGroup.add(exitRing, exitFrame, exitDoorLeaf, exitHandle, exitBeacon, exitHit);
    this.interiorDynamicGroup.add(exitGroup);
    this.interiorInteractables.push(exitGroup);

    const spec = this.getInteriorLayoutSpec(state);
    const itemsSig = spec.items.map((it) => it.id).join(',');
    if (itemsSig !== this.lastLayoutItemsSig) {
      this.lastLayoutItemsSig = itemsSig;
      this.callbacks.onLayoutItemsChange?.(spec.items);
    }

    const growPl = spec.placements.growZone;
    const growCheck = this.validateInteriorPlacement(state, 'growZone', growPl);
    const resolvedGrowPl = growCheck.valid ? growPl : spec.defaults.growZone;

    // Clean Overhead Grow Lighting Rig & Unified Grow Bay Area (moves & rotates together as 1 unit)
    let lightHex = '#fde68a';
    if (state.upgrades.lighting === 'cfl') {
      lightHex = '#fde68a';
      this.growLight.color.set(lightHex);
      this.growLight.intensity = 2.05;
    } else if (state.upgrades.lighting === 'hps') {
      lightHex = '#f59e0b';
      this.growLight.color.set(lightHex);
      this.growLight.intensity = 2.55;
    } else {
      lightHex = state.upgrades.lighting === 'led_uvb' ? '#e879f9' : '#f8fafc';
      this.growLight.color.set(lightHex);
      this.growLight.intensity = 2.75;
    }
    this.growLight.position.set(resolvedGrowPl.x, 3.2, resolvedGrowPl.z);

    const rigGroup = new THREE.Group();
    rigGroup.position.set(resolvedGrowPl.x, 3.26, resolvedGrowPl.z);
    rigGroup.rotation.y = -resolvedGrowPl.rot * (Math.PI / 2);
    const cableMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      metalness: 0.7,
      transparent: true,
      opacity: 1,
    });
    const housingMat = new THREE.MeshStandardMaterial({
      color: state.upgrades.lighting === 'hps' ? '#b45309' : '#334155',
      metalness: 0.65,
      roughness: 0.35,
      transparent: true,
      opacity: 1,
    });
    const rigSolidMats: THREE.Material[] = [cableMat, housingMat];
    for (const cx of [-0.6, 0.6]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.65, 4), cableMat);
      cable.position.set(cx, 0.32, 0);
      rigGroup.add(cable);
    }

    const cols = spec.cols;
    const rows = spec.rows;
    const rigSpanX = spec.rigSpanX;
    const rigSpanZ = spec.rigSpanZ;

    if (state.upgrades.lighting === 'led' || state.upgrades.lighting === 'led_uvb') {
      const barFrame = new THREE.Mesh(
        new THREE.BoxGeometry(rigSpanX, 0.07, rigSpanZ * 0.72),
        housingMat
      );
      rigGroup.add(barFrame);
      const diodeMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 1 });
      const uvMat = new THREE.MeshBasicMaterial({ color: '#e879f9', transparent: true, opacity: 1 });
      rigSolidMats.push(diodeMat, uvMat);
      for (let b = -1; b <= 1; b++) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(rigSpanX * 0.92, 0.03, 0.14),
          b === 0 && state.upgrades.lighting === 'led_uvb' ? uvMat : diodeMat
        );
        bar.position.set(0, -0.04, b * (rigSpanZ * 0.24));
        rigGroup.add(bar);
      }
    } else {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(rigSpanX * 0.8, 0.16, 0.75), housingMat);
      const bulbMat = new THREE.MeshBasicMaterial({ color: lightHex, transparent: true, opacity: 1 });
      rigSolidMats.push(bulbMat);
      const bulb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, rigSpanX * 0.65, 6),
        bulbMat
      );
      bulb.rotation.z = Math.PI / 2;
      bulb.position.y = -0.09;
      rigGroup.add(hood, bulb);
    }
    this.interiorDynamicGroup.add(rigGroup);

    const growLocalFoot = spec.footprintOf.growZone;
    const growWorldBox = this.rotateLocalBox(
      growLocalFoot,
      resolvedGrowPl.x,
      resolvedGrowPl.z,
      resolvedGrowPl.rot
    );
    const growPadW = growLocalFoot.maxX - growLocalFoot.minX;
    const growPadD = growLocalFoot.maxZ - growLocalFoot.minZ;
    const growZonePickGroup = new THREE.Group();
    growZonePickGroup.position.set(resolvedGrowPl.x, 0, resolvedGrowPl.z);
    growZonePickGroup.rotation.y = -resolvedGrowPl.rot * (Math.PI / 2);
    growZonePickGroup.userData.layoutItemId = 'growZone';
    const rubberMat = new THREE.Mesh(
      new THREE.BoxGeometry(growPadW, 0.014, growPadD),
      new THREE.MeshStandardMaterial({ color: '#171c26', roughness: 0.92 })
    );
    rubberMat.position.y = 0.007;
    const growZoneHit = new THREE.Mesh(
      new THREE.BoxGeometry(growPadW, 0.3, growPadD),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    growZoneHit.position.y = 0.15;
    growZonePickGroup.add(rubberMat, growZoneHit);
    this.interiorDynamicGroup.add(growZonePickGroup);
    this.layoutPickables.push({ itemId: 'growZone', obj: growZonePickGroup });

    const rigWorldBox = this.rotateLocalBox(
      { minX: -rigSpanX * 0.55, maxX: rigSpanX * 0.55, minZ: -rigSpanZ * 0.45, maxZ: rigSpanZ * 0.45 },
      resolvedGrowPl.x,
      resolvedGrowPl.z,
      resolvedGrowPl.rot
    );
    this.growLightRigFade = {
      minX: growWorldBox.minX - 0.55,
      maxX: growWorldBox.maxX + 0.55,
      minZ: growWorldBox.minZ - 0.55,
      maxZ: growWorldBox.maxZ + 0.55,
      rigBox: new THREE.Box3(
        new THREE.Vector3(rigWorldBox.minX, 2.2, rigWorldBox.minZ),
        new THREE.Vector3(rigWorldBox.maxX, 3.65, rigWorldBox.maxZ)
      ),
      solidMats: rigSolidMats,
      coneMat: null,
      currentFade: 1,
    };

    // Grow Bays inside the unified Grow Area (local grid transformed by growZone position & rotation)
    const slots = state.growSlots;
    const spacingX = spec.spacingX;
    const spacingZ = spec.spacingZ;
    const localStartX = -((cols - 1) * spacingX) / 2;
    const localStartZ = -((rows - 1) * spacingZ) / 2;

    slots.forEach((_, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const lx = localStartX + col * spacingX;
      const lz = localStartZ + row * spacingZ;
      const rotated = this.rotateLocalPoint(lx, lz, resolvedGrowPl.rot);
      const x = resolvedGrowPl.x + rotated.x;
      const z = resolvedGrowPl.z + rotated.z;
      this.slotPositions.push({ index: idx, x, z });

      const bayGroup = new THREE.Group();
      bayGroup.position.set(x, 0, z);
      bayGroup.rotation.y = -resolvedGrowPl.rot * (Math.PI / 2);
      bayGroup.userData.interact = {
        type: 'grow_slot',
        id: idx,
        x,
        z,
        reach: 2.1,
      } as InteractMeta;
      bayGroup.userData.layoutItemId = 'growZone';
      this.interiorBaysGroup.add(bayGroup);
      this.interiorInteractables.push(bayGroup);
      this.layoutPickables.push({ itemId: 'growZone', obj: bayGroup });
      this.interiorColliders.push(
        this.rotateLocalBox({ minX: -0.42, maxX: 0.42, minZ: -0.42, maxZ: 0.42 }, x, z, resolvedGrowPl.rot)
      );
      this.growBayRuntimes.push({
        group: bayGroup,
        plantObj: null,
        sig: '',
        bayIndex: idx,
        stage: 'empty',
      });
    });

    // Climate Fan & Self-Contained Scrubber Gantry
    if (state.upgrades.climate !== 'none') {
      const rawFanPl = spec.placements.climateFan;
      const fanPl = this.validateInteriorPlacement(state, 'climateFan', rawFanPl).valid
        ? rawFanPl
        : spec.defaults.climateFan;
      const fanX = fanPl.x;
      const fanZ = fanPl.z;
      const fanGroup = new THREE.Group();
      fanGroup.position.set(fanX, 0, fanZ);
      fanGroup.rotation.y = -fanPl.rot * (Math.PI / 2);
      fanGroup.userData.layoutItemId = 'climateFan';
      this.interiorColliders.push(
        this.rotateLocalBox(spec.footprintOf.climateFan, fanX, fanZ, fanPl.rot)
      );
      const basePlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.04, 0.68),
        trimDarkMat
      );
      basePlate.position.y = 0.02;
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.22, 1.0, 8),
        new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6 })
      );
      stand.position.y = 0.5;
      const cage = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.025, 6, 14),
        new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.6 })
      );
      cage.rotation.y = Math.PI / 2;
      cage.position.set(0.06, 1.15, 0);
      const bladeGroup = new THREE.Group();
      bladeGroup.position.set(0.06, 1.15, 0);
      const bMat = new THREE.MeshStandardMaterial({ color: '#38bdf8' });
      bladeGroup.add(
        new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.48, 0.08), bMat),
        new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.48), bMat)
      );
      this.fanBlades.push(bladeGroup);
      fanGroup.add(basePlate, stand, cage, bladeGroup);

      if (state.upgrades.climate === 'carbon' || state.upgrades.climate === 'hepa_silent') {
        const ductMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.72, roughness: 0.35 });
        const gantryMast = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.08), conduitMat);
        gantryMast.position.set(-0.24, 0.925, -0.2);
        const gantryArm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.08), conduitMat);
        gantryArm.position.set(-0.04, 1.82, -0.2);
        const scrubber = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.2, 0.68, 10),
          new THREE.MeshStandardMaterial({
            color: state.upgrades.climate === 'hepa_silent' ? '#cbd5e1' : '#334155',
            metalness: 0.7,
            roughness: 0.35,
          })
        );
        scrubber.rotation.z = Math.PI / 2;
        scrubber.position.set(0.02, 1.64, -0.14);
        const ductCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.32, 1.64, -0.14),
          new THREE.Vector3(-0.36, 1.38, -0.06),
          new THREE.Vector3(-0.06, 1.15, 0),
        ]);
        const duct = new THREE.Mesh(new THREE.TubeGeometry(ductCurve, 8, 0.095, 8, false), ductMat);
        fanGroup.add(gantryMast, gantryArm, scrubber, duct);
      }

      this.interiorDynamicGroup.add(fanGroup);
      this.layoutPickables.push({ itemId: 'climateFan', obj: fanGroup });
    }

    if (state.upgrades.co2Tank) {
      const rawCo2Pl = spec.placements.co2;
      const co2Pl = this.validateInteriorPlacement(state, 'co2', rawCo2Pl).valid
        ? rawCo2Pl
        : spec.defaults.co2;
      const co2X = co2Pl.x;
      const co2Z = co2Pl.z;
      const co2Group = new THREE.Group();
      co2Group.position.set(co2X, 0, co2Z);
      co2Group.rotation.y = -co2Pl.rot * (Math.PI / 2);
      co2Group.userData.layoutItemId = 'co2';
      this.interiorColliders.push(
        this.rotateLocalBox(spec.footprintOf.co2, co2X, co2Z, co2Pl.rot)
      );
      const co2Base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 10), trimDarkMat);
      co2Base.position.y = 0.02;
      const co2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 1.1, 10),
        new THREE.MeshStandardMaterial({ color: '#15803d', metalness: 0.45 })
      );
      co2.position.y = 0.55;
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.14, 0.18, 8),
        new THREE.MeshStandardMaterial({ color: '#166534', metalness: 0.5 })
      );
      neck.position.y = 1.16;
      const regulator = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.14, 0.12),
        new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.75 })
      );
      regulator.position.set(0.06, 1.3, 0);
      co2Group.add(co2Base, co2, neck, regulator);
      this.interiorDynamicGroup.add(co2Group);
      this.layoutPickables.push({ itemId: 'co2', obj: co2Group });
    }

    if (state.upgrades.irrigation !== 'manual') {
      const rawResPl = spec.placements.reservoir;
      const resPl = this.validateInteriorPlacement(state, 'reservoir', rawResPl).valid
        ? rawResPl
        : spec.defaults.reservoir;
      const resX = resPl.x;
      const resZ = resPl.z;
      const resGroup = new THREE.Group();
      resGroup.position.set(resX, 0, resZ);
      resGroup.rotation.y = -resPl.rot * (Math.PI / 2);
      resGroup.userData.layoutItemId = 'reservoir';
      this.interiorColliders.push(
        this.rotateLocalBox(spec.footprintOf.reservoir, resX, resZ, resPl.rot)
      );
      const tank = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.65, 1.0),
        new THREE.MeshStandardMaterial({
          color: state.upgrades.irrigation === 'hydro' ? '#0284c7' : '#334155',
          roughness: 0.55,
        })
      );
      tank.position.y = 0.325;
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.06, 1.04),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
      );
      lid.position.y = 0.66;
      const manifold = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.88, 6), conduitMat);
      manifold.position.set(0.38, 0.44, 0);
      resGroup.add(tank, lid, manifold);

      if (state.upgrades.nutrientInjector) {
        const jugA = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.32, 0.16),
          new THREE.MeshStandardMaterial({ color: '#ec4899' })
        );
        jugA.position.set(0.08, 0.85, -0.25);
        const jugB = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.32, 0.16),
          new THREE.MeshStandardMaterial({ color: '#22c55e' })
        );
        jugB.position.set(0.08, 0.85, 0.02);
        const pumpBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.2, 0.24),
          new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.65 })
        );
        pumpBox.position.set(-0.08, 0.79, 0.28);
        resGroup.add(jugA, jugB, pumpBox);
      }

      this.interiorDynamicGroup.add(resGroup);
      this.layoutPickables.push({ itemId: 'reservoir', obj: resGroup });
    }

    if (state.upgrades.smartHygrometer) {
      const rawHygroPl = spec.placements.hygro;
      const hygroPl = this.validateInteriorPlacement(state, 'hygro', rawHygroPl).valid
        ? rawHygroPl
        : spec.defaults.hygro;
      const hygro = new THREE.Group();
      hygro.position.set(hygroPl.x, 0, hygroPl.z);
      hygro.rotation.y = -hygroPl.rot * (Math.PI / 2);
      hygro.userData.layoutItemId = 'hygro';
      this.interiorColliders.push(
        this.rotateLocalBox(spec.footprintOf.hygro, hygroPl.x, hygroPl.z, hygroPl.rot)
      );
      const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.05, 10), trimDarkMat);
      standBase.position.y = 0.025;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.42, 8), conduitMat);
      pole.position.y = 0.73;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.34, 0.07),
        new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.5 })
      );
      frame.position.set(0, 1.48, 0);
      const ledPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.24),
        new THREE.MeshBasicMaterial({ color: '#10b981' })
      );
      ledPanel.position.set(0, 1.48, 0.038);
      hygro.add(standBase, pole, frame, ledPanel);
      this.interiorDynamicGroup.add(hygro);
      this.layoutPickables.push({ itemId: 'hygro', obj: hygro });
    }

    // Processing Bench (movable & rotatable)
    const rawBenchPl = spec.placements.bench;
    const benchPl = this.validateInteriorPlacement(state, 'bench', rawBenchPl).valid
      ? rawBenchPl
      : spec.defaults.bench;
    const px = benchPl.x;
    const pz = benchPl.z;
    this.benchPos = { x: px, z: pz };
    this.interiorColliders.push(
      this.rotateLocalBox(spec.footprintOf.bench, px, pz, benchPl.rot)
    );

    const benchGroup = new THREE.Group();
    benchGroup.position.set(px, 0, pz);
    benchGroup.rotation.y = -benchPl.rot * (Math.PI / 2);
    benchGroup.userData.interact = {
      type: 'processing',
      id: 'bench',
      x: px,
      z: pz,
      reach: 2.5,
    } as InteractMeta;
    benchGroup.userData.layoutItemId = 'bench';

    const benchTop = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.1, 1.0),
      new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.76 })
    );
    benchTop.position.y = 0.85;
    const lowerShelf = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.06, 0.84),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 })
    );
    lowerShelf.position.y = 0.24;
    benchGroup.add(benchTop, lowerShelf);

    const steelMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.7 });
    for (const lx of [-1.1, 1.1]) {
      for (const lz of [-0.4, 0.4]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), steelMat);
        leg.position.set(lx, 0.425, lz);
        benchGroup.add(leg);
      }
    }

    const rackPostL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), steelMat);
    rackPostL.position.set(-1.05, 1.32, -0.32);
    const rackPostR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), steelMat);
    rackPostR.position.set(1.05, 1.32, -0.32);
    const rackBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.15, 6), steelMat);
    rackBar.rotation.z = Math.PI / 2;
    rackBar.position.set(0, 1.72, -0.32);
    const pegboard = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.55, 0.04), trimDarkMat);
    pegboard.position.set(0, 1.24, -0.36);
    benchGroup.add(rackPostL, rackPostR, rackBar, pegboard);

    if (state.processingBatches.length > 0 || state.inventory.wetBudGrams > 0) {
      for (let i = -0.8; i <= 0.4; i += 0.3) {
        const bud = new THREE.Mesh(
          new THREE.ConeGeometry(0.09, 0.28, 5),
          new THREE.MeshStandardMaterial({ color: '#4ade80', flatShading: true })
        );
        bud.rotation.x = Math.PI;
        bud.position.set(i, 1.54, -0.32);
        benchGroup.add(bud);
        this.dryingBuds.push(bud);
      }
    }

    if (state.upgrades.curingJars) {
      for (let j = 0; j < 2; j++) {
        const jar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8),
          new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.25, metalness: 0.2 })
        );
        jar.position.set(-0.85 + j * 0.24, 1.01, 0.22);
        const lid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.085, 0.04, 8),
          new THREE.MeshStandardMaterial({ color: '#10b981', metalness: 0.4 })
        );
        lid.position.set(-0.85 + j * 0.24, 1.14, 0.22);
        benchGroup.add(jar, lid);
      }
    }
    if (state.upgrades.rosinPress) {
      const pressBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.3), steelMat);
      pressBase.position.set(0.05, 1.09, 0.16);
      const heatPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.05, 0.24),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.8 })
      );
      heatPlate.position.set(0.05, 1.12, 0.16);
      benchGroup.add(pressBase, heatPlate);
    }
    if (state.upgrades.infusionKitchen) {
      const kettle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.26, 8),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.25 })
      );
      kettle.position.set(0.75, 1.03, 0.16);
      benchGroup.add(kettle);
    }

    const benchHit = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 1.8, 1.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    benchHit.position.y = 0.9;
    benchGroup.add(benchHit);
    this.interiorDynamicGroup.add(benchGroup);
    this.interiorInteractables.push(benchGroup);
    this.layoutPickables.push({ itemId: 'bench', obj: benchGroup });

    // Office Desk & CRT PC (movable & rotatable with rotated colliders)
    const rawDeskPl = spec.placements.desk;
    const deskPl = this.validateInteriorPlacement(state, 'desk', rawDeskPl).valid
      ? rawDeskPl
      : spec.defaults.desk;
    const ox = deskPl.x;
    const oz = deskPl.z;
    this.deskPos = { x: ox, z: oz };
    this.interiorOfficeLight.position.set(ox, 3.2, oz);
    this.interiorOfficeLight.intensity = 1.65;
    const crateRelX = spec.crateRelX;
    this.interiorColliders.push(
      this.rotateLocalBox({ minX: -0.88, maxX: 0.88, minZ: -0.48, maxZ: 0.48 }, ox, oz, deskPl.rot),
      this.rotateLocalBox({ minX: -0.34, maxX: 0.18, minZ: 0.44, maxZ: 0.9 }, ox, oz, deskPl.rot),
      this.rotateLocalBox(
        { minX: crateRelX - 0.3, maxX: crateRelX + 0.3, minZ: -0.4, maxZ: 0.2 },
        ox,
        oz,
        deskPl.rot
      )
    );

    const deskGroup = new THREE.Group();
    deskGroup.position.set(ox, 0, oz);
    deskGroup.rotation.y = -deskPl.rot * (Math.PI / 2);
    deskGroup.userData.interact = {
      type: 'office_pc',
      id: 'pc',
      x: ox,
      z: oz,
      reach: 2.35,
    } as InteractMeta;
    deskGroup.userData.layoutItemId = 'desk';
    const deskTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.64, 0.08, 0.86),
      new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.65 })
    );
    deskTop.position.y = 0.78;
    const drawerPed = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.72, 0.72),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 })
    );
    drawerPed.position.set(0.56, 0.36, 0);
    deskGroup.add(deskTop, drawerPed);
    for (const dx of [-0.68]) {
      for (const dz of [-0.32, 0.32]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.08), steelMat);
        leg.position.set(dx, 0.38, dz);
        deskGroup.add(leg);
      }
    }
    const crt = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.45, 0.45),
      new THREE.MeshStandardMaterial({ color: '#94a3b8' })
    );
    crt.position.set(-0.1, 1.05, -0.08);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.44, 0.34),
      new THREE.MeshBasicMaterial({ map: this.textures.crtScreen })
    );
    screen.position.set(-0.1, 1.06, 0.155);
    const keyboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.03, 0.16),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0' })
    );
    keyboard.position.set(-0.1, 0.83, 0.24);
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.46, 0.42),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.4 })
    );
    tower.position.set(0.45, 1.05, -0.04);
    const towerLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.12, 0.02),
      new THREE.MeshBasicMaterial({ color: '#22c55e' })
    );
    towerLed.position.set(0.45, 1.15, 0.175);
    const deskLampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.12, 8),
      new THREE.MeshBasicMaterial({ color: '#fef3c7' })
    );
    deskLampShade.position.set(-0.62, 1.15, -0.18);
    const deskLampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 6), steelMat);
    deskLampStem.position.set(-0.62, 0.96, -0.18);
    const deskHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.5, 1.0),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    deskHit.position.y = 0.75;
    const chairSeat = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.08, 0.46),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 })
    );
    chairSeat.position.set(-0.08, 0.48, 0.65);
    const chairBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.52, 0.08),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 })
    );
    chairBack.position.set(-0.08, 0.76, 0.85);
    const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.44, 6), steelMat);
    chairStem.position.set(-0.08, 0.24, 0.65);
    const supplyCrate = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.45, 0.52),
      new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.85 })
    );
    supplyCrate.position.set(crateRelX, 0.225, -0.1);
    deskGroup.add(
      crt,
      screen,
      keyboard,
      tower,
      towerLed,
      deskLampShade,
      deskLampStem,
      deskHit,
      chairSeat,
      chairBack,
      chairStem,
      supplyCrate
    );
    this.interiorDynamicGroup.add(deskGroup);
    this.interiorInteractables.push(deskGroup);
    this.layoutPickables.push({ itemId: 'desk', obj: deskGroup });
    this.interiorDynamicGroup.add(this.layoutVisualGroup);
    this.refreshLayoutOverlayVisuals();

    // Crew NPCs inside room
    const empColors = ['#2563eb', '#059669', '#d97706', '#7c3aed'];
    state.employees.forEach((emp, i) => {
      const isFemale = emp.defId === 'emp_elena' || emp.defId === 'emp_naya' || i % 2 === 1;
      const empRig = buildCharacterRig(
        {
          gender: isFemale ? 'female' : 'male',
          skinTone: isFemale ? (emp.defId === 'emp_naya' ? '#84502e' : '#eab68d') : '#d4996a',
          hairOrHat: isFemale ? (emp.defId === 'emp_elena' ? 'ponytail' : 'bob_cut') : i % 2 === 0 ? 'beanie' : 'cap',
          hairColor: isFemale && emp.defId === 'emp_elena' ? '#3f2a1d' : '#0f172a',
          eyeStyle: 'chill',
          facialHair: isFemale ? 'none' : i === 0 ? 'stubble' : 'none',
          glasses: 'none',
          outfitColor: empColors[i % empColors.length],
        },
        { withBackpack: false, withLocatorRing: false }
      );
      const prev = prevStaff[i];
      const startX = prev ? prev.x : -w * 0.36 + i * 0.9;
      const startZ = prev ? prev.z : -d * 0.34;
      empRig.group.position.set(startX, 0, startZ);
      empRig.group.rotation.y = prev ? prev.yaw : 0;
      this.interiorDynamicGroup.add(empRig.group);
      this.staffRuntimes.push({
        rig: empRig,
        x: startX,
        z: startZ,
        yaw: prev ? prev.yaw : 0,
        walkPhase: prev ? prev.walkPhase : i * 1.3,
        targetX: prev ? prev.targetX : startX,
        targetZ: prev ? prev.targetZ : startZ,
        lookAtX: prev ? prev.lookAtX : startX,
        lookAtZ: prev ? prev.lookAtZ : startZ + 1,
        patrolTimer: prev ? prev.patrolTimer : i * 1.4,
      });
      void emp;
    });

    if (this.activeZone === 'interior') {
      const safeP = resolveCircleCollisions(
        this.playerX,
        this.playerZ,
        0.34,
        this.interiorColliders,
        this.interiorBounds
      );
      this.playerX = safeP.x;
      this.playerZ = safeP.z;
    }
  }

  private syncStaffTargets(state: GameState) {
    if (this.staffRuntimes.length === 0) return;
    for (let i = 0; i < this.staffRuntimes.length; i++) {
      const rt = this.staffRuntimes[i];
      const emp = state.employees[i];
      if (!emp) continue;
      if (emp.assignedBayIndex === -1) {
        const rawX = this.benchPos.x - 0.55 + (i % 2) * 0.75;
        const rawZ = this.benchPos.z + 1.05;
        const safe = resolveCircleCollisions(
          rawX,
          rawZ,
          0.28,
          this.interiorColliders,
          this.interiorBounds
        );
        rt.targetX = safe.x;
        rt.targetZ = safe.z;
        rt.lookAtX = this.benchPos.x;
        rt.lookAtZ = this.benchPos.z;
      } else if (
        typeof emp.assignedBayIndex === 'number' &&
        this.slotPositions[emp.assignedBayIndex]
      ) {
        const sp = this.slotPositions[emp.assignedBayIndex];
        const side = i % 2 === 0 ? -0.78 : 0.78;
        const rawX = sp.x + side;
        const rawZ = sp.z + 0.65;
        const safe = resolveCircleCollisions(
          rawX,
          rawZ,
          0.28,
          this.interiorColliders,
          this.interiorBounds
        );
        rt.targetX = safe.x;
        rt.targetZ = safe.z;
        rt.lookAtX = sp.x;
        rt.lookAtZ = sp.z;
      }
    }
  }

  private buildFanLeaf(
    leafMat: THREE.Material,
    scale: number,
    droop: number,
    isJuvenile = false
  ): THREE.Group {
    const leafGroup = new THREE.Group();
    const angles = isJuvenile ? [-0.62, 0, 0.62] : [-1.18, -0.58, 0, 0.58, 1.18];
    const bladeScales = isJuvenile ? [0.62, 0.9, 0.62] : [0.52, 0.8, 1.0, 0.8, 0.52];

    for (let i = 0; i < angles.length; i++) {
      const blade = new THREE.Mesh(this.plantGeos.leaflet, leafMat);
      blade.rotation.y = angles[i];
      blade.rotation.x = droop + Math.abs(angles[i]) * 0.07;
      blade.scale.setScalar(scale * bladeScales[i]);
      leafGroup.add(blade);
    }
    return leafGroup;
  }

  private populateGrowBayGroup(
    g: THREE.Group,
    slot: GrowSlot,
    hasAutoWater: boolean
  ): THREE.Object3D | null {
    const geos = this.plantGeos;

    const shadowPlane = new THREE.Mesh(
      geos.shadowPlane,
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.015;
    g.add(shadowPlane);

    // Galvanized steel drip-table stand raising the bay off concrete
    const standMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.65, roughness: 0.42 });
    const standRim = new THREE.Mesh(geos.standRim, standMat);
    standRim.position.y = 0.14;
    g.add(standRim);
    for (const sx of [-0.36, 0.36]) {
      for (const sz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(geos.standLeg, standMat);
        leg.position.set(sx, 0.07, sz);
        g.add(leg);
      }
    }

    const tray = new THREE.Mesh(
      geos.tray,
      new THREE.MeshStandardMaterial({
        color: slot.stage === 'ready' ? '#14532d' : '#272c35',
        roughness: 0.85,
      })
    );
    tray.position.y = 0.18;
    g.add(tray);

    const hitBox = new THREE.Mesh(
      geos.hitBox,
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.72;
    g.add(hitBox);

    if (slot.stage === 'empty') {
      const ring = new THREE.Mesh(
        geos.emptyRing,
        new THREE.MeshBasicMaterial({ color: '#475569', side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.21;
      g.add(ring);
      return null;
    }

    const potMat = new THREE.MeshStandardMaterial({
      map: this.textures.terracottaPot,
      roughness: 0.78,
      flatShading: true,
    });
    const saucer = new THREE.Mesh(
      geos.saucer,
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 })
    );
    saucer.position.y = 0.22;
    const potBody = new THREE.Mesh(geos.potBody, potMat);
    potBody.position.y = 0.39;
    const potRim = new THREE.Mesh(geos.potRim, potMat);
    potRim.position.y = 0.55;
    g.add(saucer, potBody, potRim);

    if (slot.stage === 'pot') return null;

    const isWet = slot.water > 20 || hasAutoWater;
    const soil = new THREE.Mesh(
      geos.soil,
      new THREE.MeshStandardMaterial({
        map: isWet ? this.textures.soilWet : this.textures.soilDry,
        roughness: 0.95,
      })
    );
    soil.position.y = 0.56;
    g.add(soil);

    if (hasAutoWater) {
      const dripStake = new THREE.Mesh(
        geos.dripStake,
        new THREE.MeshStandardMaterial({ color: '#0ea5e9' })
      );
      dripStake.position.set(0.18, 0.64, 0.14);
      const dripRing = new THREE.Mesh(
        geos.dripRing,
        new THREE.MeshStandardMaterial({ color: '#0284c7' })
      );
      dripRing.rotation.x = Math.PI / 2;
      dripRing.position.y = 0.59;
      g.add(dripStake, dripRing);
    }

    if (slot.stage === 'soil') return null;

    const strain = slot.strainId ? STRAINS[slot.strainId] : STRAINS.northern_brick;
    const isDry = slot.water < 15 && !hasAutoWater;
    const leafMat = new THREE.MeshStandardMaterial({
      map: this.textures.leafPixel,
      color: isDry ? '#a3a352' : strain.colorHex,
      roughness: 0.62,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      color: '#3f6212',
      roughness: 0.85,
      flatShading: true,
    });

    const plant = new THREE.Group();
    plant.position.y = 0.57;

    const stem = new THREE.Mesh(geos.stem, stemMat);
    stem.position.y = 0.44;
    plant.add(stem);

    if (slot.stage === 'seedling') {
      for (const side of [-1, 1]) {
        const coty = new THREE.Mesh(geos.cotyledon, leafMat);
        coty.position.set(side * 0.055, 0.24, 0);
        coty.scale.set(1.35, 0.35, 0.72);
        plant.add(coty);
      }
      for (let k = 0; k < 2; k++) {
        const angle = k * Math.PI + 0.5;
        const leaf = this.buildFanLeaf(leafMat, 0.65, 0.14, true);
        leaf.position.set(0, 0.44, 0);
        leaf.rotation.y = angle;
        plant.add(leaf);
      }
      g.add(plant);
      return plant;
    }

    const tiers = slot.stage === 'veg' ? 3 : 4;
    for (let t = 0; t < tiers; t++) {
      const y = 0.22 + t * 0.185;
      const tierScale = 1.15 - t * 0.16;
      const branchCount = t === tiers - 1 ? 3 : 2;
      for (let k = 0; k < branchCount; k++) {
        const angle = t * 1.15 + (k * Math.PI * 2) / branchCount;
        const nodeGroup = new THREE.Group();
        nodeGroup.position.set(0, y, 0);
        nodeGroup.rotation.y = angle;

        const branch = new THREE.Mesh(geos.branch, stemMat);
        branch.rotation.x = 0.85;
        branch.position.set(0, 0.06, 0.085);
        branch.scale.setScalar(0.85 - t * 0.1);
        nodeGroup.add(branch);

        const fan = this.buildFanLeaf(leafMat, tierScale, 0.18 + t * 0.03, false);
        fan.position.set(0, 0.125, 0.16);
        nodeGroup.add(fan);

        plant.add(nodeGroup);
      }
    }

    for (let c = 0; c < 3; c++) {
      const crownLeaf = this.buildFanLeaf(leafMat, 0.68, 0.08, false);
      crownLeaf.position.set(0, 0.82, 0);
      crownLeaf.rotation.y = (c * Math.PI * 2) / 3 + 0.35;
      plant.add(crownLeaf);
    }

    if (slot.stage === 'flowering' || slot.stage === 'ready') {
      const isReady = slot.stage === 'ready';
      const budMat = new THREE.MeshStandardMaterial({
        color: isReady ? '#bef264' : '#65a30d',
        emissive: isReady ? '#3f6212' : '#000000',
        emissiveIntensity: isReady ? 0.35 : 0,
        roughness: 0.55,
        flatShading: true,
      });
      const pistilMat = new THREE.MeshStandardMaterial({
        color: '#f97316',
        emissive: '#9a3412',
        emissiveIntensity: isReady ? 0.45 : 0.2,
        roughness: 0.7,
        flatShading: true,
      });

      const baseCalyx = new THREE.Mesh(geos.colaNode, budMat);
      baseCalyx.position.y = 0.88;
      const topCola = new THREE.Mesh(geos.colaCone, budMat);
      topCola.position.y = 1.01;
      const topPistil = new THREE.Mesh(geos.pistilCluster, pistilMat);
      topPistil.position.set(0.03, 0.96, 0.03);
      plant.add(baseCalyx, topCola, topPistil);

      if (isReady) {
        const frostMat = new THREE.MeshStandardMaterial({
          color: '#f8fafc',
          emissive: '#fef08a',
          emissiveIntensity: 0.25,
          roughness: 0.35,
          flatShading: true,
          transparent: true,
          opacity: 0.8,
        });
        const frost = new THREE.Mesh(geos.frostTip, frostMat);
        frost.position.y = 1.08;
        plant.add(frost);
      }

      for (let c = 0; c < 4; c++) {
        const a = (c * Math.PI * 2) / 4 + 0.45;
        const yPos = c % 2 === 0 ? 0.62 : 0.73;
        const rDist = c % 2 === 0 ? 0.16 : 0.125;
        const sideCola = new THREE.Mesh(geos.sideCola, budMat);
        sideCola.position.set(Math.cos(a) * rDist, yPos, Math.sin(a) * rDist);
        const pistil = new THREE.Mesh(geos.pistilCluster, pistilMat);
        pistil.position.set(
          Math.cos(a) * (rDist + 0.025),
          yPos + 0.035,
          Math.sin(a) * (rDist + 0.025)
        );
        pistil.scale.setScalar(0.68);
        plant.add(sideCola, pistil);
      }
    }

    g.add(plant);
    return plant;
  }

  private getContinuousPlantScale(slot: GrowSlot): number {
    if (slot.stage === 'seedling') {
      return 0.32 + (Math.min(slot.growth, 25) / 25) * 0.2;
    }
    if (slot.stage === 'veg') {
      return 0.52 + (Math.max(0, Math.min(slot.growth, 65) - 25) / 40) * 0.34;
    }
    if (slot.stage === 'flowering') {
      return 0.86 + (Math.max(0, Math.min(slot.growth, 100) - 65) / 35) * 0.24;
    }
    return 1.12;
  }

  private syncGrowBays(state: GameState) {
    const hasAutoWater = state.upgrades.irrigation !== 'manual';
    const slots = state.growSlots;
    for (let i = 0; i < this.growBayRuntimes.length; i++) {
      const runtime = this.growBayRuntimes[i];
      const slot = slots[i];
      if (!slot) continue;

      const baySig = `${slot.stage}:${slot.strainId || ''}:${slot.water > 20 ? 1 : 0}:${hasAutoWater ? 1 : 0}`;
      if (runtime.sig !== baySig) {
        runtime.sig = baySig;
        runtime.stage = slot.stage;
        this.disposeMaterialsOnly(runtime.group);
        runtime.plantObj = this.populateGrowBayGroup(runtime.group, slot, hasAutoWater);
      }

      if (runtime.plantObj) {
        runtime.plantObj.scale.setScalar(this.getContinuousPlantScale(slot));
      }
    }
  }

  public syncState(state: GameState) {
    const prevZone = this.activeZone;
    this.latestState = state;
    this.activeZone = state.activeZone;

    if (prevZone !== this.activeZone) {
      if (this.activeZone === 'city') {
        this.playerX = state.cityPos.x;
        this.playerZ = state.cityPos.z;
        this.playerY = state.cityY ?? getCityGroundElevation(this.playerX, this.playerZ, 0.09);
        this.cameraYaw = Math.PI;
      } else if (this.activeZone === 'venue') {
        this.playerX = state.venuePos?.x ?? 0;
        this.playerZ = state.venuePos?.z ?? 2.4;
        this.playerY = 0;
        this.cameraYaw = 0;
      } else {
        this.playerX = state.interiorPos.x;
        this.playerZ = state.interiorPos.z;
        this.playerY = 0;
        this.cameraYaw = 0;
      }
      this.velX = 0;
      this.velZ = 0;
      this.playerVelY = 0;
      this.isGrounded = true;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.playerGroup.position.set(this.playerX, this.playerY, this.playerZ);
      this.cameraPitch = -0.04;
      this.applyZoneVisibility();
      this.snapCamera();
      this.copSuspicion = 0;
      this.bustFired = false;
      if (this.activeZone !== 'interior' && this.interiorLayoutMode) {
        this.setInteriorLayoutMode(false);
      }
    }

    // Highlight ALL unlocked grow property doorways green, activeSiteId slightly larger, unleased amber
    this.facilityPortalsMeshes.forEach((ring, propId) => {
      const siteUnlocked = Boolean(state.sites?.[propId]?.unlocked);
      const isFocused = propId === state.activeSiteId;
      this.updateHaloAppearance(
        ring,
        siteUnlocked ? '#22c55e' : '#f59e0b',
        siteUnlocked ? (isFocused ? 1.18 : 1.02) : 0.86,
        true
      );
    });
    this.facilityPortalNeonMeshes.forEach((neon, propId) => {
      const siteUnlocked = Boolean(state.sites?.[propId]?.unlocked);
      const mat = neon.material as THREE.MeshBasicMaterial;
      mat.color.set(siteUnlocked ? '#22c55e' : '#f59e0b');
    });

    // Highlight unlocked distributors and keep Dante hidden until first batch is dried & trimmed
    const unlockedTierIdx = this.getHighestUnlockedIdx();
    const danteVisible = Boolean(state.story?.danteNotified);
    this.distNpcGroups.forEach((npcGroup, did) => {
      npcGroup.visible = did === 'dist_dante' ? danteVisible : true;
    });
    this.distRings.forEach((ring, did) => {
      const distDef = DISTRIBUTORS.find((d) => d.id === did);
      const unlocked = distDef
        ? FACILITY_ORDER.indexOf(distDef.tierRequired) <= unlockedTierIdx
        : false;
      this.haloEnabledFlags.set(ring, unlocked && (did === 'dist_dante' ? danteVisible : true));
    });

    if (!state.raid.active && !state.isArrested && this.bustFired) {
      this.bustFired = false;
      this.copSuspicion = 0;
    }

    this.updatePlayerAppearance(state.appearance, state.equippedWeaponId);
    if (state.story?.pendingClinicNotice || this.activeZone !== 'city') {
      this.clearProjectilesOnly();
      if (state.story?.pendingClinicNotice) {
        this.clearHitmen();
      }
    }
    this.syncCityCivic(state);
    this.syncCitizensFromState(state);
    this.rebuildInterior(state);
    this.syncGrowBays(state);
    this.syncStaffTargets(state);
    this.rebuildVenue(state);
  }

  public resetSuspicionAfterBribe(graceSeconds = 15) {
    this.copSuspicion = 0;
    this.bustFired = false;
    this.patrolImmunityTimer = Math.max(this.patrolImmunityTimer, graceSeconds);
  }

  public setWaypoint(wp: MapWaypoint | null) {
    if (!this.waypointGroup) return;
    if (!wp) {
      this.waypointGroup.visible = false;
      return;
    }
    this.waypointGroup.visible = true;
    const matchingBizSpot = CITY_BUSINESS_SPOTS.find(
      (s) => s.y !== undefined && Math.hypot(wp.x - s.x, wp.z - s.z) < 0.85
    );
    const wpY = matchingBizSpot?.y ?? getCityGroundElevation(wp.x, wp.z, 0.09);
    this.waypointGroup.position.set(wp.x, wpY, wp.z);
    const col = wp.color || '#10b981';
    this.waypointBeamMat.color.set(col);
    (this.waypointRing.material as THREE.MeshBasicMaterial).color.set(col);
  }

  public teleportPlayer(zone: WorldZone, x: number, z: number, facingYaw?: number, y?: number) {
    this.activeZone = zone;
    this.playerX = x;
    this.playerZ = z;
    this.playerY = zone === 'city' ? (y ?? getCityGroundElevation(x, z, 0.09)) : 0;
    this.velX = 0;
    this.velZ = 0;
    this.playerVelY = 0;
    this.isGrounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.playerGroup.position.set(x, this.playerY, z);
    if (facingYaw !== undefined) {
      this.cameraYaw = facingYaw;
    } else {
      this.cameraYaw = zone === 'city' ? Math.PI : 0;
    }
    this.cameraPitch = -0.04;
    this.applyZoneVisibility();
    this.snapCamera();
  }

  private applyZoneVisibility() {
    const showCity = this.activeZone === 'city' || this.introFlyoverActive;
    this.cityGroup.visible = showCity;
    this.interiorGroup.visible = !this.introFlyoverActive && this.activeZone === 'interior';
    this.venueGroup.visible = !this.introFlyoverActive && this.activeZone === 'venue';
    this.citySun.visible = showCity;
    this.rimLight.visible = showCity;
    this.growLight.visible = !this.introFlyoverActive && this.activeZone === 'interior';
    this.interiorOfficeLight.visible = !this.introFlyoverActive && this.activeZone === 'interior';
    this.playerGroup.visible =
      this.titleOrbit || (!this.introFlyoverActive && this.settings.cameraMode === 'third');
    if (!showCity) {
      this.scene.background = this.colorA.set('#0b0e14');
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.set('#0b0e14');
        this.scene.fog.density = 0.0025;
      }
      this.hemiLight.color.set('#cbd5e1');
      this.hemiLight.groundColor.set('#1e293b');
      this.hemiLight.intensity = this.activeZone === 'interior' ? 0.68 : 0.36;
    }
  }

  public exitPointerLock() {
    if (document.pointerLockElement === this.renderer.domElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore exitPointerLock errors in restricted environments
      }
    }
    this.isPointerLocked = false;
  }

  public clearInputs() {
    this.heldKeys.clear();
    this.virtualInput = { x: 0, z: 0 };
    this.velX = 0;
    this.velZ = 0;
    this.playerVelY = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.touchSprintActive = false;
    this.isDraggingCamera = false;
    this.isRightMouseAiming = false;
    this.mobileAimHeld = false;
    this.aimHoldTimer = 0;
    this.pointerDownButton = -1;
    this.activeLookPointerId = null;
    this.dragDistance = 0;
  }

  public setInputDisabled(disabled: boolean) {
    this.inputDisabled = disabled;
    if (disabled) {
      this.exitPointerLock();
      this.clearInputs();
      this.hoveredInteract = null;
      this.renderer.domElement.style.cursor = 'default';
    }
  }

  public setTitleOrbit(enabled: boolean) {
    const wasCinematic = this.isCinematicCamera;
    this.titleOrbit = enabled;
    this.applyZoneVisibility();
    if (enabled) {
      this.exitPointerLock();
    } else if (wasCinematic && !this.isCinematicCamera) {
      this.cameraYaw = this.activeZone === 'interior' ? 0 : Math.PI - 0.12;
      this.cameraPitch = -0.04;
      this.snapCamera();
    }
  }

  public setIntroFlyover(active: boolean) {
    const wasCinematic = this.isCinematicCamera;
    this.introFlyoverActive = active;
    if (active) {
      this.introFlyoverTime = 0;
      this.introTargetU = null;
      this.introSmoothedU = 0;
      this.exitPointerLock();
      this.clearInputs();
      this.hoveredInteract = null;
      this.applyZoneVisibility();
      this.updateDayNightAtmosphere(this.latestState.dayProgress);
      this.snapCamera();
    } else {
      this.introTargetU = null;
      this.applyZoneVisibility();
      if (wasCinematic && !this.isCinematicCamera) {
        this.cameraYaw = this.activeZone === 'interior' ? 0 : Math.PI - 0.12;
        this.cameraPitch = -0.04;
        this.snapCamera();
      }
    }
  }

  public setIntroFlyoverDuration(sec: number) {
    if (Number.isFinite(sec) && sec > 5) {
      this.introFlyoverDuration = sec;
    }
  }

  public setIntroFlyoverProgress(u: number | null) {
    this.introTargetU = u === null || !Number.isFinite(u) ? null : THREE.MathUtils.clamp(u, 0, 1);
  }

  public updateSettings(next: GameSettings) {
    const modeChanged = this.settings.cameraMode !== next.cameraMode;
    this.settings = { ...next };
    this.playerGroup.visible =
      this.titleOrbit || (!this.introFlyoverActive && this.settings.cameraMode === 'third');
    if (modeChanged && !this.isCinematicCamera) {
      this.headBobOffset = 0;
      this.snapCamera();
    }
  }

  private isPointInsideColliders(x: number, z: number, pad = 0.25): boolean {
    const bounds =
      this.activeZone === 'city'
        ? CITY_BOUNDS
        : this.activeZone === 'venue'
        ? this.venueBounds
        : this.interiorBounds;
    if (
      x < bounds.minX + pad ||
      x > bounds.maxX - pad ||
      z < bounds.minZ + pad ||
      z > bounds.maxZ - pad
    ) {
      return true;
    }
    const boxes =
      this.activeZone === 'city'
        ? getActiveCityColliders(this.playerY, true, this.latestState)
        : this.activeZone === 'venue'
        ? this.venueColliders
        : this.interiorColliders;
    for (const b of boxes) {
      if (
        x > b.minX - pad &&
        x < b.maxX + pad &&
        z > b.minZ - pad &&
        z < b.maxZ + pad
      ) {
        return true;
      }
    }
    return false;
  }

  private applyPlayCamera(dt = 0.016, immediate = false) {
    if (this.settings.cameraMode === 'third') {
      const groundY = this.activeZone === 'city' ? this.playerY : 0;
      const pivotY = groundY + 1.46;
      const pitch = THREE.MathUtils.clamp(this.cameraPitch, -0.72, 0.38);
      const cosP = Math.cos(pitch);
      const fwdX = -Math.sin(this.cameraYaw) * cosP;
      const fwdY = Math.sin(pitch);
      const fwdZ = -Math.cos(this.cameraYaw) * cosP;
      const rightX = Math.cos(this.cameraYaw);
      const rightZ = -Math.sin(this.cameraYaw);

      const shoulderOffset = this.activeZone === 'city' ? 0.48 : 0.28;
      let pivotX = this.playerX + rightX * shoulderOffset;
      let pivotZ = this.playerZ + rightZ * shoulderOffset;

      if (this.activeZone !== 'city') {
        const bounds = this.activeZone === 'venue' ? this.venueBounds : this.interiorBounds;
        pivotX = THREE.MathUtils.clamp(pivotX, bounds.minX + 0.16, bounds.maxX - 0.16);
        pivotZ = THREE.MathUtils.clamp(pivotZ, bounds.minZ + 0.16, bounds.maxZ - 0.16);
      }

      const maxDist = this.activeZone === 'city' ? 3.6 : 2.15;
      let safeDist = 0.28;
      const steps = 12;
      for (let i = 1; i <= steps; i++) {
        const d = (maxDist * i) / steps;
        const testX = pivotX - fwdX * d;
        const testZ = pivotZ - fwdZ * d;
        if (this.isPointInsideColliders(testX, testZ, 0.26)) {
          break;
        }
        safeDist = d;
      }

      if (immediate) {
        this.camCurrentDist = safeDist;
      } else {
        const distSmooth = safeDist < this.camCurrentDist ? 18 : 7.5;
        this.camCurrentDist = THREE.MathUtils.damp(this.camCurrentDist, safeDist, distSmooth, dt);
      }

      let targetCamX = pivotX - fwdX * this.camCurrentDist;
      let targetCamY = Math.max(groundY + 0.42, pivotY - fwdY * this.camCurrentDist);
      let targetCamZ = pivotZ - fwdZ * this.camCurrentDist;

      if (this.activeZone !== 'city') {
        const bounds = this.activeZone === 'venue' ? this.venueBounds : this.interiorBounds;
        targetCamX = THREE.MathUtils.clamp(targetCamX, bounds.minX + 0.2, bounds.maxX - 0.2);
        targetCamZ = THREE.MathUtils.clamp(targetCamZ, bounds.minZ + 0.2, bounds.maxZ - 0.2);
        targetCamY = THREE.MathUtils.clamp(targetCamY, groundY + 0.42, 3.4);
      }

      const targetLookX = pivotX + fwdX * 12;
      const targetLookY = pivotY + fwdY * 12;
      const targetLookZ = pivotZ + fwdZ * 12;

      if (immediate) {
        this.camPosX = targetCamX;
        this.camPosY = targetCamY;
        this.camPosZ = targetCamZ;
        this.camLookX = targetLookX;
        this.camLookY = targetLookY;
        this.camLookZ = targetLookZ;
      } else {
        this.camPosX = THREE.MathUtils.damp(this.camPosX, targetCamX, 16, dt);
        this.camPosY = THREE.MathUtils.damp(this.camPosY, targetCamY, 16, dt);
        this.camPosZ = THREE.MathUtils.damp(this.camPosZ, targetCamZ, 16, dt);
        this.camLookX = THREE.MathUtils.damp(this.camLookX, targetLookX, 22, dt);
        this.camLookY = THREE.MathUtils.damp(this.camLookY, targetLookY, 22, dt);
        this.camLookZ = THREE.MathUtils.damp(this.camLookZ, targetLookZ, 22, dt);
      }

      this.camera.position.set(this.camPosX, this.camPosY, this.camPosZ);
      this.camera.lookAt(this.camLookX, this.camLookY, this.camLookZ);
      return;
    }

    const eyeY = (this.activeZone === 'city' ? this.playerY : 0) + 1.62 + this.headBobOffset;
    this.camera.position.set(this.playerX, eyeY, this.playerZ);
    this.camera.rotation.set(this.cameraPitch, this.cameraYaw, 0, 'YXZ');
  }

  private snapCamera() {
    if (this.introFlyoverActive) {
      const u =
        this.introTargetU !== null
          ? (this.introSmoothedU = this.introTargetU)
          : (this.introSmoothedU = THREE.MathUtils.clamp(
              this.introFlyoverTime / this.introFlyoverDuration,
              0,
              1
            ));
      this.camera.position.copy(this.introCamCurve.getPointAt(u));
      this.tempVec.copy(this.introLookCurve.getPointAt(u));
      this.camera.lookAt(this.tempVec);
      return;
    }
    if (this.titleOrbit) {
      this.camera.position.set(-18, 18.5, 28);
      this.camera.lookAt(-6, 1.4, 2);
      return;
    }
    this.applyPlayCamera(0.016, true);
  }

  public setVirtualInput(x: number, z: number) {
    this.virtualInput.x = x;
    this.virtualInput.z = z;
  }

  public setTouchSprint(active: boolean) {
    this.touchSprintActive = active;
  }

  public triggerCurrentPrompt() {
    if (this.inputDisabled) return;
    if (this.currentPrompt) {
      if (this.currentPrompt.inReach === false) {
        ps1Audio.playError();
        this.callbacks.onOutOfReachHint?.(
          `Walk closer (${(this.currentPrompt.distanceMeters ?? 2).toFixed(1)}m) to interact.`
        );
        return;
      }
      this.callbacks.onTriggerPrompt(this.currentPrompt);
    }
  }

  private updateHoverTarget() {
    if (this.inputDisabled || this.isCinematicCamera) {
      this.hoveredInteract = null;
      return;
    }
    if (!this.isPointerLocked && !this.hasPointerHover) {
      this.hoveredInteract = null;
      return;
    }
    if (this.isPointerLocked) {
      this.pointerNdc.set(0, 0);
    }
    this.hoverRaycaster.setFromCamera(this.pointerNdc, this.camera);
    const pool =
      this.activeZone === 'city'
        ? this.cityInteractables
        : this.activeZone === 'venue'
        ? this.venueInteractables
        : this.interiorInteractables;
    const hits = this.hoverRaycaster.intersectObjects(pool, true);

    let found: InteractMeta | null = null;
    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object;
      let meta: InteractMeta | undefined;
      while (cur) {
        if (cur.userData?.interact) {
          meta = cur.userData.interact as InteractMeta;
          break;
        }
        cur = cur.parent;
      }
      if (!meta) continue;
      found = meta;
      break;
    }

    const nextKey = found ? `${found.type}:${found.id}` : '';
    if (nextKey && nextKey !== this.lastHoveredKey) {
      ps1Audio.playHover();
    }
    this.lastHoveredKey = nextKey;
    this.hoveredInteract = found;
  }

  private getHighestUnlockedIdx(): number {
    let maxIdx = -1;
    if (this.latestState.sites) {
      Object.values(this.latestState.sites).forEach((site) => {
        if (site?.unlocked) {
          const idx = FACILITY_ORDER.indexOf(site.tierId);
          if (idx > maxIdx) maxIdx = idx;
        }
      });
    }
    return maxIdx;
  }

  private buildPromptFromMeta(meta: InteractMeta): NearbyPrompt | null {
    const dist = Math.hypot(this.playerX - meta.x, this.playerZ - meta.z);
    const sameFloor = meta.y === undefined || Math.abs(this.playerY - meta.y) <= 1.9;
    const inReach = sameFloor && dist <= meta.reach;

    if (meta.type === 'enter_facility') {
      const propId = (meta.propertyId || meta.id) as GrowPropertyId;
      const propDef = getGrowPropertyDef(propId);
      const unlocked = Boolean(this.latestState.sites?.[propId]?.unlocked);
      if (unlocked) {
        return {
          type: 'enter_facility',
          id: propId,
          actionText: `Enter ${propDef.name}`,
          subText: inReach
            ? `${propDef.kindLabel} · Step inside (${propDef.maxGrowSlots} bays)`
            : `Walk closer (${dist.toFixed(1)}m) to enter`,
          hovered: true,
          inReach,
          distanceMeters: dist,
        };
      }
      return {
        type: 'enter_facility',
        id: `lease_${propId}`,
        actionText: `Lease ${propDef.name} (${propDef.depositLTC.toFixed(2)} LTC)`,
        subText: inReach
          ? `FOR LEASE (${propDef.kindLabel}) · ${propDef.maxGrowSlots} bays · ${propDef.baseStealth}% Stealth`
          : `Walk closer (${dist.toFixed(1)}m) to inspect property`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'distributor') {
      const distId = String(meta.id);
      if (distId === 'dist_dante' && !this.latestState.story?.danteNotified) {
        return null;
      }
      const distDef = DISTRIBUTORS.find((x) => x.id === distId);
      if (!distDef) return null;
      const tierIdx = this.getHighestUnlockedIdx();
      const unlocked = FACILITY_ORDER.indexOf(distDef.tierRequired) <= tierIdx;
      const spot = DISTRIBUTOR_SPOTS.find((s) => s.distributorId === distId);
      if (distId === 'dist_dante' && !this.latestState.story?.danteMet) {
        return {
          type: 'distributor',
          id: `talk_${distDef.id}`,
          actionText: `Meet ${distDef.name} (First Harvest Intro)`,
          subText: inReach
            ? `${spot?.spotName || 'Foundry Gun Shop Alley'} · Shake hands & unlock Phone drops`
            : `Walk closer (${dist.toFixed(1)}m) to meet Dante beside the gun shop`,
          hovered: true,
          inReach,
          distanceMeters: dist,
        };
      }
      if (!unlocked) {
        const reqTier = FACILITY_TIERS[distDef.tierRequired];
        return {
          type: 'distributor',
          id: `talk_${distDef.id}`,
          actionText: `${distDef.name} (Requires ${reqTier.name})`,
          subText: inReach
            ? `Walk up to a ${reqTier.name} door (${reqTier.depositLTC.toFixed(1)} LTC) to lease on-site`
            : `Walk closer (${dist.toFixed(1)}m) for tier info`,
          hovered: true,
          inReach,
          distanceMeters: dist,
        };
      }
      const inv = this.latestState.inventory;
      const vaultUnits =
        inv.driedFlowerGrams + inv.curedFlowerGrams + inv.oilGrams + inv.ediblesUnits;
      const shiftInfo = getDistributorShiftInfo(distDef.id, this.latestState.dayProgress);
      const hasVaultStock = vaultUnits >= 0.5;
      return {
        type: 'distributor',
        id: `talk_${distDef.id}`,
        actionText: hasVaultStock
          ? `Sell Vault Stock to ${distDef.name}`
          : `Check In with ${distDef.name}`,
        subText: inReach
          ? `${spot?.spotName || 'Corner'} · ${shiftInfo.badgeLabel}${
              hasVaultStock ? ' · Instant Direct P2P Sales' : ' · Harvest & process stock indoors'
            }`
          : `Walk closer (${dist.toFixed(1)}m) to talk`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'arms_dealer') {
      return {
        type: 'arms_dealer',
        id: ARMS_DEALER_SPOT.id,
        actionText: `Browse ${ARMS_DEALER_SPOT.shopName}`,
        subText: inReach
          ? `${ARMS_DEALER_SPOT.dealerName} · Shotguns, Rifles, Marksman DMR & SAW`
          : `Walk closer (${dist.toFixed(1)}m) to deal with Vance`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'doctor_hash') {
      const openCount = this.latestState.doctorHash?.activeContracts?.length ?? 0;
      const done = this.latestState.doctorHash?.contractsCompleted ?? 0;
      return {
        type: 'doctor_hash',
        id: DOCTOR_HASH_SPOT.id,
        actionText: 'Speak with Doctor Hash (Mercy Clinic)',
        subText: inReach
          ? `${openCount} active medical contracts · ${done} fulfilled${
              this.latestState.doctorHash?.freeClinicUnlocked ? ' · Free Clinic Care Unlocked' : ''
            }`
          : `Walk closer (${dist.toFixed(1)}m) to check Mercy Clinic contracts`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'tasha_mining') {
      const tier = this.latestState.tashaMining?.tier ?? 0;
      const tierDef = TASHA_MINING_TIERS.find((t) => t.tier === tier);
      return {
        type: 'tasha_mining',
        id: TASHA_MINING_SPOT.id,
        actionText:
          tier > 0
            ? `Inspect Oak Co-Op Mining (Tier ${tier})`
            : 'Talk to Tasha (Oak & 4th LTC Co-Op)',
        subText: inReach
          ? tierDef
            ? `${tierDef.name} · +${tierDef.dailyPayoutLTC.toFixed(2)} LTC/day passive hash · Roof rigs on Foundry Press`
            : 'Fund community Litecoin hash rigs for passive daily LTC & civic power'
          : `Walk closer (${dist.toFixed(1)}m) to coordinate LTC mining`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'city_business') {
      const bizId = String(meta.id) as CityBusinessId;
      const def = CITY_BUSINESSES.find((b) => b.id === bizId);
      if (!def) return null;
      const st = this.latestState.ownedBusinesses?.[bizId];
      const level = st?.level ?? 0;
      const reqTier = getBusinessUnlockTier(bizId);
      const unlocked = level > 0 || isBusinessUnlockedByGrowth(this.latestState, bizId);
      const isGrant = def.ownershipModel === 'local_grant';
      return {
        type: 'city_business',
        id: bizId,
        actionText:
          level > 0
            ? level >= 3
              ? `Inspect ${def.name} (Max Lv.3)`
              : isGrant
              ? `Expand Grant · ${def.name} (Lv.${level} -> Lv.${level + 1})`
              : `Upgrade ${def.name} (Lv.${level} -> Lv.${level + 1})`
            : unlocked
            ? isGrant
              ? `Fund Micro-Grant: ${def.name} (${def.buyCostLTC.toFixed(2)} LTC)`
              : `Buy / Renovate ${def.name} (${def.buyCostLTC.toFixed(2)} LTC)`
            : `${def.name} (Unlocks at Town Growth Tier ${reqTier})`,
        subText: inReach
          ? level > 0
            ? `Paying +${def.dailyNetProfitLTC[level - 1].toFixed(2)} LTC/day · ${def.jobsSupported[level - 1]} jobs${
                isGrant && def.ownerName ? ` · Owner: ${def.ownerName}` : ''
              }`
            : unlocked
            ? isGrant
              ? `Owner ${def.ownerName || 'Local'}: +${def.dailyNetProfitLTC[0].toFixed(2)} LTC/day share · +${
                  def.vitalityBonus ?? 4
                }% vitality`
              : `+${def.dailyNetProfitLTC[0].toFixed(2)} LTC/day net · ${def.jobsSupported[0]} local jobs`
            : `Repair city districts & grow population to open this storefront`
          : `Walk closer (${dist.toFixed(1)}m) to inspect deed`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'civic_lot') {
      const upId = String(meta.id) as CityUpgradeId;
      const def = CITY_UPGRADES.find((u) => u.id === upId);
      if (!def) return null;
      const lvl = this.getCivicLevel(this.latestState, upId);
      const nextCost = lvl === 0 ? def.costLTC : def.upgradeCosts[lvl - 1];
      return {
        type: 'civic_lot',
        id: upId,
        actionText:
          lvl >= 3
            ? `Inspect ${def.name} (Max Lv.3)`
            : lvl > 0
            ? `Upgrade ${def.name} (Lv.${lvl} -> Lv.${lvl + 1} · ${nextCost.toFixed(2)} LTC)`
            : `Build ${def.name} (${def.costLTC.toFixed(2)} LTC)`,
        subText: inReach
          ? lvl > 0
            ? `${def.levelNames[lvl - 1]} · ${def.levelPerks[lvl - 1]}`
            : def.perkLabel
          : `Walk closer (${dist.toFixed(1)}m) to inspect civic lot`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'building_renovation') {
      const bId = String(meta.id);
      const def = BUILDING_RENOVATIONS.find((b) => b.buildingId === bId);
      if (!def) return null;
      const lvl = this.latestState.buildingUpgrades?.[bId] ?? 0;
      return {
        type: 'building_renovation',
        id: bId,
        actionText:
          lvl >= 3
            ? `Inspect ${def.name} (Max Lv.3)`
            : `Renovate ${def.name} (Lv.${lvl} -> Lv.${lvl + 1} · ${def.upgradeCosts[lvl].toFixed(2)} LTC)`,
        subText: inReach
          ? lvl > 0
            ? `Rent +${def.dailyRentLTC[lvl - 1].toFixed(2)} LTC/day · +${def.stealthBonus[lvl - 1]} Cover`
            : `Renovate exterior for +${def.dailyRentLTC[0].toFixed(2)} LTC/day rent & cover`
          : `Walk closer (${dist.toFixed(1)}m) to renovate building`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'police_cop') {
      const copId = String(meta.id);
      const curDayFloat = this.latestState.day + this.latestState.dayProgress / 100;
      const retainerUntil = this.latestState.retainerPaidUntilDay ?? 0;
      const copBribedUntil = this.latestState.copBribes?.[copId] ?? 0;
      const isProtected = retainerUntil > curDayFloat + 0.05 || copBribedUntil > curDayFloat + 0.05;
      const hoursLeft = Math.max(0, (Math.max(retainerUntil, copBribedUntil) - curDayFloat) * 24);
      const standing = Math.round(this.latestState.policeStanding ?? 78);
      const cost = getStreetCopBribeCost(this.latestState);
      return {
        type: 'police_cop',
        id: copId,
        actionText: isProtected
          ? `Precinct Retainer Active (${standing}% Standing)`
          : `Pay Police Bribe / Retainer (From ${cost.toFixed(3)} LTC)`,
        subText: inReach
          ? isProtected
            ? `${hoursLeft.toFixed(0)}h street protection left · Cops target Hollow Veil hitmen`
            : `Standing ${standing}% · Top up precinct protection & hitman defense`
          : `Walk closer (${dist.toFixed(1)}m) to pay precinct retainer`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'exit_facility') {
      return {
        type: 'exit_facility',
        id: 'exit',
        actionText: 'Exit to City Streets',
        subText: inReach ? 'Step back outside' : `Walk closer (${dist.toFixed(1)}m) to exit`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'office_pc') {
      return {
        type: 'office_pc',
        id: 'pc',
        actionText: 'Open Workstation PC',
        subText: inReach
          ? 'Electrum-LTC · Market · ChainFlow · Manual Saves'
          : `Walk closer (${dist.toFixed(1)}m) to use PC`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'processing') {
      return {
        type: 'processing',
        id: 'bench',
        actionText: 'Use Processing & Extraction Bench',
        subText: inReach
          ? `Wet ${this.latestState.inventory.wetBudGrams.toFixed(1)}g · Trim ${this.latestState.inventory.trimGrams.toFixed(1)}g`
          : `Walk closer (${dist.toFixed(1)}m) to process`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'enter_venue') {
      const v = getVenueById(String(meta.id));
      if (!v) return null;
      const lvl = getVenueLevel(this.latestState, v);
      if (lvl <= 0 && !v.alwaysEnterable) return null;
      return {
        type: 'enter_venue',
        id: v.id,
        actionText: `Enter ${v.name}${lvl > 0 ? ` (Lv.${lvl})` : ' (Rooftop Deck)'}`,
        subText: inReach
          ? `Meet ${v.npcName} · ${v.perkTitle}`
          : `Walk closer (${dist.toFixed(1)}m) to step inside`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'exit_venue') {
      const v = getVenueById(String(meta.id));
      return {
        type: 'exit_venue',
        id: String(meta.id),
        actionText: 'Exit to City Streets',
        subText: inReach
          ? `Step out of ${v?.name || 'building'}`
          : `Walk closer (${dist.toFixed(1)}m) to exit`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'venue_perk') {
      const v = getVenueById(String(meta.id));
      if (!v) return null;
      const lvl = getVenueLevel(this.latestState, v);
      if (v.openAirOnly && lvl <= 0) return null;
      const claimedToday = this.latestState.venuePerkUsedDay?.[v.id] === this.latestState.day;
      return {
        type: 'venue_perk',
        id: v.id,
        actionText: claimedToday
          ? `${v.npcName}: Collected Today`
          : `${v.npcName}: ${v.perkActionLabel}`,
        subText: inReach
          ? claimedToday
            ? `Come back tomorrow (Day ${this.latestState.day + 1}) for next perk`
            : `${v.perkTitle} (Daily Lv.${lvl} Bonus)`
          : `Walk closer (${dist.toFixed(1)}m) to talk to ${v.npcName}`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'venue_upgrade') {
      const v = getVenueById(String(meta.id));
      if (!v) return null;
      const lvl = getVenueLevel(this.latestState, v);
      return {
        type: 'venue_upgrade',
        id: v.id,
        actionText: `Inspect / Upgrade ${v.name} (Lv.${lvl}/3)`,
        subText: inReach
          ? 'Open Property Deed & Renovation Terminal'
          : `Walk closer (${dist.toFixed(1)}m) to use desk terminal`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'grow_slot') {
      const slot = this.latestState.growSlots[Number(meta.id)];
      if (!slot) return null;
      return {
        type: 'grow_slot',
        id: slot.index,
        actionText: this.formatSlotAction(slot),
        subText: inReach
          ? this.formatSlotSubtext(slot)
          : `${this.formatSlotSubtext(slot)} · Walk closer (${dist.toFixed(1)}m)`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    return null;
  }

  private bindInput() {
    const canvas = this.renderer.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (this.inputDisabled || this.latestState.paused || this.latestState.raid.active || this.latestState.isArrested) {
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      this.heldKeys.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          this.triggerJump();
        }
      } else if (e.code === 'KeyE' && !e.repeat) {
        this.triggerCurrentPrompt();
      } else if (e.code === 'KeyF' && !e.repeat) {
        this.fireWeapon(false);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.heldKeys.delete(e.code);
    };

    const onBlur = () => {
      this.clearInputs();
    };

    const onVisibility = () => {
      if (document.hidden) {
        this.clearInputs();
      }
    };

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      this.isPointerLocked = locked;
      if (locked) {
        this.pointerNdc.set(0, 0);
        this.hasPointerHover = true;
      }
      this.callbacks.onPointerLockChange?.(locked);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      if (this.inputDisabled) return;
      if (e.pointerType === 'touch') {
        e.preventDefault();
        if (this.activeLookPointerId === null) {
          this.activeLookPointerId = e.pointerId;
          this.activeLookType = 'touch';
          this.pointerDownButton = 0;
          this.dragStartX = e.clientX;
          this.dragStartY = e.clientY;
          this.lastDragX = e.clientX;
          this.lastDragY = e.clientY;
          this.dragDistance = 0;
        }
        return;
      }
      if (e.button === 0 || e.button === 2) {
        this.activeLookPointerId = e.pointerId;
        this.activeLookType = e.pointerType || 'mouse';
        this.pointerDownButton = e.button;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.dragDistance = 0;
        if (e.button === 2) {
          this.isDraggingCamera = true;
          this.isRightMouseAiming = true;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.inputDisabled) return;

      if (this.isPointerLocked && !this.isCinematicCamera) {
        const sens = 0.0022 * this.settings.lookSensitivity;
        this.cameraYaw -= e.movementX * sens;
        this.cameraPitch = THREE.MathUtils.clamp(
          this.cameraPitch - e.movementY * sens,
          -1.25,
          1.25
        );
        this.pointerNdc.set(0, 0);
        this.hasPointerHover = true;
        return;
      }

      if (e.pointerType === 'touch') {
        if (this.activeLookPointerId !== e.pointerId) return;
        e.preventDefault();
        this.dragDistance = Math.max(
          this.dragDistance,
          Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY)
        );
        if (this.dragDistance > 4) {
          this.isDraggingCamera = true;
          const dx = e.clientX - this.lastDragX;
          const dy = e.clientY - this.lastDragY;
          this.lastDragX = e.clientX;
          this.lastDragY = e.clientY;
          const sens = 0.0068 * this.settings.lookSensitivity;
          this.cameraYaw -= dx * sens;
          this.cameraPitch = THREE.MathUtils.clamp(
            this.cameraPitch - dy * sens,
            -1.25,
            1.25
          );
          this.pointerNdc.set(0, 0);
          this.hasPointerHover = true;
        }
        return;
      }

      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.hasPointerHover = true;
      }

      if (this.pointerDownButton !== -1 && this.activeLookPointerId === e.pointerId) {
        this.dragDistance = Math.max(
          this.dragDistance,
          Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY)
        );
        if (this.pointerDownButton === 2 || this.dragDistance > 5) {
          this.isDraggingCamera = true;
          const dx = e.clientX - this.lastDragX;
          const dy = e.clientY - this.lastDragY;
          this.lastDragX = e.clientX;
          this.lastDragY = e.clientY;
          const sens = 0.0052 * this.settings.lookSensitivity;
          this.cameraYaw -= dx * sens;
          this.cameraPitch = THREE.MathUtils.clamp(
            this.cameraPitch - dy * sens,
            -1.25,
            1.25
          );
          return;
        }
      }
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (this.activeLookPointerId !== null && e.pointerId !== this.activeLookPointerId) {
        return;
      }
      const isTouch = e.pointerType === 'touch' || this.activeLookType === 'touch';
      const tapThreshold = isTouch ? 12 : 5;
      const wasTapOrClick =
        e.type !== 'pointercancel' &&
        (isTouch || this.pointerDownButton === 0) &&
        this.dragDistance <= tapThreshold;
      this.isDraggingCamera = false;
      if (e.button === 2 || this.pointerDownButton === 2 || e.type === 'pointercancel') {
        this.isRightMouseAiming = false;
      }
      this.pointerDownButton = -1;
      this.activeLookPointerId = null;

      if (
        wasTapOrClick &&
        !this.inputDisabled &&
        !this.isCinematicCamera &&
        !this.latestState.paused &&
        !this.latestState.raid.active &&
        !this.latestState.isArrested &&
        e.target === canvas
      ) {
        if (!this.isPointerLocked) {
          const rect = canvas.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            this.hasPointerHover = true;
          }
        } else {
          this.pointerNdc.set(0, 0);
          this.hasPointerHover = true;
        }
        this.updateHoverTarget();

        if (this.interiorLayoutMode && this.activeZone === 'interior') {
          this.handleInteriorLayoutClick();
          return;
        }

        if (this.hoveredInteract && (isTouch || !this.latestState.equippedWeaponId)) {
          const prompt = this.buildPromptFromMeta(this.hoveredInteract);
          if (prompt) {
            if (prompt.inReach) {
              this.callbacks.onTriggerPrompt(prompt);
              return;
            }
            ps1Audio.playError();
            this.callbacks.onOutOfReachHint?.(
              `Walk closer (${(prompt.distanceMeters ?? 2).toFixed(1)}m) to interact.`
            );
          }
        }

        // Desktop left-click fires equipped firearm immediately when armed
        if (!isTouch && this.latestState.equippedWeaponId) {
          this.fireWeapon(false, !this.isPointerLocked);
          return;
        }

        // Clicking open viewport while holstered engages FPS Pointer Lock on desktop mouse
        if (!isTouch && !this.isPointerLocked && canvas.requestPointerLock) {
          try {
            const maybePromise = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
            if (maybePromise && typeof maybePromise.catch === 'function') {
              maybePromise.catch(() => {});
            }
          } catch {
            // Drag-look fallback remains active automatically
          }
        }
      }
    };

    const onPointerLeave = () => {
      if (!this.isPointerLocked) {
        this.hasPointerHover = false;
        this.hoveredInteract = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (
        this.inputDisabled ||
        this.isCinematicCamera ||
        this.latestState.paused ||
        this.latestState.raid.active ||
        this.latestState.isArrested
      ) {
        return;
      }
      e.preventDefault();
      if (Math.abs(e.deltaY) < 2) return;
      const now = performance.now();
      if (now - this.lastWheelCycleAt < 90) return;
      this.lastWheelCycleAt = now;
      this.callbacks.onCycleWeapon?.(e.deltaY > 0 ? 1 : -1);
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }

  private cleanupListeners: () => void = () => {};

  public triggerJump(): boolean {
    if (
      this.inputDisabled ||
      this.isCinematicCamera ||
      this.latestState.paused ||
      this.latestState.raid.active ||
      this.latestState.isArrested ||
      this.latestState.story?.pendingClinicNotice
    ) {
      return false;
    }
    this.jumpBufferTimer = 0.14;
    return true;
  }

  private updatePlayerMovement(dt: number) {
    if (
      this.inputDisabled ||
      this.latestState.paused ||
      this.latestState.raid.active ||
      this.latestState.isArrested
    ) {
      this.velX = THREE.MathUtils.damp(this.velX, 0, 14, dt);
      this.velZ = THREE.MathUtils.damp(this.velZ, 0, 14, dt);
      this.headBobOffset = THREE.MathUtils.damp(this.headBobOffset, 0, 12, dt);
      return;
    }

    if (this.isGrounded) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      if (this.coyoteTimer > 0) {
        this.playerVelY = 7.7;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        ps1Audio.playJump();
      }
    }

    let inRight = this.virtualInput.x;
    let inForward = -this.virtualInput.z;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) inForward += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) inForward -= 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) inRight -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) inRight += 1;

    const fwdX = -Math.sin(this.cameraYaw);
    const fwdZ = -Math.cos(this.cameraYaw);
    const rightX = Math.cos(this.cameraYaw);
    const rightZ = -Math.sin(this.cameraYaw);

    let mx = fwdX * inForward + rightX * inRight;
    let mz = fwdZ * inForward + rightZ * inRight;
    const len = Math.hypot(mx, mz);

    const sprinting =
      this.touchSprintActive ||
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight');

    let targetVx = 0;
    let targetVz = 0;
    if (len > 0.01) {
      const analogThrottle = Math.min(1, len);
      mx /= len;
      mz /= len;
      const topSpeed =
        (this.activeZone === 'city' ? 6.6 : 4.6) *
        analogThrottle *
        (sprinting ? 1.48 : 1);
      targetVx = mx * topSpeed;
      targetVz = mz * topSpeed;
    }

    const dampingRate = len > 0.01 ? 15 : 13;
    this.velX = THREE.MathUtils.damp(this.velX, targetVx, dampingRate, dt);
    this.velZ = THREE.MathUtils.damp(this.velZ, targetVz, dampingRate, dt);

    const velMag = Math.hypot(this.velX, this.velZ);
    let actualSpeed = 0;

    if (velMag > 0.02 && dt > 0.0001) {
      const prevX = this.playerX;
      const prevZ = this.playerZ;
      const radius = this.activeZone === 'city' ? 0.36 : 0.32;
      const includeCars = this.playerY < 0.52;
      const colliders =
        this.activeZone === 'city'
          ? getActiveCityColliders(this.playerY, includeCars, this.latestState)
          : this.activeZone === 'venue'
          ? this.venueColliders
          : this.interiorColliders;
      const bounds =
        this.activeZone === 'city'
          ? CITY_BOUNDS
          : this.activeZone === 'venue'
          ? this.venueBounds
          : this.interiorBounds;

      // 2 sub-steps ensure smooth corner sliding with zero doorway snagging
      let curX = prevX;
      let curZ = prevZ;
      const subSteps = 2;
      const subDt = dt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        const res = resolveCircleCollisions(
          curX + this.velX * subDt,
          curZ + this.velZ * subDt,
          radius,
          colliders,
          bounds
        );
        curX = res.x;
        curZ = res.z;
      }

      if (this.activeZone === 'city') {
        // Prevent walking sideways into taller car cabins when airborne below cab roof height
        if (!includeCars) {
          const highCarCheck = resolveCircleCollisions(
            curX,
            curZ,
            radius,
            getActiveCityColliders(this.playerY, true, this.latestState),
            bounds
          );
          const shiftedOutOfCar =
            Math.hypot(highCarCheck.x - curX, highCarCheck.z - curZ) > 0.01;
          if (shiftedOutOfCar) {
            const topHere = getCityGroundElevation(curX, curZ, this.playerY, true);
            const nonCarHere = getCityGroundElevation(curX, curZ, this.playerY, false);
            if (Math.abs(topHere - nonCarHere) < 0.05) {
              curX = highCarCheck.x;
              curZ = highCarCheck.z;
            }
          }
        }

        if (this.isGrounded) {
          const nextFloorY = getCityGroundElevation(curX, curZ, this.playerY, true);
          const deltaY = nextFloorY - this.playerY;
          if (deltaY > 0.55) {
            // Keep street-level curbs/stairs smooth while blocking un-jumped cars or elevated rails
            curX = prevX;
            curZ = prevZ;
          } else if (deltaY < -0.45) {
            // Stepping off an elevated car roof or ledge initiates a natural fall
            this.isGrounded = false;
            this.playerVelY = Math.min(this.playerVelY, 0);
          } else {
            this.playerY = nextFloorY;
          }
        }
      } else {
        if (this.isGrounded) {
          this.playerY = 0;
        }
      }

      this.playerX = curX;
      this.playerZ = curZ;

      const dispX = curX - prevX;
      const dispZ = curZ - prevZ;
      actualSpeed = Math.hypot(dispX, dispZ) / dt;

      // Damp tangential wall contact cleanly so pressing into a wall slides naturally
      this.velX = THREE.MathUtils.damp(this.velX, dispX / dt, 18, dt);
      this.velZ = THREE.MathUtils.damp(this.velZ, dispZ / dt, 18, dt);
    } else {
      this.velX = 0;
      this.velZ = 0;
    }

    // Vertical gravity, jumping, and landing onto sidewalks, stairs, decks, and vehicle roofs
    if (!this.isGrounded || this.playerVelY !== 0) {
      this.playerVelY -= 22.0 * dt;
      const nextY = this.playerY + this.playerVelY * dt;
      const floorY =
        this.activeZone === 'city'
          ? getCityGroundElevation(
              this.playerX,
              this.playerZ,
              Math.max(this.playerY, nextY),
              true
            )
          : 0;
      if (nextY <= floorY) {
        const impactSpeed = -this.playerVelY;
        this.playerY = floorY;
        this.playerVelY = 0;
        this.isGrounded = true;
        if (impactSpeed > 2.4) {
          ps1Audio.playLand();
        }
      } else if (this.activeZone !== 'city' && nextY >= 2.6 && this.playerVelY > 0) {
        this.playerY = 2.6;
        this.playerVelY = 0;
      } else {
        this.playerY = nextY;
      }
    }

    // Subtle sprint FOV boost damped cleanly without jarring snap
    const wantSprintFov = sprinting && actualSpeed > 3.4 ? 3.5 : 0;
    const targetFov = THREE.MathUtils.clamp(this.zoomFov + wantSprintFov, 50, 86);
    if (Math.abs(this.currentFov - targetFov) > 0.04) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 8, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (!this.isGrounded) {
      this.headBobOffset = THREE.MathUtils.damp(this.headBobOffset, 0, 14, dt);
      this.walkSwingState = THREE.MathUtils.damp(this.walkSwingState, 0, 12, dt);
      if (this.leftLeg && this.rightLeg) {
        this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0.32, 12, dt);
        this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, -0.28, 12, dt);
      }
    } else if (actualSpeed > 0.25) {
      const speedNorm = Math.min(1.5, actualSpeed / (this.activeZone === 'city' ? 6.4 : 4.5));
      this.walkPhase += dt * (7.2 + speedNorm * 5.2);
      this.headBobTimer += dt * (6.8 + speedNorm * 4.8);
      this.headBobOffset =
        this.settings.cameraMode === 'third'
          ? 0
          : Math.sin(this.headBobTimer) * (sprinting ? 0.034 : 0.022) * Math.min(1, speedNorm);

      const swing = Math.sin(this.walkPhase) * Math.min(0.64, 0.36 * speedNorm + 0.14);
      this.walkSwingState = swing;
      if (this.leftLeg && this.rightLeg) {
        this.leftLeg.rotation.x = swing;
        this.rightLeg.rotation.x = -swing;
      }
    } else {
      this.headBobOffset = THREE.MathUtils.damp(this.headBobOffset, 0, 12, dt);
      this.walkSwingState = THREE.MathUtils.damp(this.walkSwingState, 0, 12, dt);
      if (this.leftLeg && this.rightLeg) {
        this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 12, dt);
        this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 12, dt);
      }
    }

    // Sync radar arrow direction cleanly with look direction
    this.playerYaw = this.isCinematicCamera ? this.playerYaw : this.cameraYaw + Math.PI;
    this.playerGroup.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerGroup.rotation.y = this.playerYaw;

    const now = performance.now();
    if (now - this.lastPosSync > 350) {
      this.lastPosSync = now;
      this.callbacks.onPlayerPosSync(this.activeZone, this.playerX, this.playerZ);
    }
  }

  private updateCops(dt: number) {
    if (this.patrolImmunityTimer > 0) {
      this.patrolImmunityTimer = Math.max(0, this.patrolImmunityTimer - dt);
    }
    if (this.activeZone !== 'city') {
      this.copSuspicion = Math.max(0, this.copSuspicion - dt * 28);
      return;
    }
    if (
      this.inputDisabled ||
      this.latestState.paused ||
      this.latestState.raid.active ||
      this.latestState.isArrested
    ) {
      return;
    }

    const standing = this.latestState.policeStanding ?? 78;
    const curDayFloat = this.latestState.day + this.latestState.dayProgress / 100;
    const retainerActive = (this.latestState.retainerPaidUntilDay ?? 0) > curDayFloat;
    const hostileToPlayer = standing < 45 || (this.latestState.heat >= 78 && standing < 65);
    const pLvl = this.getCivicLevel(this.latestState, 'policeStation');
    const precinctShield = pLvl >= 3 ? 0.16 : pLvl === 2 ? 0.32 : pLvl === 1 ? 0.55 : 1.0;
    const isNightShift = getClockInfo(this.latestState.dayProgress).isNightShift;
    const shiftSpeedMult = isNightShift ? 1.18 : 1.0;

    let anySpotted = false;

    for (const cop of this.cops) {
      if (cop.fireCooldown > 0) {
        cop.fireCooldown = Math.max(0, cop.fireCooldown - dt);
      }

      // Check line-of-sight for active Hollow Veil hitmen first so cops defend the street
      let spottedHitman: HitmanRuntime | null = null;
      let spottedHitmanDist = 28.0;
      for (const h of this.hitmen) {
        if (h.hp <= 0) continue;
        const hd = Math.hypot(h.x - cop.x, h.z - cop.z);
        if (hd < spottedHitmanDist && this.isSegmentBlockedByBuilding(cop.x, cop.z, h.x, h.z) === null) {
          spottedHitmanDist = hd;
          spottedHitman = h;
        }
      }

      if (spottedHitman) {
        cop.wasCombat = true;
        cop.bestDistToWp = Infinity;
        cop.noProgressTimer = 0;
        const hx = spottedHitman.x - cop.x;
        const hz = spottedHitman.z - cop.z;
        cop.yaw = Math.atan2(hx, hz);
        cop.rig.leftLeg.rotation.x = THREE.MathUtils.damp(cop.rig.leftLeg.rotation.x, 0, 10, dt);
        cop.rig.rightLeg.rotation.x = THREE.MathUtils.damp(cop.rig.rightLeg.rotation.x, 0, 10, dt);
        cop.rig.rightArm.rotation.x = -1.35;
        cop.mesh.position.set(cop.x, getCityGroundElevation(cop.x, cop.z, 0.09), cop.z);
        cop.mesh.rotation.y = cop.yaw;

        if (cop.fireCooldown <= 0) {
          cop.fireCooldown = 0.8;
          // Fire from cop's right-hand service pistol (-X local)
          const origin = new THREE.Vector3(
            cop.x - Math.cos(cop.yaw) * 0.24 + Math.sin(cop.yaw) * 0.44,
            1.08,
            cop.z + Math.sin(cop.yaw) * 0.24 + Math.cos(cop.yaw) * 0.44
          );
          const hGroundY = getCityGroundElevation(spottedHitman.x, spottedHitman.z, 0.08);
          const targetPt = new THREE.Vector3(spottedHitman.x, hGroundY + 1.02, spottedHitman.z);
          this.spawnTracer(origin, targetPt, '#38bdf8');
          this.spawnImpactSparks(targetPt.x, targetPt.y, targetPt.z, '#dc2626', 6);
          ps1Audio.playGunshot('compact_9mm');

          spottedHitman.hp = Math.max(0, spottedHitman.hp - 34);
          spottedHitman.hitFlashTimer = 0.12;
          const ratio = Math.max(0.02, spottedHitman.hp / spottedHitman.maxHp);
          spottedHitman.hpFill.scale.x = ratio;
          spottedHitman.hpFill.position.x = -(1 - ratio) * 0.38;

          if (spottedHitman.hp <= 0) {
            this.spawnHitmanGore(spottedHitman.x, hGroundY, spottedHitman.z, false);
            const bounty = spottedHitman.bountyLTC;
            this.cityGroup.remove(spottedHitman.group);
            spottedHitman.rig.dispose();
            spottedHitman.hpFill.geometry.dispose();
            (spottedHitman.hpFill.material as THREE.Material).dispose();
            spottedHitman.hpBg.geometry.dispose();
            (spottedHitman.hpBg.material as THREE.Material).dispose();
            spottedHitman.telegraphOrb.geometry.dispose();
            (spottedHitman.telegraphOrb.material as THREE.Material).dispose();
            this.hitmen = this.hitmen.filter((item) => item.id !== spottedHitman!.id);
            this.callbacks.onHitmanDefeated?.(bounty, false);
          }
        }
      } else {
        if (cop.strictCenterTimer > 0) {
          cop.strictCenterTimer = Math.max(0, cop.strictCenterTimer - dt);
        }

        // After combat or off-path displacement, re-acquire nearest clear sidewalk patrol waypoint
        if (cop.wasCombat) {
          cop.wasCombat = false;
          let bestIdx = cop.wpIndex;
          let bestScore = Infinity;
          for (let wi = 0; wi < cop.waypoints.length; wi++) {
            const w = cop.waypoints[wi];
            const wd = Math.hypot(w.x - cop.x, w.z - cop.z);
            const losPenalty = this.isSegmentBlockedByBuilding(cop.x, cop.z, w.x, w.z) ? 40 : 0;
            if (wd + losPenalty < bestScore) {
              bestScore = wd + losPenalty;
              bestIdx = wi;
            }
          }
          cop.wpIndex = bestIdx;
          cop.bestDistToWp = Infinity;
          cop.noProgressTimer = 0;
        }

        const target = cop.waypoints[cop.wpIndex];
        const dx = target.x - cop.x;
        const dz = target.z - cop.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.44) {
          cop.wpIndex = (cop.wpIndex + 1) % cop.waypoints.length;
          cop.bestDistToWp = Infinity;
          cop.noProgressTimer = 0;
          cop.strictCenterTimer = 0;
        } else {
          if (dist < cop.bestDistToWp - 0.04) {
            cop.bestDistToWp = dist;
            cop.noProgressTimer = Math.max(0, cop.noProgressTimer - dt * 2.0);
          } else {
            cop.noProgressTimer += dt;
          }

          if (cop.noProgressTimer > 0.7 && cop.strictCenterTimer <= 0) {
            cop.strictCenterTimer = 1.05;
            cop.detourSign *= -1;
          }
          if (cop.noProgressTimer > 1.7) {
            cop.noProgressTimer = 0;
            cop.bestDistToWp = Infinity;
            cop.strictCenterTimer = 1.25;
            cop.detourSign *= -1;
            let bestIdx = (cop.wpIndex + 1) % cop.waypoints.length;
            let bestScore = Infinity;
            for (let wi = 0; wi < cop.waypoints.length; wi++) {
              if (wi === cop.wpIndex) continue;
              const w = cop.waypoints[wi];
              const wd = Math.hypot(w.x - cop.x, w.z - cop.z);
              const losPenalty = this.isSegmentBlockedByBuilding(cop.x, cop.z, w.x, w.z) ? 40 : 0;
              if (wd + losPenalty < bestScore) {
                bestScore = wd + losPenalty;
                bestIdx = wi;
              }
            }
            cop.wpIndex = bestIdx;
          }

          const stepDist = cop.speed * shiftSpeedMult * dt;
          const copColliders = getCitizenAvoidColliders(this.latestState);
          const copDyn: Array<{ x: number; z: number; r: number }> = [];
          if (cop.strictCenterTimer <= 0) {
            for (let ci = 0; ci < this.trafficCars.length; ci++) {
              copDyn.push({ x: this.trafficCars[ci].x, z: this.trafficCars[ci].z, r: 1.55 });
            }
            if (!this.isCinematicCamera && this.activeZone === 'city') {
              copDyn.push({ x: this.playerX, z: this.playerZ, r: 0.4 });
            }
          }
          const steeredCop = steerClearStep(
            cop.x,
            cop.z,
            target.x,
            target.z,
            stepDist,
            0.36,
            copColliders,
            CITY_BOUNDS,
            cop.detourSign,
            copDyn
          );
          cop.x = steeredCop.x;
          cop.z = steeredCop.z;
          if (!this.isCinematicCamera && this.activeZone === 'city' && this.playerY < 0.7) {
            const cDist = Math.hypot(cop.x - this.playerX, cop.z - this.playerZ);
            if (cDist < 0.78 && cDist > 0.001) {
              const push = Math.min(stepDist * 1.3 + 0.06, 0.82 - cDist);
              const candX = cop.x + ((cop.x - this.playerX) / cDist) * push;
              const candZ = cop.z + ((cop.z - this.playerZ) / cDist) * push;
              if (isPointClearOfColliders(candX, candZ, 0.36, copColliders, CITY_BOUNDS)) {
                cop.x = candX;
                cop.z = candZ;
              }
            }
          }

          const targetCopYaw = Math.atan2(steeredCop.dirX, steeredCop.dirZ);
          let copYawDiff = targetCopYaw - cop.yaw;
          while (copYawDiff > Math.PI) copYawDiff -= Math.PI * 2;
          while (copYawDiff < -Math.PI) copYawDiff += Math.PI * 2;
          cop.yaw += copYawDiff * Math.min(1, dt * 9);
        }

        cop.walkPhase += dt * 7.6 * shiftSpeedMult;
        const swing = Math.sin(cop.walkPhase) * 0.44;
        cop.rig.leftLeg.rotation.x = swing;
        cop.rig.rightLeg.rotation.x = -swing;
        cop.rig.leftArm.rotation.x = -swing * 0.65;
        cop.rig.rightArm.rotation.x = swing * 0.4;
        cop.rig.group.position.y = Math.abs(Math.sin(cop.walkPhase)) * 0.03;

        cop.mesh.position.set(cop.x, getCityGroundElevation(cop.x, cop.z, 0.09), cop.z);
        cop.mesh.rotation.y = cop.yaw;
      }

      if (cop.mesh.userData?.interact) {
        cop.mesh.userData.interact.x = cop.x;
        cop.mesh.userData.interact.z = cop.z;
      }

      const isBribed =
        retainerActive ||
        this.patrolImmunityTimer > 0 ||
        (this.latestState.copBribes?.[cop.id] ?? 0) > curDayFloat;
      cop.bribed = isBribed;

      const alertRadius = isNightShift ? 4.8 : 5.4;
      let copSpotted = false;
      if (!isBribed && hostileToPlayer && !spottedHitman) {
        const px = this.playerX - cop.x;
        const pz = this.playerZ - cop.z;
        const pDist = Math.hypot(px, pz);
        if (pDist < alertRadius) {
          copSpotted = true;
          anySpotted = true;
          cop.yaw = Math.atan2(px, pz);
          cop.mesh.rotation.y = cop.yaw;
        }
      }

      const showMarker = copSpotted || Boolean(spottedHitman);
      if (showMarker && !cop.alerted) {
        cop.alertPopTimer = 0.28;
        ps1Audio.playAlertPop();
      }
      cop.alerted = showMarker;
      cop.alertSprite.visible = showMarker;
      if (showMarker) {
        if (cop.alertPopTimer > 0) {
          cop.alertPopTimer = Math.max(0, cop.alertPopTimer - dt);
        }
        const popBoost = cop.alertPopTimer > 0 ? 1 + (cop.alertPopTimer / 0.28) * 0.42 : 1;
        const bob = Math.sin(this.clock.getElapsedTime() * 8) * 0.05;
        cop.alertSprite.position.y = 2.02 + bob;
        cop.alertSprite.scale.set(0.56 * popBoost, 0.56 * popBoost, 1);
      }
    }

    if (anySpotted) {
      this.copSuspicion = Math.min(100, this.copSuspicion + dt * 76 * precinctShield);
      if (this.copSuspicion >= 100 && !this.bustFired) {
        this.bustFired = true;
        this.callbacks.onPoliceBust(
          'Your precinct retainer lapsed with police standing critically low!'
        );
      }
    } else {
      this.copSuspicion = Math.max(0, this.copSuspicion - dt * 45);
    }
  }

  private clearProjectilesOnly() {
    for (const b of this.enemyBolts) {
      this.cityGroup.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.enemyBolts = [];
  }

  public clearHitmen() {
    this.clearProjectilesOnly();
    for (const pool of this.gorePools) {
      this.cityGroup.remove(pool.mesh);
      pool.mesh.geometry.dispose();
      (pool.mesh.material as THREE.Material).dispose();
    }
    this.gorePools = [];
    for (const h of this.hitmen) {
      this.cityGroup.remove(h.group);
      h.rig.dispose();
      h.hpFill.geometry.dispose();
      (h.hpFill.material as THREE.Material).dispose();
      h.hpBg.geometry.dispose();
      (h.hpBg.material as THREE.Material).dispose();
      h.telegraphOrb.geometry.dispose();
      (h.telegraphOrb.material as THREE.Material).dispose();
    }
    this.hitmen = [];
    this.hitmanSpawnTimer = 38 + Math.random() * 44;
  }

  private isSegmentBlockedByBuilding(
    ax: number,
    az: number,
    bx: number,
    bz: number
  ): number | null {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return null;
    const steps = Math.min(28, Math.ceil(dist / 1.1));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = ax + dx * t;
      const sz = az + dz * t;
      for (const box of CITY_COLLIDERS_3F) {
        if (sx >= box.minX && sx <= box.maxX && sz >= box.minZ && sz <= box.maxZ) {
          return dist * t;
        }
      }
    }
    return null;
  }

  private spawnImpactSparks(x: number, y: number, z: number, colorHex: string, count = 6) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const geo = new THREE.BoxGeometry(0.075, 0.075, 0.075);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 2.8;
      this.combatSparks.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 1.4 + Math.random() * 2.2,
        vz: Math.sin(a) * spd,
        life: 0.28 + Math.random() * 0.14,
      });
    }
  }

  private spawnHitmanGore(x: number, groundY: number, z: number, isHeadshot: boolean) {
    const chunkCount = isHeadshot ? 20 : 14;
    const bloodPalette = ['#7f1d1d', '#991b1b', '#b91c1c', '#dc2626', '#450a0a'];
    const baseBurstY = groundY + (isHeadshot ? 1.38 : 1.0);

    // Visceral arterial chunks + fine crimson splatter droplets
    for (let i = 0; i < chunkCount; i++) {
      const isChunk = i % 3 === 0;
      const sz = isChunk ? 0.09 + Math.random() * 0.07 : 0.045 + Math.random() * 0.04;
      const geo = isChunk
        ? new THREE.DodecahedronGeometry(sz, 0)
        : new THREE.BoxGeometry(sz, sz, sz);
      const mat = new THREE.MeshStandardMaterial({
        color: bloodPalette[i % bloodPalette.length],
        roughness: 0.35,
        metalness: 0.08,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x + (Math.random() - 0.5) * 0.22, baseBurstY, z + (Math.random() - 0.5) * 0.22);
      this.scene.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = (isHeadshot ? 2.6 : 1.9) + Math.random() * 3.4;
      this.combatSparks.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: (isHeadshot ? 2.8 : 1.9) + Math.random() * 2.8,
        vz: Math.sin(ang) * spd,
        life: 0.85 + Math.random() * 0.65,
        bouncesLeft: isChunk ? 2 : 1,
        groundY: groundY + 0.03,
      });
    }

    // Persistent dark crimson asphalt blood pools that slowly fade
    const poolCount = isHeadshot ? 3 : 2;
    for (let p = 0; p < poolCount; p++) {
      const r = p === 0 ? (isHeadshot ? 0.88 : 0.72) : 0.36 + Math.random() * 0.24;
      const geo = new THREE.CircleGeometry(r, 14);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: p === 0 ? '#5c0707' : '#7f1d1d',
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      });
      const poolMesh = new THREE.Mesh(geo, mat);
      const ox = p === 0 ? 0 : (Math.random() - 0.5) * 0.9;
      const oz = p === 0 ? 0 : (Math.random() - 0.5) * 0.9;
      poolMesh.position.set(x + ox, groundY + 0.025 + p * 0.002, z + oz);
      this.cityGroup.add(poolMesh);
      this.gorePools.push({ mesh: poolMesh, life: 12.0, maxLife: 12.0 });
    }
  }

  private raySphereIntersectDist(
    origX: number,
    origY: number,
    origZ: number,
    dirX: number,
    dirY: number,
    dirZ: number,
    cx: number,
    cy: number,
    cz: number,
    radius: number
  ): number | null {
    const ocX = origX - cx;
    const ocY = origY - cy;
    const ocZ = origZ - cz;
    const b = ocX * dirX + ocY * dirY + ocZ * dirZ;
    const c = ocX * ocX + ocY * ocY + ocZ * ocZ - radius * radius;
    const disc = b * b - c;
    if (disc < 0) return null;
    const sqrtD = Math.sqrt(disc);
    const t1 = -b - sqrtD;
    if (t1 > 0.1) return t1;
    const t2 = -b + sqrtD;
    return t2 > 0.1 ? t2 : null;
  }

  private spawnTracer(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: string
  ) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.bulletTracers.push({ line, life: 0.11, maxLife: 0.11 });
  }

  public fireWeapon(useAimAssist = false, useCursorRay = false): boolean {
    if (
      this.inputDisabled ||
      this.isCinematicCamera ||
      this.interiorLayoutMode ||
      this.latestState.paused ||
      this.latestState.raid.active ||
      this.latestState.isArrested ||
      this.latestState.story?.pendingClinicNotice
    ) {
      return false;
    }
    const weapon = getEquippedWeaponDef(this.latestState.equippedWeaponId);
    if (!weapon) {
      this.callbacks.onWeaponHolsteredFireHint?.();
      return false;
    }
    if (this.fireCooldown > 0) return false;

    if (this.callbacks.onTryConsumeAmmo && !this.callbacks.onTryConsumeAmmo(weapon.id)) {
      this.fireCooldown = 0.25;
      ps1Audio.playError();
      this.callbacks.onWeaponOutOfAmmo?.(weapon.id);
      return false;
    }

    this.fireCooldown = weapon.cooldownSec;
    this.recoilAnimTimer = 0.16;
    this.aimHoldTimer = 1.65;
    ps1Audio.playGunshot(weapon.id);

    // Orient player toward camera aim immediately so shots snap cleanly
    this.playerYaw = this.cameraYaw + Math.PI;
    this.playerGroup.rotation.y = this.playerYaw;

    const rayOrigin = new THREE.Vector3();
    const rayDir = new THREE.Vector3();
    if (useCursorRay) {
      this.hoverRaycaster.setFromCamera(this.pointerNdc, this.camera);
      rayOrigin.copy(this.hoverRaycaster.ray.origin);
      rayDir.copy(this.hoverRaycaster.ray.direction).normalize();
    } else {
      rayOrigin.copy(this.camera.position);
      this.camera.getWorldDirection(rayDir);
      rayDir.normalize();
    }

    // Muzzle flash origin emanates cleanly from player's RIGHT hand in both 1P and 3P views
    const rightX = Math.cos(this.cameraYaw);
    const rightZ = -Math.sin(this.cameraYaw);
    const fwdX = -Math.sin(this.cameraYaw);
    const fwdZ = -Math.cos(this.cameraYaw);
    const isFirst = this.settings.cameraMode === 'first';
    const muzzleOrigin = new THREE.Vector3(
      this.playerX + rightX * (isFirst ? 0.22 : 0.24) + fwdX * 0.36,
      this.playerY + (isFirst ? 1.36 : 1.18),
      this.playerZ + rightZ * (isFirst ? 0.22 : 0.24) + fwdZ * 0.36
    );

    let bestTarget: HitmanRuntime | null = null;
    let bestHitDist = weapon.range;
    let bestIsHeadshot = false;
    let bestHitPt: THREE.Vector3 | null = null;

    // 1. True camera/cursor ray intersection: Head sphere checked BEFORE torso so clean headshots register accurately
    for (const h of this.hitmen) {
      const hGroundY = getCityGroundElevation(h.x, h.z, 0.08);
      const headT = this.raySphereIntersectDist(
        rayOrigin.x,
        rayOrigin.y,
        rayOrigin.z,
        rayDir.x,
        rayDir.y,
        rayDir.z,
        h.x,
        hGroundY + 1.46,
        h.z,
        0.25
      );
      const chestT = this.raySphereIntersectDist(
        rayOrigin.x,
        rayOrigin.y,
        rayOrigin.z,
        rayDir.x,
        rayDir.y,
        rayDir.z,
        h.x,
        hGroundY + 0.98,
        h.z,
        0.38
      );
      const legsT = this.raySphereIntersectDist(
        rayOrigin.x,
        rayOrigin.y,
        rayOrigin.z,
        rayDir.x,
        rayDir.y,
        rayDir.z,
        h.x,
        hGroundY + 0.52,
        h.z,
        0.32
      );

      let candT: number | null = null;
      let candHead = false;
      if (headT !== null && (chestT === null || headT <= chestT + 0.24)) {
        candT = headT;
        candHead = true;
      } else if (chestT !== null) {
        candT = chestT;
      } else if (legsT !== null) {
        candT = legsT;
      }

      if (candT === null) continue;
      const worldPt = rayOrigin.clone().addScaledVector(rayDir, candT);
      const muzzleDist = muzzleOrigin.distanceTo(worldPt);
      if (muzzleDist > weapon.range || muzzleDist >= bestHitDist) continue;
      if (this.isSegmentBlockedByBuilding(muzzleOrigin.x, muzzleOrigin.z, h.x, h.z) !== null) {
        continue;
      }
      bestTarget = h;
      bestHitDist = muzzleDist;
      bestIsHeadshot = candHead;
      bestHitPt = worldPt;
    }

    // 2. Touch aim-assist fallback (body shot only; never auto-headshots)
    if (!bestTarget && useAimAssist) {
      let bestScore = 0.86;
      for (const h of this.hitmen) {
        const hGroundY = getCityGroundElevation(h.x, h.z, 0.08);
        const toH = new THREE.Vector3(
          h.x - muzzleOrigin.x,
          hGroundY + 1.0 - muzzleOrigin.y,
          h.z - muzzleOrigin.z
        );
        const d = toH.length();
        if (d > weapon.range || d < 0.3) continue;
        toH.divideScalar(d);
        const dot = rayDir.dot(toH);
        if (
          dot > bestScore &&
          this.isSegmentBlockedByBuilding(muzzleOrigin.x, muzzleOrigin.z, h.x, h.z) === null
        ) {
          bestScore = dot;
          bestTarget = h;
          bestHitDist = d;
          bestIsHeadshot = false;
          bestHitPt = new THREE.Vector3(h.x, hGroundY + 1.0, h.z);
        }
      }
    }

    const aimDir = bestHitPt
      ? bestHitPt.clone().sub(muzzleOrigin).normalize()
      : rayDir.clone();
    let hitPoint = muzzleOrigin.clone().addScaledVector(aimDir, weapon.range);
    const wallDist = this.isSegmentBlockedByBuilding(
      muzzleOrigin.x,
      muzzleOrigin.z,
      hitPoint.x,
      hitPoint.z
    );

    if (bestTarget && bestHitPt && (wallDist === null || bestHitDist <= wallDist)) {
      hitPoint = bestHitPt;
      this.spawnTracer(muzzleOrigin, hitPoint, weapon.tracerColor);
      this.spawnImpactSparks(
        hitPoint.x,
        hitPoint.y,
        hitPoint.z,
        bestIsHeadshot ? '#991b1b' : '#dc2626',
        bestIsHeadshot ? 11 : 7
      );
      ps1Audio.playHitConfirm();

      // Headshots are instant-kill; body shots strictly cap below full-HP hitman survivability so no 1-shot body kills occur
      const dealtDamage = bestIsHeadshot ? Math.max(bestTarget.hp, weapon.damage * 3.0) : weapon.damage;
      bestTarget.hp = Math.max(0, bestTarget.hp - dealtDamage);
      bestTarget.hitFlashTimer = 0.14;
      const ratio = Math.max(0.02, bestTarget.hp / bestTarget.maxHp);
      bestTarget.hpFill.scale.x = ratio;
      bestTarget.hpFill.position.x = -(1 - ratio) * 0.38;

      if (bestTarget.hp <= 0) {
        const hGroundY = getCityGroundElevation(bestTarget.x, bestTarget.z, 0.08);
        this.spawnHitmanGore(bestTarget.x, hGroundY, bestTarget.z, bestIsHeadshot);
        const bounty = bestTarget.bountyLTC;
        this.cityGroup.remove(bestTarget.group);
        bestTarget.rig.dispose();
        bestTarget.hpFill.geometry.dispose();
        (bestTarget.hpFill.material as THREE.Material).dispose();
        bestTarget.hpBg.geometry.dispose();
        (bestTarget.hpBg.material as THREE.Material).dispose();
        bestTarget.telegraphOrb.geometry.dispose();
        (bestTarget.telegraphOrb.material as THREE.Material).dispose();
        this.hitmen = this.hitmen.filter((item) => item.id !== bestTarget!.id);
        this.callbacks.onHitmanDefeated?.(bounty, bestIsHeadshot);
      }
    } else {
      if (wallDist !== null) {
        hitPoint = muzzleOrigin.clone().addScaledVector(aimDir, wallDist);
        this.spawnImpactSparks(hitPoint.x, hitPoint.y, hitPoint.z, '#e2e8f0', 4);
      }
      this.spawnTracer(muzzleOrigin, hitPoint, weapon.tracerColor);
    }

    return true;
  }

  private spawnHitmanSquad(count: number, hp: number, damage: number, bountyLTC: number, tierLabel: string) {
    // Pick a clear sidewalk node 16m-32m away from player
    const allNodes = Object.values(CITY_SIDEWALK_NODES);
    const candidates = allNodes.filter((n) => {
      const d = Math.hypot(n.x - this.playerX, n.z - this.playerZ);
      return d >= 16 && d <= 34;
    });
    const pool = candidates.length > 0 ? candidates : allNodes;
    const anchor = pool[Math.floor(Math.random() * pool.length)];

    for (let i = 0; i < count; i++) {
      this.hitmanSeq += 1;
      const offsetPos = resolveCircleCollisions(
        anchor.x + (i % 2 === 0 ? -0.9 : 0.9),
        anchor.z + (i > 1 ? 1.1 : -0.7),
        0.44,
        getCitizenAvoidColliders(this.latestState),
        CITY_BOUNDS
      );

      const group = new THREE.Group();
      const rig = buildCharacterRig(
        {
          gender: 'male',
          skinTone: '#d4a582',
          hairOrHat: 'buzz',
          hairColor: '#18181b',
          eyeStyle: 'focused',
          facialHair: 'none',
          glasses: 'shades',
          outfitColor: '#18181b',
        },
        {
          withBackpack: false,
          withLocatorRing: false,
          pantsColor: '#09090b',
          bootColor: '#09090b',
          weaponColor: '#be123c',
          isCultHitman: true,
        }
      );

      const hpBg = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.09, 0.03),
        new THREE.MeshBasicMaterial({ color: '#18181b' })
      );
      hpBg.position.set(0, 1.84, 0);

      const hpFill = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.06, 0.04),
        new THREE.MeshBasicMaterial({ color: '#e11d48' })
      );
      hpFill.position.set(0, 1.84, 0.01);

      const telegraphOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 6, 6),
        new THREE.MeshBasicMaterial({ color: '#fb7185' })
      );
      telegraphOrb.position.set(-0.28, 0.96, 0.34);
      telegraphOrb.visible = false;

      group.add(rig.group, hpBg, hpFill, telegraphOrb);
      group.position.set(offsetPos.x, 0.08, offsetPos.z);
      this.cityGroup.add(group);

      this.hitmen.push({
        id: `veil_${this.hitmanSeq}`,
        group,
        rig,
        hpFill,
        hpBg,
        telegraphOrb,
        x: offsetPos.x,
        z: offsetPos.z,
        yaw: 0,
        walkPhase: i * 0.9,
        speed: 3.45 + Math.random() * 0.55,
        hp,
        maxHp: hp,
        damage,
        bountyLTC,
        fireCooldown: 1.6 + i * 0.45,
        windupTimer: 0,
        meleeCooldown: 0,
        hitFlashTimer: 0,
      });
    }

    ps1Audio.playAlertPop();
    this.callbacks.onHitmanAmbush?.(count, tierLabel);
  }

  private updateHitmen(dt: number, elapsed: number) {
    if (
      this.activeZone !== 'city' ||
      this.isCinematicCamera ||
      this.latestState.paused ||
      this.latestState.raid.active ||
      this.latestState.isArrested ||
      !this.latestState.story?.introSeen ||
      Boolean(this.latestState.story?.pendingClinicNotice)
    ) {
      return;
    }

    const threat = getCultThreatTier(this.latestState);
    const curDayFloat = this.latestState.day + this.latestState.dayProgress / 100;
    const lastAmbushFloat = this.latestState.story?.lastHitmanAmbushDayFloat ?? -2.0;
    const cooldownElapsed = curDayFloat - lastAmbushFloat >= 3.0;

    if (cooldownElapsed && this.hitmen.length === 0) {
      this.hitmanSpawnTimer -= dt * this.latestState.simSpeed;
      if (this.hitmanSpawnTimer <= 0) {
        this.hitmanSpawnTimer = 28 + Math.random() * 52;
        if (Math.random() < 0.65) {
          const count =
            threat.squadMax <= 1 ? 1 : 1 + Math.floor(Math.random() * threat.squadMax);
          this.spawnHitmanSquad(
            count,
            threat.hitmanHP,
            threat.hitmanDamage,
            threat.bountyLTC,
            threat.label
          );
        }
      }
    }

    for (let hi = this.hitmen.length - 1; hi >= 0; hi--) {
      const h = this.hitmen[hi];
      if (!h) continue;
      const dx = this.playerX - h.x;
      const dz = this.playerZ - h.z;
      const dist = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(dx, dz);
      h.yaw = targetYaw;

      const blocked = this.isSegmentBlockedByBuilding(h.x, h.z, this.playerX, this.playerZ) !== null;
      const inShootRange = dist <= 11.5 && dist >= 2.1 && !blocked;

      if (h.hitFlashTimer > 0) {
        h.hitFlashTimer = Math.max(0, h.hitFlashTimer - dt);
      }
      if (h.meleeCooldown > 0) {
        h.meleeCooldown = Math.max(0, h.meleeCooldown - dt);
      }

      if (h.windupTimer > 0) {
        h.windupTimer = Math.max(0, h.windupTimer - dt);
        h.telegraphOrb.visible = true;
        h.telegraphOrb.scale.setScalar(0.9 + Math.sin(elapsed * 26) * 0.3);
        h.rig.rightArm.rotation.x = -1.35;
        if (h.windupTimer === 0) {
          h.telegraphOrb.visible = false;
          // Fire crimson bolt from hitman's right hand (-X local) toward player
          const bx = h.x - Math.cos(h.yaw) * 0.24 + Math.sin(h.yaw) * 0.44;
          const by = getCityGroundElevation(h.x, h.z, 0.08) + 1.05;
          const bz = h.z + Math.sin(h.yaw) * 0.24 + Math.cos(h.yaw) * 0.44;
          const tx = this.playerX - bx;
          const ty = (this.playerY + 1.0) - by;
          const tz = this.playerZ - bz;
          const len = Math.max(0.01, Math.hypot(tx, ty, tz));
          const spd = 21;
          const boltMesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 6, 6),
            new THREE.MeshBasicMaterial({ color: '#f43f5e' })
          );
          boltMesh.position.set(bx, by, bz);
          this.cityGroup.add(boltMesh);
          this.enemyBolts.push({
            mesh: boltMesh,
            x: bx,
            y: by,
            z: bz,
            vx: (tx / len) * spd,
            vy: (ty / len) * spd,
            vz: (tz / len) * spd,
            damage: h.damage,
            life: 1.5,
          });
          ps1Audio.playGunshot('compact_9mm');
          h.fireCooldown = 1.9 + Math.random() * 0.7;
        }
      } else if (!inShootRange && dist > 1.35) {
        const step = h.speed * dt;
        const hitmanDyn: Array<{ x: number; z: number; r: number }> = [];
        for (let ci = 0; ci < this.trafficCars.length; ci++) {
          hitmanDyn.push({ x: this.trafficCars[ci].x, z: this.trafficCars[ci].z, r: 1.55 });
        }
        const steeredHit = steerClearStep(
          h.x,
          h.z,
          this.playerX,
          this.playerZ,
          step,
          0.42,
          getCitizenAvoidColliders(this.latestState),
          CITY_BOUNDS,
          hi % 2 === 0 ? 1 : -1,
          hitmanDyn
        );
        h.x = steeredHit.x;
        h.z = steeredHit.z;
        h.yaw = Math.atan2(steeredHit.dirX, steeredHit.dirZ);

        h.walkPhase += dt * 8.5;
        const swing = Math.sin(h.walkPhase) * 0.46;
        h.rig.leftLeg.rotation.x = swing;
        h.rig.rightLeg.rotation.x = -swing;
        h.rig.leftArm.rotation.x = -swing * 0.6;
        h.rig.rightArm.rotation.x = -0.35 + swing * 0.25;
      } else {
        h.rig.leftLeg.rotation.x = THREE.MathUtils.damp(h.rig.leftLeg.rotation.x, 0, 10, dt);
        h.rig.rightLeg.rotation.x = THREE.MathUtils.damp(h.rig.rightLeg.rotation.x, 0, 10, dt);
        h.rig.rightArm.rotation.x = -1.1;

        if (dist <= 1.5 && h.meleeCooldown <= 0) {
          h.meleeCooldown = 1.4;
          ps1Audio.playHitHurt();
          this.callbacks.onPlayerDamaged?.(Math.max(8, Math.round(h.damage * 0.65)));
          if (
            this.latestState.paused ||
            Boolean(this.latestState.story?.pendingClinicNotice) ||
            this.hitmen.length === 0
          ) {
            return;
          }
        } else if (inShootRange) {
          h.fireCooldown -= dt;
          if (h.fireCooldown <= 0) {
            h.windupTimer = 0.55;
          }
        }
      }

      const groundY = getCityGroundElevation(h.x, h.z, 0.08);
      h.group.position.set(h.x, groundY, h.z);
      h.group.rotation.y = h.yaw;
      h.hpBg.lookAt(this.camera.position);
      h.hpFill.lookAt(this.camera.position);
    }
  }

  private updateProjectiles(dt: number) {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.recoilAnimTimer > 0) this.recoilAnimTimer = Math.max(0, this.recoilAnimTimer - dt);
    if (this.aimHoldTimer > 0) this.aimHoldTimer = Math.max(0, this.aimHoldTimer - dt);

    for (let i = this.bulletTracers.length - 1; i >= 0; i--) {
      const t = this.bulletTracers[i];
      t.life -= dt;
      const mat = t.line.material as THREE.LineBasicMaterial;
      mat.opacity = Math.max(0, t.life / t.maxLife);
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        mat.dispose();
        this.bulletTracers.splice(i, 1);
      }
    }

    for (let i = this.combatSparks.length - 1; i >= 0; i--) {
      const p = this.combatSparks[i];
      p.life -= dt;
      p.vy -= 11.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.groundY !== undefined && p.mesh.position.y <= p.groundY) {
        p.mesh.position.y = p.groundY;
        if ((p.bouncesLeft ?? 0) > 0) {
          p.bouncesLeft = (p.bouncesLeft ?? 0) - 1;
          p.vy = Math.abs(p.vy) * 0.38;
          p.vx *= 0.52;
          p.vz *= 0.52;
        } else {
          p.vx *= 0.72;
          p.vz *= 0.72;
          p.vy = 0;
        }
      }
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.combatSparks.splice(i, 1);
      }
    }

    for (let i = this.gorePools.length - 1; i >= 0; i--) {
      const pool = this.gorePools[i];
      pool.life -= dt;
      const mat = pool.mesh.material as THREE.MeshBasicMaterial;
      if (pool.life < 3.0) {
        mat.opacity = Math.max(0, (pool.life / 3.0) * 0.88);
      }
      if (pool.life <= 0) {
        this.cityGroup.remove(pool.mesh);
        pool.mesh.geometry.dispose();
        mat.dispose();
        this.gorePools.splice(i, 1);
      }
    }

    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      if (!b) continue;
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);

      let remove = b.life <= 0 || this.activeZone !== 'city';
      if (!remove) {
        for (const box of CITY_COLLIDERS_3F) {
          if (b.x >= box.minX && b.x <= box.maxX && b.z >= box.minZ && b.z <= box.maxZ) {
            remove = true;
            this.spawnImpactSparks(b.x, b.y, b.z, '#f43f5e', 4);
            break;
          }
        }
      }
      if (!remove) {
        const dp = Math.hypot(b.x - this.playerX, b.z - this.playerZ);
        if (dp < 0.58 && Math.abs(b.y - (this.playerY + 1.0)) < 0.9) {
          remove = true;
          ps1Audio.playHitHurt();
          this.spawnImpactSparks(this.playerX, this.playerY + 1.0, this.playerZ, '#ef4444', 6);
          this.callbacks.onPlayerDamaged?.(b.damage);
          // Guard against clearHitmen() clearing enemyBolts mid-loop on 0-HP rescue
          if (this.enemyBolts.length === 0) {
            return;
          }
        }
      }

      if (remove) {
        this.cityGroup.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        const idx = this.enemyBolts.indexOf(b);
        if (idx !== -1) this.enemyBolts.splice(idx, 1);
      }
    }
  }

  private updateGrowLightFade(dt: number) {
    const fade = this.growLightRigFade;
    if (!fade) return;

    if (this.activeZone !== 'interior' || this.isCinematicCamera) {
      fade.currentFade = 1;
      for (const mat of fade.solidMats) {
        mat.opacity = 1;
        mat.depthWrite = true;
      }
      if (fade.coneMat) fade.coneMat.opacity = 0.11;
      return;
    }

    const underneath =
      this.playerX >= fade.minX &&
      this.playerX <= fade.maxX &&
      this.playerZ >= fade.minZ &&
      this.playerZ <= fade.maxZ;

    let occluded = false;
    if (!underneath) {
      const playerChest = this.tempVec.set(this.playerX, 0.95, this.playerZ);
      const dir = this.tempVec2.subVectors(playerChest, this.camera.position);
      const distToPlayer = dir.length();
      if (distToPlayer > 0.1) {
        dir.divideScalar(distToPlayer);
        this.tempRay.set(this.camera.position, dir);
        const hit = this.tempRay.intersectBox(fade.rigBox, this.tempHitPt);
        if (hit && hit.distanceTo(this.camera.position) < distToPlayer - 0.15) {
          occluded = true;
        }
      }
    }

    const targetFade = underneath || occluded ? 0.16 : 1.0;
    fade.currentFade = THREE.MathUtils.damp(fade.currentFade, targetFade, 12, dt);
    const writeDepth = fade.currentFade >= 0.94;
    for (const mat of fade.solidMats) {
      mat.opacity = fade.currentFade;
      mat.depthWrite = writeDepth;
    }
    if (fade.coneMat) {
      const t = Math.max(0, Math.min(1, (fade.currentFade - 0.16) / 0.84));
      fade.coneMat.opacity = 0.015 + (0.11 - 0.015) * t;
    }
  }

  private resolveNearbyPrompt() {
    this.updateHoverTarget();
    this.updateLayoutHoverGhost();

    if (this.interiorLayoutMode && this.activeZone === 'interior') {
      this.currentPrompt = null;
      this.targetRing.visible = false;
      this.renderer.domElement.style.cursor = 'cell';
      if (this.lastPromptKey !== '') {
        this.lastPromptKey = '';
        this.callbacks.onNearbyPromptChange(null);
      }
      return;
    }

    let best: NearbyPrompt | null = null;
    let ringX = 0;
    let ringZ = 0;
    let ringColor = '#22c55e';

    if (this.hoveredInteract) {
      best = this.buildPromptFromMeta(this.hoveredInteract);
      ringX = this.hoveredInteract.x;
      ringZ = this.hoveredInteract.z;
      ringColor = best?.inReach ? '#22c55e' : '#f59e0b';
    } else {
      let bestDist = Infinity;

      if (this.activeZone === 'city') {
        for (const portal of Object.values(FACILITY_PORTALS)) {
          if (Math.abs(this.playerY - portal.y) > 1.9) continue;
          const dPortal = Math.hypot(this.playerX - portal.x, this.playerZ - portal.z);
          if (dPortal < 2.3 && dPortal < bestDist) {
            const propDef = getGrowPropertyDef(portal.propertyId);
            const unlocked = Boolean(this.latestState.sites?.[portal.propertyId]?.unlocked);
            best = unlocked
              ? {
                  type: 'enter_facility',
                  id: portal.propertyId,
                  actionText: `Enter ${propDef.name}`,
                  subText: `${propDef.kindLabel} · Step inside (${propDef.maxGrowSlots} bays)`,
                  hovered: false,
                  inReach: true,
                  distanceMeters: dPortal,
                }
              : {
                  type: 'enter_facility',
                  id: `lease_${portal.propertyId}`,
                  actionText: `Lease ${propDef.name} (${propDef.depositLTC.toFixed(2)} LTC)`,
                  subText: `FOR LEASE (${propDef.kindLabel}) · ${propDef.maxGrowSlots} bays · ${propDef.baseStealth}% Stealth`,
                  hovered: false,
                  inReach: true,
                  distanceMeters: dPortal,
                };
            bestDist = dPortal;
            ringX = portal.x;
            ringZ = portal.z;
          }
        }

        for (const spot of DISTRIBUTOR_SPOTS) {
          if (spot.distributorId === 'dist_dante' && !this.latestState.story?.danteNotified) {
            continue;
          }
          const d = Math.hypot(this.playerX - spot.x, this.playerZ - spot.z);
          if (d < 2.35 && d < bestDist) {
            const distDef = DISTRIBUTORS.find((x) => x.id === spot.distributorId);
            const tierIdx = this.getHighestUnlockedIdx();
            const unlocked = distDef
              ? FACILITY_ORDER.indexOf(distDef.tierRequired) <= tierIdx
              : false;
            if (distDef && spot.distributorId === 'dist_dante' && !this.latestState.story?.danteMet) {
              best = {
                type: 'distributor',
                id: `talk_${distDef.id}`,
                actionText: `Meet ${distDef.name} (First Harvest Intro)`,
                subText: `${spot.spotName} · Shake hands & unlock direct Phone selling`,
                hovered: false,
                inReach: true,
                distanceMeters: d,
              };
            } else if (distDef && !unlocked) {
              const reqTier = FACILITY_TIERS[distDef.tierRequired];
              best = {
                type: 'distributor',
                id: `talk_${distDef.id}`,
                actionText: `${distDef.name} (Requires ${reqTier.name})`,
                subText: `Walk to any ${reqTier.name} doorway (${reqTier.depositLTC.toFixed(1)} LTC) to sign lease on-site`,
                hovered: false,
                inReach: true,
                distanceMeters: d,
              };
            } else if (distDef) {
              const inv = this.latestState.inventory;
              const vaultUnits =
                inv.driedFlowerGrams + inv.curedFlowerGrams + inv.oilGrams + inv.ediblesUnits;
              const shiftInfo = getDistributorShiftInfo(distDef.id, this.latestState.dayProgress);
              const hasVaultStock = vaultUnits >= 0.5;
              best = {
                type: 'distributor',
                id: `talk_${distDef.id}`,
                actionText: hasVaultStock
                  ? `Sell Vault Stock to ${distDef.name}`
                  : `Check In with ${distDef.name}`,
                subText: `${spot.spotName} · ${shiftInfo.badgeLabel}${
                  hasVaultStock ? ' · Instant Direct P2P Sales' : ' · Harvest & process stock indoors'
                }`,
                hovered: false,
                inReach: true,
                distanceMeters: d,
              };
            }
            bestDist = d;
            ringX = spot.x;
            ringZ = spot.z;
          }
        }

        const dArms = Math.hypot(
          this.playerX - ARMS_DEALER_SPOT.interactX,
          this.playerZ - ARMS_DEALER_SPOT.interactZ
        );
        if (dArms < 2.65 && dArms < bestDist) {
          best = {
            type: 'arms_dealer',
            id: ARMS_DEALER_SPOT.id,
            actionText: `Browse ${ARMS_DEALER_SPOT.shopName}`,
            subText: `${ARMS_DEALER_SPOT.dealerName} · Shotguns, Rifles, Marksman DMR & SAW`,
            hovered: false,
            inReach: true,
            distanceMeters: dArms,
          };
          bestDist = dArms;
          ringX = ARMS_DEALER_SPOT.interactX;
          ringZ = ARMS_DEALER_SPOT.interactZ;
          ringColor = '#f97316';
        }

        const dDoc = Math.hypot(this.playerX - DOCTOR_HASH_SPOT.x, this.playerZ - DOCTOR_HASH_SPOT.z);
        if (Math.abs(this.playerY - DOCTOR_HASH_SPOT.y) <= 1.8 && dDoc < 2.65 && dDoc < bestDist) {
          const openCount = this.latestState.doctorHash?.activeContracts?.length ?? 0;
          const done = this.latestState.doctorHash?.contractsCompleted ?? 0;
          best = {
            type: 'doctor_hash',
            id: DOCTOR_HASH_SPOT.id,
            actionText: 'Speak with Doctor Hash (Mercy Clinic)',
            subText: `${openCount} active medical contracts · ${done} fulfilled${
              this.latestState.doctorHash?.freeClinicUnlocked ? ' · Free Clinic Care' : ''
            }`,
            hovered: false,
            inReach: true,
            distanceMeters: dDoc,
          };
          bestDist = dDoc;
          ringX = DOCTOR_HASH_SPOT.x;
          ringZ = DOCTOR_HASH_SPOT.z;
          ringColor = '#10b981';
        }

        const dTasha = Math.hypot(this.playerX - TASHA_MINING_SPOT.x, this.playerZ - TASHA_MINING_SPOT.z);
        if (Math.abs(this.playerY - TASHA_MINING_SPOT.y) <= 1.8 && dTasha < 2.65 && dTasha < bestDist) {
          const tier = this.latestState.tashaMining?.tier ?? 0;
          const tierDef = TASHA_MINING_TIERS.find((t) => t.tier === tier);
          best = {
            type: 'tasha_mining',
            id: TASHA_MINING_SPOT.id,
            actionText:
              tier > 0
                ? `Inspect Oak Co-Op Mining (Tier ${tier})`
                : 'Talk to Tasha (Oak & 4th LTC Co-Op)',
            subText: tierDef
              ? `${tierDef.name} · +${tierDef.dailyPayoutLTC.toFixed(2)} LTC/day passive hash`
              : 'Fund community Litecoin hash rigs for passive daily LTC',
            hovered: false,
            inReach: true,
            distanceMeters: dTasha,
          };
          bestDist = dTasha;
          ringX = TASHA_MINING_SPOT.x;
          ringZ = TASHA_MINING_SPOT.z;
          ringColor = '#38bdf8';
        }

        for (const spot of CITY_BUSINESS_SPOTS) {
          const spotY = spot.y ?? 0.09;
          if (Math.abs(this.playerY - spotY) > 2.1) continue;
          const d = Math.hypot(this.playerX - spot.x, this.playerZ - spot.z);
          if (d < 2.6 && d < bestDist) {
            const def = CITY_BUSINESSES.find((b) => b.id === spot.businessId);
            if (def) {
              const st = this.latestState.ownedBusinesses?.[spot.businessId];
              const level = st?.level ?? 0;
              const reqTier = getBusinessUnlockTier(spot.businessId);
              const unlocked = level > 0 || isBusinessUnlockedByGrowth(this.latestState, spot.businessId);
              const isGrant = def.ownershipModel === 'local_grant';
              best = {
                type: 'city_business',
                id: spot.businessId,
                actionText:
                  level > 0
                    ? level >= 3
                      ? `Inspect ${def.name} (Max Lv.3)`
                      : isGrant
                      ? `Expand Grant · ${def.name} (Lv.${level} -> Lv.${level + 1})`
                      : `Upgrade ${def.name} (Lv.${level} -> Lv.${level + 1})`
                    : unlocked
                    ? isGrant
                      ? `Fund Micro-Grant: ${def.name} (${def.buyCostLTC.toFixed(2)} LTC)`
                      : `Buy / Renovate ${def.name} (${def.buyCostLTC.toFixed(2)} LTC)`
                    : `${def.name} (Unlocks at Town Growth Tier ${reqTier})`,
                subText:
                  level > 0
                    ? `Paying +${def.dailyNetProfitLTC[level - 1].toFixed(2)} LTC/day · ${def.jobsSupported[level - 1]} jobs${
                        isGrant && def.ownerName ? ` · Owner: ${def.ownerName}` : ''
                      }`
                    : unlocked
                    ? isGrant
                      ? `Owner ${def.ownerName || 'Local'}: +${def.dailyNetProfitLTC[0].toFixed(2)} LTC/day share · +${
                          def.vitalityBonus ?? 4
                        }% vitality`
                      : `+${def.dailyNetProfitLTC[0].toFixed(2)} LTC/day net · ${def.jobsSupported[0]} local jobs`
                    : `Repair city districts & grow population to open this storefront`,
                hovered: false,
                inReach: true,
                distanceMeters: d,
              };
              bestDist = d;
              ringX = spot.x;
              ringZ = spot.z;
            }
          }
        }

        for (const spot of BUILDING_RENOVATION_SPOTS) {
          const d = Math.hypot(this.playerX - spot.x, this.playerZ - spot.z);
          if (d < 2.7 && d < bestDist) {
            const def = BUILDING_RENOVATIONS.find((b) => b.buildingId === spot.buildingId);
            if (def) {
              const lvl = this.latestState.buildingUpgrades?.[spot.buildingId] ?? 0;
              best = {
                type: 'building_renovation',
                id: spot.buildingId,
                actionText:
                  lvl >= 3
                    ? `Inspect ${def.name} (Max Lv.3)`
                    : `Renovate ${def.name} (Lv.${lvl} -> Lv.${lvl + 1} · ${def.upgradeCosts[lvl].toFixed(2)} LTC)`,
                subText:
                  lvl > 0
                    ? `Rent +${def.dailyRentLTC[lvl - 1].toFixed(2)} LTC/day · +${def.stealthBonus[lvl - 1]} Cover`
                    : `Upgrade facade for +${def.dailyRentLTC[0].toFixed(2)} LTC/day rent & cover`,
                hovered: false,
                inReach: true,
                distanceMeters: d,
              };
              bestDist = d;
              ringX = spot.x;
              ringZ = spot.z;
            }
          }
        }

        for (const spot of CIVIC_LOT_SPOTS) {
          const d = Math.hypot(this.playerX - spot.x, this.playerZ - spot.z);
          if (d < 2.9 && d < bestDist) {
            const def = CITY_UPGRADES.find((u) => u.id === spot.upgradeId);
            if (def) {
              const lvl = this.getCivicLevel(this.latestState, spot.upgradeId);
              const nextCost = lvl === 0 ? def.costLTC : def.upgradeCosts[lvl - 1];
              best = {
                type: 'civic_lot',
                id: spot.upgradeId,
                actionText:
                  lvl >= 3
                    ? `Inspect ${def.name} (Max Lv.3)`
                    : lvl > 0
                    ? `Upgrade ${def.name} (Lv.${lvl} -> Lv.${lvl + 1} · ${nextCost.toFixed(2)} LTC)`
                    : `Build ${def.name} (${def.costLTC.toFixed(2)} LTC)`,
                subText: lvl > 0 ? `${def.levelNames[lvl - 1]} · ${def.levelPerks[lvl - 1]}` : def.perkLabel,
                hovered: false,
                inReach: true,
                distanceMeters: d,
              };
              bestDist = d;
              ringX = spot.x;
              ringZ = spot.z;
            }
          }
        }

        for (const cop of this.cops) {
          const d = Math.hypot(this.playerX - cop.x, this.playerZ - cop.z);
          if (d < 3.0 && d < bestDist) {
            const curDayFloat = this.latestState.day + this.latestState.dayProgress / 100;
            const bribedUntil = this.latestState.copBribes?.[cop.id] ?? 0;
            const isBribed = bribedUntil > curDayFloat + 0.05;
            const cost = getStreetCopBribeCost(this.latestState);
            best = {
              type: 'police_cop',
              id: cop.id,
              actionText: isBribed
                ? 'Officer Paid Off (Looking Away)'
                : `Bribe Patrol Officer (From ${cost.toFixed(3)} LTC)`,
              subText: isBribed
                ? `Safe passage for ${((bribedUntil - curDayFloat) * 24).toFixed(0)}h`
                : 'Choose 1d, 3d, or 7d hush pass',
              hovered: false,
              inReach: true,
              distanceMeters: d,
            };
            bestDist = d;
            ringX = cop.x;
            ringZ = cop.z;
            ringColor = isBribed ? '#38bdf8' : '#f59e0b';
          }
        }

        // Enterable renovated/owned building doorways & always-open rooftop structures
        for (const v of VENUE_DEFS) {
          if (v.openAirOnly) continue;
          const portalY = v.doorY ?? 0;
          if (Math.abs(this.playerY - portalY) > 1.9) continue;
          const lvl = getVenueLevel(this.latestState, v);
          if (lvl <= 0 && !v.alwaysEnterable) continue;
          const d = Math.hypot(this.playerX - v.doorX, this.playerZ - v.doorZ);
          if (d < 2.25 && d < bestDist) {
            best = {
              type: 'enter_venue',
              id: v.id,
              actionText: `Enter ${v.name}${lvl > 0 ? ` (Lv.${lvl})` : ' (Rooftop Deck)'}`,
              subText: `Meet ${v.npcName} · ${v.perkTitle}`,
              hovered: false,
              inReach: true,
              distanceMeters: d,
            };
            bestDist = d;
            ringX = v.doorX;
            ringZ = v.doorZ;
            ringColor = '#34d399';
          }
        }

        // Open-air Greenway Park Ranger perk
        const parkVenue = getVenueById('greenwayPark');
        if (parkVenue && getVenueLevel(this.latestState, parkVenue) >= 1) {
          const dPark = Math.hypot(this.playerX - parkVenue.doorX, this.playerZ - parkVenue.doorZ);
          if (dPark < 2.4 && dPark < bestDist) {
            const claimedToday =
              this.latestState.venuePerkUsedDay?.['greenwayPark'] === this.latestState.day;
            best = {
              type: 'venue_perk',
              id: 'greenwayPark',
              actionText: claimedToday
                ? `${parkVenue.npcName}: Collected Today`
                : `${parkVenue.npcName}: ${parkVenue.perkActionLabel}`,
              subText: claimedToday
                ? `Next park perk available Day ${this.latestState.day + 1}`
                : parkVenue.perkTitle,
              hovered: false,
              inReach: true,
              distanceMeters: dPark,
            };
            bestDist = dPark;
            ringX = parkVenue.doorX;
            ringZ = parkVenue.doorZ;
            ringColor = claimedToday ? '#64748b' : '#10b981';
          }
        }
      } else if (this.activeZone === 'venue') {
        const vid = this.latestState.activeVenueId;
        const v = vid ? getVenueById(vid) : undefined;
        const dExit = Math.hypot(this.playerX - this.venueExitPos.x, this.playerZ - this.venueExitPos.z);
        if (dExit < 1.9) {
          best = {
            type: 'exit_venue',
            id: vid || 'exit',
            actionText: 'Exit to City Streets',
            subText: v ? `Step out of ${v.name}` : undefined,
            hovered: false,
            inReach: true,
            distanceMeters: dExit,
          };
          bestDist = dExit;
          ringX = this.venueExitPos.x;
          ringZ = this.venueExitPos.z;
        }

        const dPerk = Math.hypot(this.playerX - this.venuePerkPos.x, this.playerZ - this.venuePerkPos.z);
        if (v && dPerk < 2.25 && dPerk < bestDist) {
          const claimedToday = this.latestState.venuePerkUsedDay?.[v.id] === this.latestState.day;
          best = {
            type: 'venue_perk',
            id: v.id,
            actionText: claimedToday
              ? `${v.npcName}: Collected Today`
              : `${v.npcName}: ${v.perkActionLabel}`,
            subText: claimedToday
              ? `Come back Day ${this.latestState.day + 1}`
              : v.perkTitle,
            hovered: false,
            inReach: true,
            distanceMeters: dPerk,
          };
          bestDist = dPerk;
          ringX = this.venuePerkPos.x;
          ringZ = this.venuePerkPos.z;
          ringColor = claimedToday ? '#64748b' : '#10b981';
        }

        const dUpg = Math.hypot(this.playerX - this.venueUpgradePos.x, this.playerZ - this.venueUpgradePos.z);
        if (v && dUpg < 2.15 && dUpg < bestDist) {
          const lvl = getVenueLevel(this.latestState, v);
          best = {
            type: 'venue_upgrade',
            id: v.id,
            actionText: `Upgrade ${v.name} (Lv.${lvl}/3)`,
            subText: 'Open Deed & Interior Terminal',
            hovered: false,
            inReach: true,
            distanceMeters: dUpg,
          };
          bestDist = dUpg;
          ringX = this.venueUpgradePos.x;
          ringZ = this.venueUpgradePos.z;
          ringColor = '#f59e0b';
        }
      } else {
        const dExit = Math.hypot(this.playerX - this.exitPos.x, this.playerZ - this.exitPos.z);
        if (dExit < 1.95) {
          best = {
            type: 'exit_facility',
            id: 'exit',
            actionText: 'Exit to City Streets',
            hovered: false,
            inReach: true,
            distanceMeters: dExit,
          };
          bestDist = dExit;
          ringX = this.exitPos.x;
          ringZ = this.exitPos.z;
        }

        const dDesk = Math.hypot(this.playerX - this.deskPos.x, this.playerZ - this.deskPos.z);
        if (dDesk < 2.05 && dDesk < bestDist) {
          best = {
            type: 'office_pc',
            id: 'pc',
            actionText: 'Open Workstation PC',
            subText: 'Electrum-LTC · Market · ChainFlow · Manual Saves',
            hovered: false,
            inReach: true,
            distanceMeters: dDesk,
          };
          bestDist = dDesk;
          ringX = this.deskPos.x;
          ringZ = this.deskPos.z;
        }

        const dBench = Math.hypot(this.playerX - this.benchPos.x, this.playerZ - this.benchPos.z);
        if (dBench < 2.25 && dBench < bestDist) {
          best = {
            type: 'processing',
            id: 'bench',
            actionText: 'Use Processing & Extraction Bench',
            subText: `Wet ${this.latestState.inventory.wetBudGrams.toFixed(1)}g · Trim ${this.latestState.inventory.trimGrams.toFixed(1)}g`,
            hovered: false,
            inReach: true,
            distanceMeters: dBench,
          };
          bestDist = dBench;
          ringX = this.benchPos.x;
          ringZ = this.benchPos.z;
        }

        for (const sp of this.slotPositions) {
          const d = Math.hypot(this.playerX - sp.x, this.playerZ - sp.z);
          if (d < 1.6 && d < bestDist) {
            const slot = this.latestState.growSlots[sp.index];
            if (slot) {
              best = {
                type: 'grow_slot',
                id: sp.index,
                actionText: this.formatSlotAction(slot),
                subText: this.formatSlotSubtext(slot),
                hovered: false,
                inReach: true,
                distanceMeters: d,
              };
              bestDist = d;
              ringX = sp.x;
              ringZ = sp.z;
            }
          }
        }
      }
    }

    this.currentPrompt = best;
    const canvas = this.renderer.domElement;
    if (this.isPointerLocked) {
      canvas.style.cursor = 'none';
    } else if (this.isDraggingCamera) {
      canvas.style.cursor = 'grabbing';
    } else if (this.hoveredInteract) {
      canvas.style.cursor = best?.inReach ? 'pointer' : 'not-allowed';
    } else {
      canvas.style.cursor = 'crosshair';
    }

    if (best) {
      this.targetRing.visible = true;
      this.targetRing.position.set(ringX, this.playerY + 0.06, ringZ);
      const targetMat = this.targetRing.material as THREE.MeshBasicMaterial;
      targetMat.color.set(ringColor);
      targetMat.opacity = best.inReach ? 0.46 : 0.22;
    } else {
      this.targetRing.visible = false;
    }

    const key = best
      ? `${best.type}:${best.id}:${best.actionText}:${best.hovered ? 1 : 0}:${best.inReach ? 1 : 0}`
      : '';
    if (key !== this.lastPromptKey) {
      this.lastPromptKey = key;
      this.callbacks.onNearbyPromptChange(best);
    }
  }

  private formatSlotAction(slot: GrowSlot): string {
    const bay = `Bay #${slot.index + 1}`;
    const tool = this.latestState.selectedTool;
    const resolved =
      tool !== 'auto'
        ? tool
        : slot.stage === 'empty'
        ? 'pot'
        : slot.stage === 'pot'
        ? 'soil'
        : slot.stage === 'soil'
        ? 'seed'
        : slot.stage === 'ready'
        ? 'harvest'
        : 'water';

    if (resolved === 'pot') return `${bay}: Place Grow Pot`;
    if (resolved === 'soil') return `${bay}: Fill Organic Soil`;
    if (resolved === 'seed') {
      return `${bay}: Plant ${STRAINS[this.latestState.selectedSeed].name}`;
    }
    if (resolved === 'harvest') return `${bay}: Harvest Ready Buds`;
    if (slot.water >= 35 || this.latestState.upgrades.irrigation !== 'manual') {
      return `${bay}: Growing (${Math.round(slot.growth)}%) · Top Off Water`;
    }
    return `${bay}: Water Plant (${Math.round(slot.water)}% · One-Time)`;
  }

  private formatSlotSubtext(slot: GrowSlot): string {
    if (slot.stage === 'empty') return `Empty pots: ${this.latestState.inventory.emptyPots}`;
    if (slot.stage === 'pot') return `Soil bags: ${this.latestState.inventory.soilBags}`;
    if (slot.stage === 'soil') {
      const s = this.latestState.selectedSeed;
      return `${STRAINS[s].name} seeds: ${this.latestState.inventory.seeds[s] || 0}`;
    }
    const name = slot.strainId ? STRAINS[slot.strainId].name : 'Plant';
    return `${name} · Growth ${Math.round(slot.growth)}% · Water ${Math.round(slot.water)}%`;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) return;
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateCityAmbience(dt: number, elapsed: number) {
    // 1. Drift dusk clouds smoothly
    for (let i = 0; i < this.skyCloudMeshes.length; i++) {
      const c = this.skyCloudMeshes[i];
      c.position.x += dt * (0.45 + (i % 3) * 0.16);
      if (c.position.x > 82) c.position.x = -82;
    }

    // 2. Cycle crossroads traffic signals (10.0s split: NS Green/Yellow then EW Green/Yellow)
    const cycle = elapsed % 10.0;
    const nsPhase: 'green' | 'yellow' | 'red' =
      cycle < 3.8 ? 'green' : cycle < 5.0 ? 'yellow' : 'red';
    const ewPhase: 'green' | 'yellow' | 'red' =
      cycle < 5.0 ? 'red' : cycle < 8.8 ? 'green' : 'yellow';

    for (const sig of this.trafficSignals) {
      sig.nsGreen.color.set(nsPhase === 'green' ? '#22c55e' : '#052e16');
      sig.nsYellow.color.set(nsPhase === 'yellow' ? '#facc15' : '#422006');
      sig.nsRed.color.set(nsPhase === 'red' ? '#ef4444' : '#450a0a');
      sig.ewGreen.color.set(ewPhase === 'green' ? '#22c55e' : '#052e16');
      sig.ewYellow.color.set(ewPhase === 'yellow' ? '#facc15' : '#422006');
      sig.ewRed.color.set(ewPhase === 'red' ? '#ef4444' : '#450a0a');
    }

    // 3. Move signal-aware right-hand-lane cruising traffic cars with spacing & smooth turning
    if (this.activeZone !== 'city' && !this.isCinematicCamera) return;
    if (this.latestState.paused || this.latestState.raid.active || this.latestState.isArrested) return;

    for (let ci = 0; ci < this.trafficCars.length; ci++) {
      const car = this.trafficCars[ci];
      const target = car.waypoints[car.wpIndex];
      const dx = target.x - car.x;
      const dz = target.z - car.z;
      const dist = Math.hypot(dx, dz);

      const ux = dist > 0.001 ? dx / dist : Math.sin(car.yaw);
      const uz = dist > 0.001 ? dz / dist : Math.cos(car.yaw);

      // Signal check at West Ave (x = -14, z = 0) & East Ave (x = 14, z = 0)
      let mustStop = false;
      if (Math.abs(ux) > Math.abs(uz) && Math.abs(car.z) < 3.5) {
        const sgnX = Math.sign(ux);
        for (const ix of [-14, 14]) {
          const ahead = (ix - car.x) * sgnX;
          if (ahead >= 4.4 && ahead <= 6.8 && ewPhase !== 'green') {
            mustStop = true;
            break;
          }
        }
      } else if (Math.abs(uz) > Math.abs(ux) && (Math.abs(car.x + 14) < 3.5 || Math.abs(car.x - 14) < 3.5)) {
        const sgnZ = Math.sign(uz);
        const ahead = (0 - car.z) * sgnZ;
        if (ahead >= 4.4 && ahead <= 6.8 && nsPhase !== 'green') {
          mustStop = true;
        }
      }

      // Queueing behind another vehicle in the same lane
      if (!mustStop) {
        for (let oi = 0; oi < this.trafficCars.length; oi++) {
          if (oi === ci) continue;
          const other = this.trafficCars[oi];
          const rx = other.x - car.x;
          const rz = other.z - car.z;
          const fwd = rx * ux + rz * uz;
          const lat = Math.abs(-rx * uz + rz * ux);
          if (fwd > 0.4 && fwd < 5.8 && lat < 1.55) {
            mustStop = true;
            break;
          }
        }
      }

      // Smart pedestrian/player yield only if player is ahead in path or dangerously close
      if (!mustStop && !this.isCinematicCamera && this.activeZone === 'city') {
        const px = this.playerX - car.x;
        const pz = this.playerZ - car.z;
        const pFwd = px * ux + pz * uz;
        const pLat = Math.abs(-px * uz + pz * ux);
        const dp = Math.hypot(px, pz);
        if ((pFwd > 0.2 && pFwd < 5.0 && pLat < 1.65) || dp < 2.2) {
          mustStop = true;
        }
      }

      const targetSpeed = mustStop ? 0 : car.speed;
      car.currentSpeed = THREE.MathUtils.damp(car.currentSpeed, targetSpeed, mustStop ? 9 : 4.5, dt);
      car.taillightMat.color.set(mustStop || car.currentSpeed < 1.2 ? '#ff3333' : '#991b1b');

      if (car.currentSpeed > 0.05) {
        if (dist < 0.45) {
          car.wpIndex = (car.wpIndex + 1) % car.waypoints.length;
        } else {
          const step = Math.min(dist, car.currentSpeed * dt);
          car.x += ux * step;
          car.z += uz * step;
          const targetYaw = Math.atan2(ux, uz);
          let yawDiff = targetYaw - car.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          car.yaw += yawDiff * Math.min(1, dt * 7.5);
        }
      }

      car.mesh.position.set(car.x, 0.02, car.z);
      car.mesh.rotation.y = car.yaw;
    }
  }

  private updateDayNightAtmosphere(dayProgress: number) {
    if (this.activeZone !== 'city' && !this.introFlyoverActive) return;

    // 0% = 06:00 AM, 25% = 12:00 PM (Noon), 50% = 06:00 PM (Dusk), 75% = 12:00 AM (Midnight)
    const p = ((dayProgress % 100) + 100) % 100;
    const angle = (p / 100) * Math.PI * 2; // 0 = sunrise East, PI/2 = noon, PI = sunset West, 3PI/2 = midnight
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle);

    const sunDir = this.skyMat.uniforms.uSunDir.value as THREE.Vector3;
    sunDir.set(sunX * 0.86, sunY * 0.78, -0.46).normalize();
    const moonDir = this.skyMat.uniforms.uMoonDir.value as THREE.Vector3;
    moonDir.set(-sunX * 0.82, -sunY * 0.72, 0.52).normalize();

    this.citySun.position.set(sunX * 42, Math.max(8, sunY * 44 + 8), -26);

    // Keyframe palette blend: Dawn (0), Day (25), Dusk (50), Night (75) — gritty smoky urban tones
    let horHexA = '#d98c5f';
    let horHexB = '#7da7c4';
    let midHexA = '#4e423d';
    let midHexB = '#4f86a8';
    let zenHexA = '#232833';
    let zenHexB = '#1e4b6e';
    let fogHexA = '#2b2826';
    let fogHexB = '#5d6b75';
    let sunColA = '#f5a95e';
    let sunColB = '#fff4d9';
    let hemiSkyA = '#94a3b8';
    let hemiSkyB = '#cbd5e1';
    let hemiGndA = '#2a1f1a';
    let hemiGndB = '#3f3b36';
    let t = 0;

    if (p < 25) {
      t = p / 25;
      horHexA = '#df945b';
      horHexB = '#7da7c4';
      midHexA = '#4e4440';
      midHexB = '#4f86a8';
      zenHexA = '#212630';
      zenHexB = '#1e4b6e';
      fogHexA = '#2d2a28';
      fogHexB = '#5f6d78';
      sunColA = '#f5a858';
      sunColB = '#fff6df';
      hemiSkyA = '#9ca3af';
      hemiSkyB = '#cbd5e1';
      hemiGndA = '#2d221d';
      hemiGndB = '#3d3935';
    } else if (p < 50) {
      t = (p - 25) / 25;
      horHexA = '#7da7c4';
      horHexB = '#cc6e42';
      midHexA = '#4f86a8';
      midHexB = '#4a3a37';
      zenHexA = '#1e4b6e';
      zenHexB = '#181d24';
      fogHexA = '#5f6d78';
      fogHexB = '#2b2624';
      sunColA = '#fff6df';
      sunColB = '#ef9349';
      hemiSkyA = '#cbd5e1';
      hemiSkyB = '#94a3b8';
      hemiGndA = '#3d3935';
      hemiGndB = '#2a1f1a';
    } else if (p < 75) {
      t = (p - 50) / 25;
      horHexA = '#cc6e42';
      horHexB = '#1d222b';
      midHexA = '#4a3a37';
      midHexB = '#14181f';
      zenHexA = '#181d24';
      zenHexB = '#0b0e13';
      fogHexA = '#2b2624';
      fogHexB = '#14171c';
      sunColA = '#ef9349';
      sunColB = '#7b8aa1';
      hemiSkyA = '#94a3b8';
      hemiSkyB = '#334155';
      hemiGndA = '#2a1f1a';
      hemiGndB = '#141619';
    } else {
      t = (p - 75) / 25;
      horHexA = '#1d222b';
      horHexB = '#df945b';
      midHexA = '#14181f';
      midHexB = '#4e4440';
      zenHexA = '#0b0e13';
      zenHexB = '#212630';
      fogHexA = '#14171c';
      fogHexB = '#2d2a28';
      sunColA = '#7b8aa1';
      sunColB = '#f5a858';
      hemiSkyA = '#334155';
      hemiSkyB = '#9ca3af';
      hemiGndA = '#141619';
      hemiGndB = '#2d221d';
    }

    const smoothT = t * t * (3 - 2 * t);
    const lerpCol = (hexA: string, hexB: string, out: THREE.Color) => {
      this.colorA.set(hexA);
      this.colorB.set(hexB);
      return out.copy(this.colorA).lerp(this.colorB, smoothT);
    };

    lerpCol(horHexA, horHexB, this.skyMat.uniforms.uHorizon.value as THREE.Color);
    lerpCol(midHexA, midHexB, this.skyMat.uniforms.uSkyMid.value as THREE.Color);
    lerpCol(zenHexA, zenHexB, this.skyMat.uniforms.uZenith.value as THREE.Color);

    const fogCol = lerpCol(fogHexA, fogHexB, this.colorC);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(fogCol);
    } else {
      this.scene.background = fogCol.clone();
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogCol);
      this.scene.fog.density = 0.0068 + Math.max(0, -sunY) * 0.0024;
    }

    lerpCol(sunColA, sunColB, this.citySun.color);
    const daylightFactor = THREE.MathUtils.clamp((sunY + 0.18) / 1.18, 0, 1);
    const nightFactor = 1 - daylightFactor;

    this.citySun.intensity = 0.55 + daylightFactor * 1.65;
    lerpCol(hemiSkyA, hemiSkyB, this.hemiLight.color);
    lerpCol(hemiGndA, hemiGndB, this.hemiLight.groundColor);
    this.hemiLight.intensity = 0.52 + daylightFactor * 0.55;
    this.rimLight.intensity = 0.38 + nightFactor * 0.34;

    this.skyMat.uniforms.uStarStrength.value = THREE.MathUtils.clamp((0.28 - sunY) * 1.8, 0, 1);

    const lampIntensity = 0.25 + nightFactor * 2.15;
    this.lampLightWest.intensity = lampIntensity;
    this.lampLightEast.intensity = lampIntensity;

    lerpCol('#fda4af', '#f1f5f9', this.colorC);
    if (nightFactor > 0.55) {
      this.colorC.lerp(this.colorB.set('#334155'), (nightFactor - 0.55) * 1.4);
    }
    this.cloudWarmMat.color.copy(this.colorC);
    this.cloudWarmMat.opacity = 0.22 + daylightFactor * 0.18;
    this.cloudMidMat.opacity = 0.2 + daylightFactor * 0.12;

    // Modulate real 3D building window emissives smoothly for night vs daytime (keep Lv.0 dark/broken!)
    const targetWinStep = Math.round((0.12 + nightFactor * 0.92) * 20) / 20;
    if (targetWinStep !== this.lastWindowEmissiveLevel) {
      this.lastWindowEmissiveLevel = targetWinStep;
      for (const bv of this.buildingVisuals) {
        bv.glassMat.emissiveIntensity = bv.lastLevel > 0 ? targetWinStep : 0;
      }
    }
  }

  private updatePlayerArmAndWeaponPose(dt: number) {
    if (!this.leftArm || !this.rightArm) return;

    const weaponDef = getEquippedWeaponDef(this.latestState.equippedWeaponId ?? null);
    const isAiming = Boolean(
      weaponDef &&
        !this.isCinematicCamera &&
        (this.isRightMouseAiming || this.mobileAimHeld || this.aimHoldTimer > 0)
    );
    this.aimBlend = THREE.MathUtils.damp(this.aimBlend, isAiming ? 1 : 0, 14, dt);
    const recoilKick =
      this.recoilAnimTimer > 0
        ? Math.sin((this.recoilAnimTimer / 0.16) * Math.PI) * 0.24
        : 0;

    if (!weaponDef) {
      const targetLeftX = !this.isGrounded ? -0.35 : -this.walkSwingState * 0.7;
      const targetRightX = !this.isGrounded ? 0.3 : this.walkSwingState * 0.7;
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, targetLeftX, 14, dt);
      this.leftArm.rotation.y = THREE.MathUtils.damp(this.leftArm.rotation.y, 0, 14, dt);
      this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, 0, 14, dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, targetRightX, 14, dt);
      this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 0, 14, dt);
      this.fpWeaponRoot.visible = false;
      return;
    }

    const twoHanded = isTwoHandedWeapon(weaponDef.id);
    const carryRightX = !this.isGrounded
      ? 0.18
      : twoHanded
      ? -0.22 + this.walkSwingState * 0.15
      : 0.08 + this.walkSwingState * 0.26;
    const carryRightZ = -0.17;
    const aimRightX = -1.48 + recoilKick;
    const aimRightZ = 0.04;

    this.rightArm.rotation.x = THREE.MathUtils.lerp(carryRightX, aimRightX, this.aimBlend);
    this.rightArm.rotation.z = THREE.MathUtils.lerp(carryRightZ, aimRightZ, this.aimBlend);

    if (this.playerGunGroup) {
      const carryGunX = twoHanded ? 0.26 : 0.18;
      const carryGunY = twoHanded ? -0.22 : 0;
      this.playerGunGroup.rotation.x = THREE.MathUtils.lerp(carryGunX, 0, this.aimBlend);
      this.playerGunGroup.rotation.y = THREE.MathUtils.lerp(carryGunY, 0, this.aimBlend);
    }

    const carryLeftX = !this.isGrounded ? -0.35 : -this.walkSwingState * 0.65;
    if (twoHanded) {
      const aimLeftX = -1.24 + recoilKick * 0.5;
      this.leftArm.rotation.x = THREE.MathUtils.lerp(carryLeftX, aimLeftX, this.aimBlend);
      this.leftArm.rotation.y = THREE.MathUtils.lerp(0, 0.62, this.aimBlend);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(0, 0.22, this.aimBlend);
    } else {
      const aimLeftX = -0.25 - this.walkSwingState * 0.22;
      this.leftArm.rotation.x = THREE.MathUtils.lerp(carryLeftX, aimLeftX, this.aimBlend);
      this.leftArm.rotation.y = THREE.MathUtils.damp(this.leftArm.rotation.y, 0, 14, dt);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(0, 0.06, this.aimBlend);
    }

    const showFpWeapon =
      !this.isCinematicCamera &&
      this.settings.cameraMode === 'first' &&
      !this.latestState.paused &&
      !this.latestState.raid.active &&
      !this.latestState.isArrested;
    this.fpWeaponRoot.visible = showFpWeapon;
    if (showFpWeapon) {
      const restX = 0.26;
      const restY = -0.21 + this.headBobOffset * 0.55;
      const restZ = -0.44;
      const aimX = 0.13;
      const aimY = -0.145;
      const aimZ = -0.36 + recoilKick * 0.16;
      this.fpWeaponRoot.position.set(
        THREE.MathUtils.lerp(restX, aimX, this.aimBlend),
        THREE.MathUtils.lerp(restY, aimY, this.aimBlend),
        THREE.MathUtils.lerp(restZ, aimZ, this.aimBlend)
      );
      this.fpWeaponRoot.rotation.set(
        THREE.MathUtils.lerp(-0.08, recoilKick * 0.35, this.aimBlend),
        THREE.MathUtils.lerp(0.08, 0.01, this.aimBlend),
        0
      );
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    this.updatePlayerMovement(dt);
    this.updateCops(dt);
    this.updateHitmen(dt, elapsed);
    this.updateProjectiles(dt);
    this.updatePlayerArmAndWeaponPose(dt);
    this.updateProximityHalos(elapsed);
    this.updateCitizens(dt);
    this.updateCityAmbience(dt, elapsed);
    this.updateDayNightAtmosphere(this.latestState.dayProgress);
    this.resolveNearbyPrompt();

    if (this.introFlyoverActive) {
      if (this.introTargetU !== null) {
        this.introSmoothedU = THREE.MathUtils.lerp(
          this.introSmoothedU,
          this.introTargetU,
          1 - Math.exp(-3.0 * Math.min(dt, 0.1))
        );
      } else {
        this.introFlyoverTime = Math.min(this.introFlyoverDuration, this.introFlyoverTime + dt);
        this.introSmoothedU = THREE.MathUtils.clamp(
          this.introFlyoverTime / this.introFlyoverDuration,
          0,
          1
        );
      }
      const u = THREE.MathUtils.clamp(this.introSmoothedU, 0, 1);
      this.camera.position.copy(this.introCamCurve.getPointAt(u));
      this.tempVec.copy(this.introLookCurve.getPointAt(u));
      this.camera.lookAt(this.tempVec);
    } else if (this.titleOrbit) {
      const orbitAngle = elapsed * 0.085;
      const cx = -6 + Math.sin(orbitAngle) * 32;
      const cz = 2 + Math.cos(orbitAngle) * 28;
      this.camera.position.set(cx, 18.5, cz);
      this.camera.lookAt(-6, 1.4, 2);
    } else {
      this.applyPlayCamera(dt);
    }

    this.updateGrowLightFade(dt);

    // Facility fan & foliage breeze sway
    for (const blade of this.fanBlades) blade.rotation.x += dt * 10;
    const breeze = this.latestState.upgrades.climate === 'none' ? 0.65 : 1.35;
    for (const bay of this.growBayRuntimes) {
      if (!bay.plantObj) continue;
      const amp = bay.stage === 'seedling' ? 0.025 : 0.045;
      const phase = bay.bayIndex * 0.9;
      bay.plantObj.rotation.z = Math.sin(elapsed * 1.9 + phase) * amp * breeze;
      bay.plantObj.rotation.x = Math.cos(elapsed * 1.4 + phase) * amp * 0.65 * breeze;
    }
    for (let i = 0; i < this.dryingBuds.length; i++) {
      this.dryingBuds[i].rotation.z = Math.sin(elapsed * 1.8 + i) * 0.06;
    }

    if (this.activeZone === 'interior' && !this.latestState.paused && !this.isCinematicCamera) {
      for (let i = 0; i < this.staffRuntimes.length; i++) {
        const staff = this.staffRuntimes[i];
        const emp = this.latestState.employees[i];
        const dx = staff.targetX - staff.x;
        const dz = staff.targetZ - staff.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.14) {
          const step = Math.min(dist, 2.15 * dt);
          staff.x += (dx / dist) * step;
          staff.z += (dz / dist) * step;
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - staff.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          staff.yaw += diff * Math.min(1, dt * 10);

          staff.walkPhase += dt * 9;
          const swing = Math.sin(staff.walkPhase) * 0.48;
          staff.rig.leftLeg.rotation.x = swing;
          staff.rig.rightLeg.rotation.x = -swing;
          staff.rig.leftArm.rotation.x = -swing * 0.65;
          staff.rig.rightArm.rotation.x = swing * 0.65;
        } else {
          staff.rig.leftLeg.rotation.x = THREE.MathUtils.damp(staff.rig.leftLeg.rotation.x, 0, 10, dt);
          staff.rig.rightLeg.rotation.x = THREE.MathUtils.damp(staff.rig.rightLeg.rotation.x, 0, 10, dt);
          staff.rig.leftArm.rotation.x = -0.32 + Math.sin(elapsed * 4.8 + i * 1.1) * 0.18;
          staff.rig.rightArm.rotation.x = -0.32 + Math.cos(elapsed * 4.8 + i * 1.1) * 0.18;

          const lx = staff.lookAtX - staff.x;
          const lz = staff.lookAtZ - staff.z;
          if (Math.hypot(lx, lz) > 0.05) {
            const lookYaw = Math.atan2(lx, lz);
            let diff = lookYaw - staff.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            staff.yaw += diff * Math.min(1, dt * 8);
          }

          if (emp?.assignedBayIndex == null && this.slotPositions.length > 0) {
            staff.patrolTimer -= dt;
            if (staff.patrolTimer <= 0) {
              staff.patrolTimer = 4 + (i % 3);
              const nextBay =
                this.slotPositions[
                  Math.floor((elapsed + i * 2) % this.slotPositions.length)
                ];
              if (nextBay) {
                staff.targetX = nextBay.x + (i % 2 === 0 ? -0.58 : 0.58);
                staff.targetZ = nextBay.z + 0.52;
                staff.lookAtX = nextBay.x;
                staff.lookAtZ = nextBay.z;
              }
            }
          }
        }
        staff.rig.group.position.set(staff.x, 0, staff.z);
        staff.rig.group.rotation.y = staff.yaw;
      }
    }
    for (let i = 0; i < this.npcIdleMeshes.length; i++) {
      this.npcIdleMeshes[i].obj.position.y =
        Math.sin(elapsed * 1.8 + this.npcIdleMeshes[i].phase) * 0.02;
    }
    if (this.activeZone === 'venue') {
      for (let i = 0; i < this.venueIdleMeshes.length; i++) {
        this.venueIdleMeshes[i].obj.position.y =
          Math.sin(elapsed * 1.8 + this.venueIdleMeshes[i].phase) * 0.02;
      }
    }
    if (this.waypointGroup?.visible) {
      const pulse = 0.92 + Math.sin(elapsed * 3.6) * 0.1;
      this.waypointRing.scale.setScalar(pulse);
      (this.waypointRing.material as THREE.MeshBasicMaterial).opacity =
        0.42 + Math.sin(elapsed * 3.6) * 0.1;
    }

    const now = performance.now();
    if (now - this.lastRadarEmit > 65) {
      this.lastRadarEmit = now;
      this.callbacks.onRadarUpdate({
        zone: this.activeZone,
        playerX: this.playerX,
        playerZ: this.playerZ,
        playerYaw: this.playerYaw,
        copSuspicion: this.copSuspicion,
        cops: this.cops.map((c) => ({
          id: c.id,
          x: c.x,
          z: c.z,
          yaw: c.yaw,
          bribed: c.bribed,
          alerted: c.alerted,
        })),
        hitmen: this.hitmen.map((h) => ({
          id: h.id,
          x: h.x,
          z: h.z,
          hp: h.hp,
          maxHp: h.maxHp,
        })),
      });
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.exitPointerLock();
    this.cleanupListeners();
    this.playerRig?.dispose();
    this.fpWeaponGeos.forEach((g) => g.dispose());
    this.fpWeaponGeos = [];
    this.fpWeaponMats.forEach((m) => m.dispose());
    this.fpWeaponMats = [];
    this.npcRigs.forEach((r) => r.dispose());
    this.citizenRigs.forEach((r) => r.dispose());
    this.citizenRigs = [];
    this.venueNpcRigs.forEach((r) => r.dispose());
    this.citizenSharedGeos.forEach((g) => g.dispose());
    this.citizenSharedGeos = [];
    this.citizenCreatedMats.forEach((m) => m.dispose());
    this.citizenCreatedMats = [];
    this.clearHitmen();
    for (const pool of this.gorePools) {
      this.cityGroup.remove(pool.mesh);
      pool.mesh.geometry.dispose();
      (pool.mesh.material as THREE.Material).dispose();
    }
    this.gorePools = [];
    for (const s of this.combatSparks) {
      this.scene.remove(s.mesh);
      s.mesh.geometry.dispose();
      (s.mesh.material as THREE.Material).dispose();
    }
    this.combatSparks = [];
    for (const t of this.bulletTracers) {
      this.scene.remove(t.line);
      t.line.geometry.dispose();
      (t.line.material as THREE.Material).dispose();
    }
    this.bulletTracers = [];
    this.copAlertTexture?.dispose();
    this.copAlertTexture = null;
    this.clearGroup(this.layoutVisualGroup);
    this.clearGroup(this.cityCitizensGroup);
    this.clearGroup(this.cityGroup);
    this.clearGroup(this.interiorDynamicGroup);
    this.clearGroup(this.venueGroup);
    this.disposeMaterialsOnly(this.interiorBaysGroup);
    this.buildingTexCache.forEach((tex) => tex.dispose());
    this.buildingTexCache.clear();
    this.buildingWindowMats = [];
    this.disposePlantGeos();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

void CITY_UPGRADES;
