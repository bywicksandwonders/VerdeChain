import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AABBBox,
  BUILDING_RENOVATION_SPOTS,
  CITY_BOUNDS,
  CITY_BUILDINGS,
  CITY_BUSINESS_SPOTS,
  CITY_COLLIDERS,
  CityBuilding,
  CIVIC_LOT_SPOTS,
  CIVIC_SLUM_LOTS,
  DISTRIBUTOR_SPOTS,
  FACILITY_PORTALS,
  POLICE_PATROLS,
  resolveCircleCollisions,
} from '../data/cityMap';
import { sanitizeAppearance } from '../data/appearance';
import {
  BUILDING_RENOVATIONS,
  CITY_BUSINESSES,
  CITY_UPGRADES,
  DISTRIBUTORS,
  FACILITY_ORDER,
  FACILITY_TIERS,
  STRAINS,
} from '../data/catalog';
import { getStreetCopBribeCost } from '../state/gameReducer';
import { DEFAULT_SETTINGS, GameSettings } from '../state/settingsManager';
import {
  CharacterAppearance,
  CityBusinessId,
  CityUpgradeId,
  FacilityTierId,
  GameState,
  GrowSlot,
  MapWaypoint,
  NearbyPrompt,
  RadarSnapshot,
  WorldZone,
} from '../types/game';
import { getVenueById, getVenueLevel, VENUE_DEFS } from '../data/venues';
import { buildCharacterRig, CharacterRigHandles } from './characterBuilder';
import { createPS1TexturePack, PS1TexturePack } from './textures';
import { buildVenueInterior } from './venueBuilder';
import { ps1Audio } from '../audio/ps1Audio';

interface CopRuntime {
  id: string;
  speed: number;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  x: number;
  z: number;
  yaw: number;
  mesh: THREE.Group;
  coneMat: THREE.MeshBasicMaterial;
  bribed: boolean;
}

interface TrafficCarRuntime {
  mesh: THREE.Group;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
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
  slumStyle: 'brick' | 'tin' | 'concrete';
  wallMat: THREE.MeshStandardMaterial;
  baseColor: string;
}

interface InteractMeta {
  type: NearbyPrompt['type'];
  id: string | number;
  x: number;
  z: number;
  reach: number;
  tierId?: FacilityTierId;
}

export interface WorldCallbacks {
  onTriggerPrompt: (prompt: NearbyPrompt) => void;
  onNearbyPromptChange: (prompt: NearbyPrompt | null) => void;
  onRadarUpdate: (snapshot: RadarSnapshot) => void;
  onPoliceBust: (reason: string) => void;
  onPlayerPosSync: (zone: WorldZone, x: number, z: number) => void;
  onOutOfReachHint?: (message: string) => void;
  onPointerLockChange?: (locked: boolean) => void;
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
  private lastAppearanceSig = '';
  private leftLeg!: THREE.Mesh;
  private rightLeg!: THREE.Mesh;
  private leftArm!: THREE.Mesh;
  private rightArm!: THREE.Mesh;
  private npcRigs: CharacterRigHandles[] = [];
  private npcIdleMeshes: Array<{ obj: THREE.Object3D; phase: number }> = [];
  private targetRing: THREE.Mesh;

  private growLight: THREE.PointLight;
  private citySun: THREE.DirectionalLight;
  private roadGroundMat!: THREE.MeshStandardMaterial;
  private buildingVisuals: BuildingVisualRef[] = [];

  private heldKeys = new Set<string>();
  private virtualInput = { x: 0, z: 0 };
  private touchSprintActive = false;
  private inputDisabled = false;
  private titleOrbit = false;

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

  private playerX = -24.5;
  private playerZ = 5.8;
  private playerYaw = Math.PI;
  private walkPhase = 0;
  private activeZone: WorldZone = 'city';

  private cops: CopRuntime[] = [];
  private trafficCars: TrafficCarRuntime[] = [];
  private trafficSignals: TrafficSignalMaterials[] = [];
  private skyCloudMeshes: THREE.Object3D[] = [];
  private copSuspicion = 0;
  private bustFired = false;
  private patrolImmunityTimer = 0;
  private waypointGroup!: THREE.Group;
  private waypointRing!: THREE.Mesh;
  private waypointBeamMat!: THREE.MeshBasicMaterial;
  private buildingRenoRings: Map<string, THREE.Mesh> = new Map();
  private civicLotRings: Map<CityUpgradeId, THREE.Mesh> = new Map();
  private venuePortalGroups: Map<string, THREE.Group> = new Map();
  private parkPerkGroup: THREE.Group | null = null;
  private parkPerkRing: THREE.Mesh | null = null;
  private parkPerkRig: CharacterRigHandles | null = null;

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
    } else if (this.activeZone === 'venue') {
      this.playerX = initialState.venuePos?.x ?? 0;
      this.playerZ = initialState.venuePos?.z ?? 2.5;
    } else {
      this.playerX = initialState.interiorPos.x;
      this.playerZ = initialState.interiorPos.z;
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
    this.scene.background = new THREE.Color('#130f22');
    this.scene.fog = new THREE.FogExp2('#1c162b', 0.0082);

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

    // Golden-Hour Dusk & Urban Sodium 3-Point Lighting
    const hemi = new THREE.HemisphereLight('#818cf8', '#2a1f1a', 0.92);
    this.scene.add(hemi);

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

    const rimLight = new THREE.DirectionalLight('#60a5fa', 0.65);
    rimLight.position.set(-28, 18, 28);
    this.scene.add(rimLight);

    // Warm sodium intersection fill lights for both West & East crossroads
    const lampLightWest = new THREE.PointLight('#f59e0b', 1.75, 28, 1.3);
    lampLightWest.position.set(-14.0, 4.4, 0.0);
    const lampLightEast = new THREE.PointLight('#fb923c', 1.75, 28, 1.3);
    lampLightEast.position.set(14.0, 4.4, 0.0);
    this.cityGroup.add(lampLightWest, lampLightEast);

    this.growLight = new THREE.PointLight('#f59e0b', 2.0, 14, 1.3);
    this.growLight.position.set(-1.5, 3.2, 0);
    this.interiorGroup.add(this.growLight);

    this.playerGroup = new THREE.Group();
    this.updatePlayerAppearance(sanitizeAppearance(initialState.appearance));
    this.playerGroup.position.set(this.playerX, 0, this.playerZ);

    this.targetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 16),
      new THREE.MeshBasicMaterial({
        color: '#22c55e',
        side: THREE.DoubleSide,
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
    this.snapCamera();
    this.bindInput();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.tick();
  }

  public updatePlayerAppearance(rawAppearance: CharacterAppearance) {
    const appearance = sanitizeAppearance(rawAppearance);
    const sig = JSON.stringify(appearance);
    if (sig === this.lastAppearanceSig && this.playerRig) return;
    this.lastAppearanceSig = sig;

    if (this.playerRig) {
      this.playerGroup.remove(this.playerRig.group);
      this.playerRig.dispose();
    }

    const rig = buildCharacterRig(appearance, {
      withLocatorRing: true,
      withBackpack: true,
      pantsColor: '#1e293b',
      bootColor: '#0f172a',
    });
    this.playerRig = rig;
    this.leftLeg = rig.leftLeg;
    this.rightLeg = rig.rightLeg;
    this.leftArm = rig.leftArm;
    this.rightArm = rig.rightArm;
    this.playerGroup.add(rig.group);
  }

  private buildCityWorld() {
    // 0. Golden-Hour Dusk GLSL Sky Dome (stars + crescent moon + sun glow) + Drifting Low-Poly Clouds
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.65, 0.22, -0.72).normalize() },
        uMoonDir: { value: new THREE.Vector3(-0.62, 0.44, 0.64).normalize() },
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
        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.1, 1.0);
          vec3 horizon = vec3(0.92, 0.45, 0.18);
          vec3 duskMid = vec3(0.32, 0.16, 0.34);
          vec3 zenith  = vec3(0.04, 0.06, 0.16);
          vec3 col = mix(horizon, duskMid, smoothstep(0.0, 0.26, h));
          col = mix(col, zenith, smoothstep(0.24, 0.85, h));
          float sunAmt = max(dot(dir, uSunDir), 0.0);
          col += vec3(1.0, 0.62, 0.24) * pow(sunAmt, 14.0) * 0.55;
          col += vec3(1.0, 0.9, 0.65) * smoothstep(0.996, 0.9992, sunAmt) * 1.1;

          // Subtle twinkling stars at dusk zenith
          if (h > 0.22) {
            vec3 cell = floor(dir * 160.0);
            float rnd = hash31(cell);
            if (rnd > 0.992) {
              float starFade = smoothstep(0.22, 0.58, h);
              col += vec3(0.85, 0.92, 1.0) * starFade * 0.85;
            }
          }

          // Glowing crescent moon opposite setting sun
          float moonDot = dot(dir, uMoonDir);
          float moonDisc = smoothstep(0.9983, 0.9989, moonDot);
          float biteDot = dot(dir, normalize(uMoonDir + vec3(0.022, 0.015, 0.0)));
          float moonBite = smoothstep(0.9984, 0.999, biteDot);
          float crescent = max(0.0, moonDisc - moonBite);
          col += vec3(0.94, 0.96, 1.0) * crescent * 1.15;
          col += vec3(0.55, 0.72, 1.0) * pow(max(moonDot, 0.0), 48.0) * 0.24;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 24, 16), skyMat);
    this.cityGroup.add(skyDome);

    // Drifting Low-Poly Dusk Cloud Clusters
    this.skyCloudMeshes = [];
    const cloudWarmMat = new THREE.MeshBasicMaterial({
      color: '#fda4af',
      transparent: true,
      opacity: 0.34,
      fog: false,
    });
    const cloudMidMat = new THREE.MeshBasicMaterial({
      color: '#a78bfa',
      transparent: true,
      opacity: 0.28,
      fog: false,
    });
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
      new THREE.RingGeometry(0.75, 1.1, 16),
      new THREE.MeshBasicMaterial({ color: '#34d399', side: THREE.DoubleSide })
    );
    this.waypointRing.rotation.x = -Math.PI / 2;
    this.waypointRing.position.y = 0.16;
    this.waypointGroup.add(beam, this.waypointRing);
    this.cityGroup.add(this.waypointGroup);

    // 1. Asphalt Road Ground Plane + Outer Urban Apron (Zero Open Air!)
    const outerApronMat = new THREE.MeshStandardMaterial({
      color: '#13161f',
      roughness: 0.95,
    });
    const outerApron = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), outerApronMat);
    outerApron.rotation.x = -Math.PI / 2;
    outerApron.position.y = -0.02;
    outerApron.receiveShadow = true;
    this.cityGroup.add(outerApron);

    this.roadGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltRoad,
      normalMap: this.textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.textures.asphaltRoughness,
      roughness: 0.92,
      metalness: 0.16,
      envMapIntensity: 1.45,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(128, 108), this.roadGroundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.cityGroup.add(ground);

    // 2. Six Raised Concrete Sidewalk Blocks + Beveled Curbs & Corner Storm Drains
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
      const pad = new THREE.Mesh(new THREE.BoxGeometry(qw, 0.1, qd), walkMat);
      pad.position.set(qx, 0.04, qz);
      pad.receiveShadow = true;
      const curbLip = new THREE.Mesh(new THREE.BoxGeometry(qw + 0.16, 0.07, qd + 0.16), curbMat);
      curbLip.position.set(qx, 0.025, qz);
      curbLip.receiveShadow = true;
      this.cityGroup.add(curbLip, pad);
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

    // Yellow Road Dashes & Crosswalk Stripes across both intersections (-14,0) and (+14,0)
    const lineMat = new THREE.MeshBasicMaterial({
      color: '#eab308',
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
    for (const aveX of [-14, 14]) {
      for (let z = -36; z <= 36; z += 4) {
        if (Math.abs(z) < 4.8) continue;
        const dashZ = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.0), lineMat);
        dashZ.rotation.x = -Math.PI / 2;
        dashZ.position.set(aveX, 0.02, z);
        this.cityGroup.add(dashZ);
      }
      for (let s = -2.4; s <= 2.4; s += 1.0) {
        for (const zOff of [-4.4, 4.4]) {
          const stripeZ = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.35), crossMat);
          stripeZ.rotation.x = -Math.PI / 2;
          stripeZ.position.set(aveX + s, 0.025, zOff);
          this.cityGroup.add(stripeZ);
        }
      }
      for (let s = -2.6; s <= 2.6; s += 1.05) {
        for (const xOff of [-4.1, 4.1]) {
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
    // West & East perimeter walls with openings at z = 0 boulevard
    for (const wx of [-48.35, 48.35]) {
      addWallSegmentZ(-38.35, -4.3, wx);
      addWallSegmentZ(4.3, 38.35, wx);
    }

    // Gated Road Terminus Checkpoints + Steel Overpass Bridges at all 6 exits
    const addGatedBridge = (gx: number, gz: number, rotY: number, spanW: number, label: string) => {
      const gg = new THREE.Group();
      gg.position.set(gx, 0, gz);
      gg.rotation.y = rotY;

      // Guardhouse booth
      const booth = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.5, 1.8), perimBrickMat);
      booth.position.set(-spanW / 2 - 0.9, 1.25, 0);
      const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 2.1), perimCapMat);
      boothRoof.position.set(-spanW / 2 - 0.9, 2.58, 0);
      const boothWin = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.9, 1.88),
        new THREE.MeshBasicMaterial({ color: '#fde68a' })
      );
      boothWin.position.set(-spanW / 2 - 0.9, 1.55, 0);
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

    // 3. Detailed Characterful Buildings + Readable 3D Signs (All 22 City Buildings)
    this.buildingVisuals = [];
    const trimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 });
    const acMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.45, roughness: 0.45 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.65, roughness: 0.4 });
    const plywoodMat = new THREE.MeshStandardMaterial({ map: this.textures.slumPlywood, roughness: 0.9 });

    CITY_BUILDINGS.forEach((b, bIdx) => {
      const bGroup = new THREE.Group();
      bGroup.position.set(b.x, 0, b.z);

      const style = b.slumStyle || 'brick';
      const initialTex =
        style === 'tin'
          ? this.textures.slumTin
          : style === 'concrete'
          ? this.textures.cinderWall
          : this.textures.slumBrick;

      const wallMat = new THREE.MeshStandardMaterial({
        map: initialTex,
        normalMap: style === 'tin' ? this.textures.tinNormal : this.textures.brickNormal,
        normalScale: new THREE.Vector2(style === 'tin' ? 1.15 : 0.9, style === 'tin' ? 1.15 : 0.9),
        emissiveMap: style === 'tin' ? undefined : this.textures.slumWindowGlow,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: style === 'tin' ? 0 : 0.65,
        color: b.color,
        roughness: style === 'tin' ? 0.65 : 0.85,
        metalness: style === 'tin' ? 0.28 : 0.05,
        flatShading: false,
      });

      this.buildingVisuals.push({
        buildingId: b.id,
        slumStyle: style,
        wallMat,
        baseColor: b.color,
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

      const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
      body.position.y = b.h / 2;
      body.castShadow = true;
      body.receiveShadow = true;

      // Foundation concrete plinth + roof parapet cornice
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.14, 0.36, b.d + 0.14), trimMat);
      plinth.position.y = 0.18;
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.22, b.d + 0.3), trimMat);
      cornice.position.y = b.h - 0.08;

      const roofMat = new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.9 });
      const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.22, 0.28, b.d + 0.22), roofMat);
      roof.position.y = b.h + 0.14;

      // Rooftop AC + Vent Pipe + Dish
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 1.15), acMat);
      ac.position.set(b.w * 0.2, b.h + 0.52, -b.d * 0.15);
      const acGrill = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 8), trimMat);
      acGrill.position.set(b.w * 0.2, b.h + 0.82, -b.d * 0.15);
      const ventStack = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.78, 8), acMat);
      ventStack.position.set(-b.w * 0.24, b.h + 0.62, b.d * 0.18);

      bGroup.add(body, plinth, cornice, roof, ac, acGrill, ventStack);

      if (bIdx % 2 === 0) {
        const dish = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.26, 8, 1, true), acMat);
        dish.position.set(-b.w * 0.18, b.h + 0.56, -b.d * 0.1);
        dish.rotation.set(0.6, 0.4, 0);
        bGroup.add(dish);
      }

      // Unique architectural character + canvas-textured 3D signboard
      this.addBuildingCharacterAndSign(bGroup, b, trimMat, ironMat, acMat, plywoodMat, bIdx);

      this.cityGroup.add(bGroup);
      this.cityInteractables.push(bGroup);
    });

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
    ): THREE.Group => {
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: paint, roughness: 0.42, metalness: 0.38 });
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
          lightsOn ? taillightMat : chromeMat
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
      return car;
    };

    const parkedCars: Array<[number, number, number, string, 'sedan' | 'taxi' | 'van' | 'pickup']> = [
      [-29.5, 3.35, Math.PI / 2, '#b45309', 'sedan'],
      [29.5, -3.35, -Math.PI / 2, '#334155', 'van'],
      [-17.1, 20.5, 0, '#7f1d1d', 'pickup'],
      [17.1, -18.5, Math.PI, '#1e3a8a', 'sedan'],
      [6.8, 3.35, Math.PI / 2, '#eab308', 'taxi'],
      [-6.8, -3.35, -Math.PI / 2, '#4c1d95', 'sedan'],
      [-43.2, -3.35, Math.PI / 2, '#0f766e', 'pickup'],
      [42.5, 3.35, -Math.PI / 2, '#dc2626', 'van'],
    ];
    for (const [cx, cz, crot, paint, variant] of parkedCars) {
      const car = buildVehicleMesh(variant, paint, false);
      car.position.set(cx, 0.02, cz);
      car.rotation.y = crot;
      this.cityGroup.add(car);
    }

    // 3 Slow-Cruising Ambient Traffic Cars looping avenues & boulevard
    this.trafficCars = [];
    const cruiserDefs: Array<{
      variant: 'sedan' | 'taxi' | 'van';
      paint: string;
      speed: number;
      waypoints: Array<{ x: number; z: number }>;
    }> = [
      {
        variant: 'taxi',
        paint: '#eab308',
        speed: 4.8,
        waypoints: [
          { x: -12.4, z: -32 },
          { x: -12.4, z: 32 },
          { x: -15.6, z: 32 },
          { x: -15.6, z: -32 },
        ],
      },
      {
        variant: 'sedan',
        paint: '#2563eb',
        speed: 5.2,
        waypoints: [
          { x: 15.6, z: 32 },
          { x: 15.6, z: -32 },
          { x: 12.4, z: -32 },
          { x: 12.4, z: 32 },
        ],
      },
      {
        variant: 'van',
        paint: '#e2e8f0',
        speed: 4.4,
        waypoints: [
          { x: -42, z: -1.8 },
          { x: 42, z: -1.8 },
          { x: 42, z: 1.8 },
          { x: -42, z: 1.8 },
        ],
      },
    ];
    for (const cDef of cruiserDefs) {
      const mesh = buildVehicleMesh(cDef.variant, cDef.paint, true);
      const start = cDef.waypoints[0];
      mesh.position.set(start.x, 0.02, start.z);
      this.cityGroup.add(mesh);
      this.trafficCars.push({
        mesh,
        waypoints: cDef.waypoints,
        wpIndex: 1,
        x: start.x,
        z: start.z,
        yaw: 0,
        speed: cDef.speed,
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
      [-43.5, 13.8, 0],
      [-37.5, -13.5, Math.PI / 2],
      [28.4, -10.8, 0],
      [45.2, 5.8, Math.PI / 2],
      [-9.2, 29.5, 0],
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
      [-17.9, 4.6],
      [-10.1, 4.6],
      [10.1, 4.6],
      [17.9, 4.6],
      [-17.9, -4.6],
      [17.9, -4.6],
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

    // Newspaper dispenser boxes on corners
    const newsColors = ['#dc2626', '#2563eb', '#eab308'];
    const newsSpots: Array<[number, number, number]> = [
      [-18.8, 5.1, 0],
      [-9.5, -5.1, Math.PI],
      [18.8, -5.1, Math.PI],
      [9.5, 5.1, 0],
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

    // Sidewalk trees in iron grates
    for (const [tx, tz] of [
      [-26.2, 4.8],
      [-6.5, 4.8],
      [6.5, -4.8],
      [27.5, -4.8],
      [-18.2, -26.0],
      [18.2, 26.0],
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

    // Utility poles & overhead wires along back blocks
    const uPoleSpots: Array<[number, number]> = [
      [-45, 4.6],
      [-28, 4.6],
      [-45, -4.6],
      [-28, -4.6],
      [28, 4.6],
      [45, 4.6],
      [28, -4.6],
      [45, -4.6],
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
      [new THREE.Vector3(-45, 5.8, 4.6), new THREE.Vector3(-28, 5.8, 4.6)],
      [new THREE.Vector3(-45, 5.8, -4.6), new THREE.Vector3(-28, 5.8, -4.6)],
      [new THREE.Vector3(28, 5.8, 4.6), new THREE.Vector3(45, 5.8, 4.6)],
      [new THREE.Vector3(28, 5.8, -4.6), new THREE.Vector3(45, 5.8, -4.6)],
    ]) {
      const wGeo = new THREE.BufferGeometry().setFromPoints(wirePair);
      this.cityGroup.add(new THREE.Line(wGeo, wireMat));
    }

    const crateSpots: Array<[number, number]> = [
      [-44.5, -9.8],
      [28.2, -7.8],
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

    // 4. Crossroads Streetlights + Animated 3-Color Traffic Signals at (-14,0) & (+14,0)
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
      [-17.9, 4.5, 1],
      [-10.1, 4.5, -1],
      [-17.9, -4.5, 1],
      [-10.1, -4.5, -1],
      [10.1, 4.5, 1],
      [17.9, 4.5, -1],
      [10.1, -4.5, 1],
      [17.9, -4.5, -1],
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

    // 5. Facility Entrance Portals (all 4 sites independently enterable or leasable!)
    const portalHitMat = new THREE.MeshBasicMaterial({ visible: false });
    Object.values(FACILITY_PORTALS).forEach((portal) => {
      const pGroup = new THREE.Group();
      pGroup.position.set(portal.x, 0, portal.z);
      pGroup.rotation.y = portal.facing;
      pGroup.userData.interact = {
        type: 'enter_facility',
        id: portal.tierId,
        x: portal.x,
        z: portal.z,
        reach: 2.5,
        tierId: portal.tierId,
      } as InteractMeta;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.85, 16),
        new THREE.MeshBasicMaterial({
          color: '#22c55e',
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.12;
      this.facilityPortalsMeshes.set(portal.tierId, ring);

      const arch = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 2.2, 0.28),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 })
      );
      arch.position.set(0, 1.1, -0.36);

      const doorwayPanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.88, 0.09),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55, metalness: 0.45 })
      );
      doorwayPanel.position.set(0, 0.94, -0.26);

      const neonMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });
      const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 0.09), neonMat);
      doorGlow.position.set(0, 2.04, -0.22);
      this.facilityPortalNeonMeshes.set(portal.tierId, doorGlow);

      const hitBox = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.2, 1.35), portalHitMat);
      hitBox.position.set(0, 1.1, -0.15);

      pGroup.add(ring, arch, doorwayPanel, doorGlow, hitBox);
      this.cityGroup.add(pGroup);
      this.cityInteractables.push(pGroup);
    });

    // 6. Street Distributor NPCs with expressive faces & outfits
    const npcHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const distLooks: CharacterAppearance[] = [
      {
        skinTone: '#d4996a',
        hairOrHat: 'cap',
        hairColor: '#0f172a',
        eyeStyle: 'focused',
        facialHair: 'goatee',
        glasses: 'none',
        outfitColor: '#f59e0b',
      },
      {
        skinTone: '#f2c9a5',
        hairOrHat: 'short_hair',
        hairColor: '#3f2a1d',
        eyeStyle: 'chill',
        facialHair: 'none',
        glasses: 'shades',
        outfitColor: '#a855f7',
      },
      {
        skinTone: '#84502e',
        hairOrHat: 'beanie',
        hairColor: '#334155',
        eyeStyle: 'focused',
        facialHair: 'full_beard',
        glasses: 'none',
        outfitColor: '#0284c7',
      },
      {
        skinTone: '#b07246',
        hairOrHat: 'bucket',
        hairColor: '#0f172a',
        eyeStyle: 'wide',
        facialHair: 'stubble',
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
      this.cityGroup.add(npc);
      this.cityInteractables.push(npc);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.65, 16),
        new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(spot.x, 0.12, spot.z);
      this.cityGroup.add(ring);
      this.distRings.set(spot.distributorId, ring);
    });

    // 7. Patrolling Police Officers (Walk-Up Bribeable)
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

      const copRig = buildCharacterRig(
        {
          skinTone: idx % 2 === 0 ? '#eab68d' : '#b07246',
          hairOrHat: 'cap',
          hairColor: '#1e3a8a',
          eyeStyle: 'focused',
          facialHair: idx === 1 ? 'stubble' : 'none',
          glasses: idx === 2 ? 'aviators' : 'none',
          outfitColor: '#1d4ed8',
        },
        {
          withBackpack: false,
          withLocatorRing: false,
          pantsColor: '#0f172a',
          badgeColor: '#facc15',
        }
      );
      this.npcRigs.push(copRig);

      const coneGeo = new THREE.CircleGeometry(5.6, 14, Math.PI / 2 - 0.55, 1.1);
      const coneMat = new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.rotation.z = Math.PI;
      cone.position.y = 0.05;

      const hitCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.9, 8), copHitMat);
      hitCyl.position.y = 0.9;

      copGroup.add(copRig.group, cone, hitCyl);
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
        mesh: copGroup,
        coneMat,
        bribed: false,
      });
    });

    // 8. Interactive City Storefronts (All 9 Buyable & Upgradeable Small Businesses)
    const bizHitMat = new THREE.MeshBasicMaterial({ visible: false });
    CITY_BUSINESS_SPOTS.forEach((spot) => {
      const bGroup = new THREE.Group();
      bGroup.position.set(spot.x, 0, spot.z);
      bGroup.userData.interact = {
        type: 'city_business',
        id: spot.businessId,
        x: spot.x,
        z: spot.z,
        reach: 2.8,
      } as InteractMeta;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.48, 0.72, 16),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.12;
      this.businessDoorRings.set(spot.businessId, ring);

      const kioskGroup = new THREE.Group();
      kioskGroup.position.set(spot.facadeX - spot.x, 0, spot.facadeZ - spot.z);
      kioskGroup.rotation.y = spot.facing;

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 2.05, 0.16),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 })
      );
      frame.position.set(0, 1.02, 0.05);
      const shutter = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 1.45, 0.08),
        new THREE.MeshStandardMaterial({
          map: this.textures.slumTin,
          normalMap: this.textures.tinNormal,
          color: '#334155',
          roughness: 0.55,
          metalness: 0.45,
        })
      );
      shutter.position.set(0, 0.96, 0.1);
      const beacon = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.14, 0.1),
        new THREE.MeshBasicMaterial({ color: spot.accentColor })
      );
      beacon.position.set(0, 1.92, 0.12);

      kioskGroup.add(frame, shutter, beacon);

      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.25, 1.85), bizHitMat);
      hit.position.set((spot.facadeX - spot.x) * 0.45, 1.1, (spot.facadeZ - spot.z) * 0.45);

      bGroup.add(ring, kioskGroup, hit);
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

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.44, 0.66, 16),
        new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.12;
      this.buildingRenoRings.set(spot.buildingId, ring);

      const plaqueGroup = new THREE.Group();
      plaqueGroup.position.set(spot.facadeX - spot.x, 0, spot.facadeZ - spot.z);
      plaqueGroup.rotation.y = spot.facing;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 1.35, 8),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 })
      );
      post.position.set(0, 0.68, 0);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.56, 0.1),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45 })
      );
      board.position.set(0, 1.25, 0.06);
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.1, 0.04),
        new THREE.MeshBasicMaterial({ color: '#f59e0b' })
      );
      strip.position.set(0, 1.46, 0.11);
      plaqueGroup.add(post, board, strip);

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

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.52, 0.76, 16),
        new THREE.MeshBasicMaterial({ color: '#a855f7', side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.12;
      this.civicLotRings.set(spot.upgradeId, ring);

      const signStand = new THREE.Group();
      signStand.rotation.y = spot.facing;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 1.5, 8),
        new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5 })
      );
      post.position.y = 0.75;
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.65, 0.1),
        new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.45 })
      );
      panel.position.set(0, 1.42, 0.04);
      const glowBar = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.1, 0.05),
        new THREE.MeshBasicMaterial({ color: '#a855f7' })
      );
      glowBar.position.set(0, 1.68, 0.09);
      signStand.add(post, panel, glowBar);

      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.1, 1.8), bizHitMat);
      hit.position.y = 1.05;
      cGroup.add(ring, signStand, hit);
      this.cityGroup.add(cGroup);
      this.cityInteractables.push(cGroup);
    });

    // 11. Walkable Venue Entrance Portals (all 23 enclosed storefronts, renovated buildings & civic landmarks)
    this.venuePortalGroups.clear();
    VENUE_DEFS.forEach((v) => {
      if (v.openAirOnly) return;
      const vg = new THREE.Group();
      vg.position.set(v.doorX, 0, v.doorZ);
      vg.rotation.y = v.doorFacing;
      vg.visible = false;
      vg.userData.interact = {
        type: 'enter_venue',
        id: v.id,
        x: v.doorX,
        z: v.doorZ,
        reach: 2.35,
      } as InteractMeta;

      const vRing = new THREE.Mesh(
        new THREE.RingGeometry(0.46, 0.68, 16),
        new THREE.MeshBasicMaterial({ color: '#34d399', side: THREE.DoubleSide })
      );
      vRing.rotation.x = -Math.PI / 2;
      vRing.position.y = 0.12;

      const arch = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 2.08, 0.2),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 })
      );
      arch.position.set(0, 1.04, -0.25);

      const doorPanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.88, 1.84, 0.08),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.3 })
      );
      doorPanel.position.set(0, 0.92, -0.18);

      const neon = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.11, 0.08),
        new THREE.MeshBasicMaterial({ color: v.accentColor })
      );
      neon.position.set(0, 1.98, -0.15);

      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.2, 1.4), bizHitMat);
      hit.position.set(0, 1.1, 0);

      vg.add(vRing, arch, doorPanel, neon, hit);
      this.cityGroup.add(vg);
      this.cityInteractables.push(vg);
      this.venuePortalGroups.set(v.id, vg);
    });

    // 12. Open-Air Greenway Park Bandstand Perk Spot (unlocked when Greenway Park >= Lv.1)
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
      rangerRig.group.position.set(0, 0, -0.5);
      this.npcRigs.push(rangerRig);
      this.npcIdleMeshes.push({ obj: rangerRig.group, phase: 2.1 });
      this.parkPerkRig = rangerRig;

      const pRing = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.74, 16),
        new THREE.MeshBasicMaterial({ color: '#10b981', side: THREE.DoubleSide })
      );
      pRing.rotation.x = -Math.PI / 2;
      pRing.position.set(0, 0.05, 0.35);
      this.parkPerkRing = pRing;

      const pHit = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.9, 8), bizHitMat);
      pHit.position.set(0, 0.95, 0);

      pg.add(rangerRig.group, pRing, pHit);
      this.cityGroup.add(pg);
      this.cityInteractables.push(pg);
      this.parkPerkGroup = pg;
    }

    this.cityGroup.add(this.cityCivicGroup);
  }

  private createSignMesh(
    title: string,
    subtext: string,
    width: number,
    height: number,
    bgHex = '#0f172a',
    fgHex = '#f8fafc',
    accentHex = '#38bdf8'
  ): THREE.Group {
    const sg = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.45,
      roughness: 0.5,
    });
    const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.1), frameMat);
    const tex = this.textures.createSignBoardTexture(title, subtext, bgHex, fgHex, accentHex);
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
    ironMat: THREE.Material,
    acMat: THREE.Material,
    plywoodMat: THREE.Material,
    bIdx: number
  ) {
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
    const faceHalfDepth = facing === 'east' || facing === 'west' ? b.w / 2 : b.d / 2;

    const frontGroup = new THREE.Group();
    frontGroup.rotation.y = faceRotY;

    const accentMat = new THREE.MeshStandardMaterial({
      color: b.accentColor || '#f59e0b',
      roughness: 0.5,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0c4a6e',
      emissiveIntensity: 0.45,
      metalness: 0.4,
      roughness: 0.2,
    });
    const warmWindowMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
    const stoneMat = new THREE.MeshStandardMaterial({ map: this.textures.civicLimestone, roughness: 0.72 });

    // Primary readable 3D signboard on building street-facing facade
    const signW = Math.min(Math.max(2.3, faceSpan * 0.76), 4.6);
    const signH = 0.96;
    const signMesh = this.createSignMesh(
      b.signText,
      b.signSubtext || '',
      signW,
      signH,
      b.signBg || '#0f172a',
      b.signFg || '#f8fafc',
      b.accentColor || '#38bdf8'
    );
    const signY = Math.min(b.h - 0.78, b.archStyle === 'cinema_marquee' ? 3.9 : 3.25);
    signMesh.position.set(0, signY, faceHalfDepth + 0.08);
    frontGroup.add(signMesh);

    // Distinct architectural detail by archStyle
    switch (b.archStyle) {
      case 'duplex_porch': {
        const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.22, 1.15), trimMat);
        porchDeck.position.set(0, 0.16, faceHalfDepth + 0.55);
        const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 1.25), accentMat);
        porchRoof.position.set(0, 2.35, faceHalfDepth + 0.6);
        porchRoof.rotation.x = 0.16;
        for (const px of [-1.35, 1.35]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 0.14), trimMat);
          post.position.set(px, 1.24, faceHalfDepth + 1.05);
          frontGroup.add(post);
        }
        frontGroup.add(porchDeck, porchRoof);
        break;
      }
      case 'storefront_awning': {
        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.72, 3.8), 0.14, 0.95),
          accentMat
        );
        awning.position.set(0, 2.38, faceHalfDepth + 0.45);
        awning.rotation.x = 0.24;
        const displayWin = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.62, 3.2), 1.35, 0.08),
          glassMat
        );
        displayWin.position.set(0, 1.25, faceHalfDepth + 0.04);
        frontGroup.add(awning, displayWin);
        break;
      }
      case 'storefront_glass': {
        const bayWin = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.76, 4.0), 1.7, 0.14),
          glassMat
        );
        bayWin.position.set(0, 1.2, faceHalfDepth + 0.06);
        const header = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(faceSpan * 0.8, 4.2), 0.22, 0.48),
          accentMat
        );
        header.position.set(0, 2.24, faceHalfDepth + 0.22);
        frontGroup.add(bayWin, header);
        break;
      }
      case 'tenement_fire_escape': {
        for (const fy of [2.55, 4.35, 5.95]) {
          if (fy > b.h - 0.6) continue;
          const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.52), ironMat);
          deck.position.set(faceSpan * 0.18, fy, faceHalfDepth + 0.26);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.05), ironMat);
          rail.position.set(faceSpan * 0.18, fy + 0.24, faceHalfDepth + 0.5);
          const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.75, 0.06), ironMat);
          ladder.position.set(faceSpan * 0.18 - 0.65, fy - 0.8, faceHalfDepth + 0.36);
          ladder.rotation.z = 0.22;
          frontGroup.add(deck, rail, ladder);
        }
        break;
      }
      case 'garage_bay': {
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.35, 0.12), trimMat);
        doorFrame.position.set(0, 1.22, faceHalfDepth + 0.05);
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.05, 0.08), acMat);
        shutter.position.set(0, 1.15, faceHalfDepth + 0.09);
        for (const bx of [-1.6, 1.6]) {
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.85, 8), accentMat);
          bollard.position.set(bx, 0.45, faceHalfDepth + 0.48);
          frontGroup.add(bollard);
        }
        frontGroup.add(doorFrame, shutter);
        break;
      }
      case 'club_marquee': {
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.28, 1.3), trimMat);
        canopy.position.set(-0.6, 2.55, faceHalfDepth + 0.62);
        const neonEdge = new THREE.Mesh(
          new THREE.BoxGeometry(3.66, 0.08, 1.34),
          new THREE.MeshBasicMaterial({ color: b.accentColor || '#a855f7' })
        );
        neonEdge.position.set(-0.6, 2.71, faceHalfDepth + 0.62);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.1, 0.65), accentMat);
        blade.position.set(faceSpan * 0.36, 3.6, faceHalfDepth + 0.34);
        frontGroup.add(canopy, neonEdge, blade);
        break;
      }
      case 'retro_diner': {
        const chromeBand = new THREE.Mesh(
          new THREE.BoxGeometry(b.w + 0.16, 0.22, b.d + 0.16),
          acMat
        );
        chromeBand.position.y = 2.45;
        bGroup.add(chromeBand);
        const counterWin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.25, 0.1), warmWindowMat);
        counterWin.position.set(0, 1.28, faceHalfDepth + 0.05);
        const neonStrip = new THREE.Mesh(
          new THREE.BoxGeometry(faceSpan * 0.78, 0.1, 0.1),
          new THREE.MeshBasicMaterial({ color: '#f43f5e' })
        );
        neonStrip.position.set(0, b.h - 0.24, faceHalfDepth + 0.09);
        frontGroup.add(counterWin, neonStrip);
        break;
      }
      case 'industrial_sawtooth': {
        for (const sx of [-b.w * 0.22, b.w * 0.22]) {
          const ridge = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.34, 0.65, b.d * 0.8), trimMat);
          ridge.position.set(sx, b.h + 0.48, 0);
          ridge.rotation.z = 0.24;
          bGroup.add(ridge);
        }
        const smokeStack = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 2.2, 8), ironMat);
        smokeStack.position.set(b.w * 0.3, b.h + 1.15, -b.d * 0.22);
        bGroup.add(smokeStack);
        break;
      }
      case 'clocktower_gable': {
        const pediment = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 0.6), stoneMat);
        pediment.position.set(0, b.h + 0.82, faceHalfDepth - 0.3);
        const clockRing = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 16), trimMat);
        clockRing.rotation.x = Math.PI / 2;
        clockRing.position.set(0, b.h + 0.9, faceHalfDepth + 0.02);
        const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.16, 16), warmWindowMat);
        clockFace.rotation.x = Math.PI / 2;
        clockFace.position.set(0, b.h + 0.9, faceHalfDepth + 0.03);
        frontGroup.add(pediment, clockRing, clockFace);
        break;
      }
      case 'cinema_marquee': {
        const marquee = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.72, 1.7), trimMat);
        marquee.position.set(0, 2.75, faceHalfDepth + 0.8);
        const rimGlow = new THREE.Mesh(
          new THREE.BoxGeometry(6.9, 0.12, 1.76),
          new THREE.MeshBasicMaterial({ color: '#fb7185' })
        );
        rimGlow.position.set(0, 3.12, faceHalfDepth + 0.8);
        const boxOffice = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.8, 0.9), glassMat);
        boxOffice.position.set(0, 0.95, faceHalfDepth + 0.45);
        for (const px of [-2.4, 2.4]) {
          const poster = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.45, 0.08), warmWindowMat);
          poster.position.set(px, 1.35, faceHalfDepth + 0.06);
          frontGroup.add(poster);
        }
        frontGroup.add(marquee, rimGlow, boxOffice);
        break;
      }
      case 'apothecary_gable': {
        const gable = new THREE.Mesh(new THREE.ConeGeometry(b.w * 0.48, 1.35, 4), accentMat);
        gable.position.set(0, b.h + 0.72, 0);
        gable.rotation.y = Math.PI / 4;
        bGroup.add(gable);
        const awning = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.14, 0.85), accentMat);
        awning.position.set(0, 2.35, faceHalfDepth + 0.4);
        awning.rotation.x = 0.22;
        frontGroup.add(awning);
        break;
      }
      case 'civic_columns': {
        const steps = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 1.0), stoneMat);
        steps.position.set(0, 0.14, faceHalfDepth + 0.45);
        const architrave = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.34, 0.88), stoneMat);
        architrave.position.set(0, 2.65, faceHalfDepth + 0.42);
        for (const cx of [-1.75, -0.65, 0.65, 1.75]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.3, 8), stoneMat);
          col.position.set(cx, 1.38, faceHalfDepth + 0.62);
          frontGroup.add(col);
        }
        frontGroup.add(steps, architrave);
        break;
      }
      case 'brownstone_stoop': {
        const stoopBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 1.2), stoneMat);
        stoopBase.position.set(0, 0.36, faceHalfDepth + 0.56);
        const railL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 1.2), ironMat);
        railL.position.set(-1.05, 0.82, faceHalfDepth + 0.56);
        const railR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 1.2), ironMat);
        railR.position.set(1.05, 0.82, faceHalfDepth + 0.56);
        frontGroup.add(stoopBase, railL, railR);
        break;
      }
      case 'bunker_concrete': {
        for (const bx of [-faceSpan * 0.34, faceSpan * 0.34]) {
          const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.55, b.h * 0.72, 0.55), stoneMat);
          buttress.position.set(bx, b.h * 0.36, faceHalfDepth + 0.22);
          frontGroup.add(buttress);
        }
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 1.0), trimMat);
        canopy.position.set(-1.4, 2.35, faceHalfDepth + 0.46);
        frontGroup.add(canopy);
        break;
      }
    }

    // Subtle weathered plywood slats on slum-facing upper windows before renovation
    if (bIdx % 4 === 1) {
      for (const px of [-faceSpan * 0.24, faceSpan * 0.24]) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.06), plywoodMat);
        plank.position.set(px, 1.5, faceHalfDepth + 0.04);
        plank.rotation.z = px < 0 ? 0.09 : -0.07;
        frontGroup.add(plank);
      }
    }

    // Wall-mounted electrical meter box, gutter downspout & side vent for extra urban grit
    const pipeX = faceSpan * 0.44;
    const downspout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, b.h, 6), ironMat);
    downspout.position.set(pipeX, b.h / 2, faceHalfDepth + 0.05);
    const meterBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.16), acMat);
    meterBox.position.set(-faceSpan * 0.4, 1.45, faceHalfDepth + 0.06);
    const wallVent = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.12), trimMat);
    wallVent.position.set(faceSpan * 0.28, Math.min(b.h - 1.1, 2.7), faceHalfDepth + 0.05);
    frontGroup.add(downspout, meterBox, wallVent);

    bGroup.add(frontGroup);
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
      const d1 = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.0, 1.0),
        new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.85 })
      );
      d1.position.set(-2.2, 0.5, -1.5);
      d1.rotation.y = 0.22;
      const d2 = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.95, 0.95),
        new THREE.MeshStandardMaterial({ color: '#3f3f46', roughness: 0.85 })
      );
      d2.position.set(2.1, 0.48, 1.4);
      d2.rotation.y = -0.35;
      g.add(d1, d2);

      for (let i = 0; i < 6; i++) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (i % 3) * 0.16, 0), rubbleMat);
        rock.position.set(-2.6 + i * 1.1, 0.22, i % 2 === 0 ? 1.2 : -1.0);
        rock.scale.set(1.2, 0.5, 0.95);
        g.add(rock);
      }
    } else if (lotId === 'newApartments') {
      const shanty1 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.3, 3.2), tinMat);
      shanty1.position.set(-2.0, 1.15, -1.2);
      const roof1 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 3.6), plyMat);
      roof1.position.set(-2.0, 2.34, -1.2);
      roof1.rotation.z = -0.06;

      const shanty2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.1, 3.0), plyMat);
      shanty2.position.set(2.0, 1.05, 1.0);
      const roof2 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 3.3), tinMat);
      roof2.position.set(2.0, 2.14, 1.0);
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

    // Readable lot designation sign on condemned site
    const lotSign = this.createSignMesh(
      slumName,
      `CIVIC LOT: ${name}`,
      Math.min(w * 0.62, 4.4),
      0.86,
      '#1e1b2e',
      '#fde68a',
      '#a855f7'
    );
    const faceRotY = facing === 0 ? 0 : facing;
    lotSign.rotation.y = faceRotY;
    if (Math.abs(facing - Math.PI / 2) < 0.2) {
      lotSign.position.set(-w * 0.38, 2.3, 0);
      lotSign.rotation.y = -Math.PI / 2;
    } else if (z > 0) {
      lotSign.position.set(0, 2.45, -d * 0.34);
      lotSign.rotation.y = Math.PI;
    } else {
      lotSign.position.set(0, 2.45, d * 0.34);
      lotSign.rotation.y = 0;
    }
    g.add(lotSign);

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

    let signPos: [number, number, number] = [0, 3.2, z > 0 ? -d * 0.35 : d * 0.35];
    let signRotY = z > 0 ? Math.PI : 0;
    let signAccent = '#2dd4bf';

    if (lotId === 'greenwayPark') {
      signAccent = '#22c55e';
      signPos = [0, 2.65, -d / 2 + 0.6];
      signRotY = Math.PI;
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.06, d - 0.2), lawnMat);
      lawn.position.y = 0.03;
      const walkX = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.07, 1.5), trimWhiteMat);
      walkX.position.y = 0.04;
      const walkZ = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, d - 0.2), trimWhiteMat);
      walkZ.position.y = 0.04;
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
        // Glass Botanical Arboretum Conservatory on East Lawn
        const arbBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, 2.8), glassMat);
        arbBase.position.set(2.9, 1.25, 0);
        const arbDome = new THREE.Mesh(
          new THREE.SphereGeometry(1.35, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: '#34d399', metalness: 0.35, roughness: 0.2, transparent: true, opacity: 0.72 })
        );
        arbDome.position.set(2.9, 2.45, 0);
        g.add(arbBase, arbDome);
      }
    } else if (lotId === 'publicLibrary') {
      signAccent = '#38bdf8';
      signPos = [-w / 2 + 1.25, 3.55, 0];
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
      const readingGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 3.4), glassMat);
      readingGlass.position.set(-2.22, 1.65, 0);
      g.add(pad, mainHall, cornice, steps, readingGlass);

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
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.75, 1.15, 12), limestoneMat);
        drum.position.set(0.9, 5.35, 0);
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(1.55, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: '#0ea5e9', metalness: 0.45, roughness: 0.22 })
        );
        dome.position.set(0.9, 5.9, 0);
        const lantern = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.36, 0.65, 8),
          new THREE.MeshBasicMaterial({ color: '#fde68a' })
        );
        lantern.position.set(0.9, 7.65, 0);
        g.add(drum, dome, lantern);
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
      const lobbyGlass = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.1, 0.15), glassMat);
      lobbyGlass.position.set(0, 1.15, 1.24);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 2.8, 8), slateMat);
      mast.position.set(-2.5, 6.8, -1.4);

      const globeMat = new THREE.MeshBasicMaterial({ color: '#60a5fa' });
      for (const gx of [-1.7, 1.7]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.4, 6), slateMat);
        post.position.set(gx, 0.7, 1.75);
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), globeMat);
        globe.position.set(gx, 1.48, 1.75);
        g.add(post, globe);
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
      g.add(apron, bldg, blueBand, lobbyGlass, mast, cruiser);

      if (level >= 2) {
        const radarDish = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.45, 10, 1, true), trimWhiteMat);
        radarDish.position.set(2.2, 6.2, -1.2);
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
        new THREE.BoxGeometry(2.8, 2.6, 0.12),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 })
      );
      bayDoor.position.set(0.8, 1.3, -2.94);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      beacon.position.set(-2.9, 7.75, -0.8);

      const truck = new THREE.Group();
      truck.position.set(-0.4, 0.05, -3.55);
      const tBody = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 1.25, 1.45),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 })
      );
      tBody.position.y = 0.8;
      const ladder = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.55), trimWhiteMat);
      ladder.position.set(-0.1, 1.5, 0);
      truck.add(tBody, ladder);
      g.add(apron, hall, hoseTower, redTrim, bayDoor, beacon, truck);

      if (level >= 2) {
        const bayDoor2 = bayDoor.clone();
        bayDoor2.position.set(2.5, 1.3, -2.94);
        bayDoor2.scale.x = 0.65;
        hoseTower.scale.y = 1.2;
        hoseTower.position.y = 4.55;
        beacon.position.y = 9.25;
        g.add(bayDoor2);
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
      erCanopy.position.set(-0.6, 2.1, -4.1);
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
        const glassWing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.2, 4.0), glassMat);
        glassWing.position.set(-3.9, 2.6, -1.0);
        g.add(glassWing);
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
      signPos = [0, 3.05, -3.15];
      signRotY = Math.PI;

      const lawn = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.05, d - 0.2), lawnMat);
      lawn.position.y = 0.025;
      const towerA = new THREE.Mesh(new THREE.BoxGeometry(4.2, 7.4, 4.6), cleanBrickMat);
      towerA.position.set(-2.3, 3.7, -0.6);
      towerA.castShadow = true;
      const towerB = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 4.6), limestoneMat);
      towerB.position.set(2.3, 3.1, -0.6);
      towerB.castShadow = true;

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
      lobbyAwning.position.set(0, 2.1, -3.25);
      g.add(lawn, towerA, towerB, lobbyAwning);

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

    const landmarkSign = this.createSignMesh(
      name,
      `CIVIC LANDMARK · LV.${level}`,
      Math.min(w * 0.56, 4.2),
      0.88,
      '#0f172a',
      '#f8fafc',
      signAccent
    );
    landmarkSign.position.set(signPos[0], signPos[1], signPos[2]);
    landmarkSign.rotation.y = signRotY;
    g.add(landmarkSign);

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
    )}#${state.day}#${JSON.stringify(state.venuePerkUsedDay || {})}`;
    if (sig === this.lastCivicSig) return;
    this.lastCivicSig = sig;

    this.clearGroup(this.cityCivicGroup);

    // Toggle enterable venue doorway portals based on owned/renovated Lv.1+ status
    this.venuePortalGroups.forEach((vg, vid) => {
      const vDef = getVenueById(vid);
      vg.visible = vDef ? getVenueLevel(state, vDef) >= 1 : false;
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

    // Upgrade building masonry & lit window maps when storefront OR exterior renovation is upgraded
    const upgradedBuildingIds = new Set<string>();
    CITY_BUSINESSES.forEach((def) => {
      if ((owned[def.id]?.level ?? 0) > 0) {
        upgradedBuildingIds.add(def.buildingId);
      }
    });
    BUILDING_RENOVATIONS.forEach((def) => {
      if ((bUpgrades[def.buildingId] ?? 0) > 0) {
        upgradedBuildingIds.add(def.buildingId);
      }
    });

    for (const bv of this.buildingVisuals) {
      const isUpgraded = upgradedBuildingIds.has(bv.buildingId);
      const targetTex = isUpgraded
        ? this.textures.buildingBrick
        : bv.slumStyle === 'tin'
        ? this.textures.slumTin
        : bv.slumStyle === 'concrete'
        ? this.textures.cinderWall
        : this.textures.slumBrick;
      const targetEmissive = isUpgraded
        ? this.textures.buildingWindowGlow
        : bv.slumStyle === 'tin'
        ? null
        : this.textures.slumWindowGlow;
      if (bv.wallMat.map !== targetTex || bv.wallMat.emissiveMap !== targetEmissive) {
        bv.wallMat.map = targetTex;
        bv.wallMat.emissiveMap = targetEmissive;
        bv.wallMat.emissiveIntensity = isUpgraded ? 1.15 : bv.slumStyle === 'tin' ? 0 : 0.65;
        bv.wallMat.color.set(isUpgraded ? '#d8e0eb' : bv.baseColor);
        bv.wallMat.needsUpdate = true;
      }
    }

    // Exterior Building Renovation Facades (Grow Fronts & Tenement Blocks Lv 1-3)
    BUILDING_RENOVATION_SPOTS.forEach((spot) => {
      const lvl = bUpgrades[spot.buildingId] ?? 0;
      const ring = this.buildingRenoRings.get(spot.buildingId);
      if (ring) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.color.set(lvl >= 3 ? '#10b981' : lvl > 0 ? '#34d399' : '#f59e0b');
        ring.scale.setScalar(lvl > 0 ? 1.08 : 0.92);
      }
      if (lvl <= 0) return;

      const bDef = BUILDING_RENOVATIONS.find((x) => x.buildingId === spot.buildingId);
      const fg = new THREE.Group();
      fg.position.set(spot.facadeX, 0, spot.facadeZ);
      fg.rotation.y = spot.facing;

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.14, 0.9),
        new THREE.MeshStandardMaterial({ color: lvl >= 2 ? '#10b981' : '#d97706', roughness: 0.55 })
      );
      awning.position.set(0, 2.35, 0.42);
      awning.rotation.x = 0.2;

      const porchLight = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.22, 0.1),
        new THREE.MeshBasicMaterial({ color: '#fde68a' })
      );
      porchLight.position.set(0, 2.7, 0.08);
      fg.add(awning, porchLight);

      if (lvl >= 2) {
        const boxMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.8 });
        const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.75 });
        for (const px of [-1.25, 1.25]) {
          const planter = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.45), boxMat);
          planter.position.set(px, 0.26, 0.45);
          const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), leafMat);
          shrub.position.set(px, 0.58, 0.45);
          fg.add(planter, shrub);
        }
      }

      if (lvl >= 3 && bDef) {
        const bldg = CITY_BUILDINGS.find((cb) => cb.id === spot.buildingId);
        if (bldg) {
          const neonRoof = new THREE.Mesh(
            new THREE.BoxGeometry(Math.min(bldg.w, bldg.d) * 0.7, 0.12, 0.14),
            new THREE.MeshBasicMaterial({ color: '#34d399' })
          );
          neonRoof.position.set(0, bldg.h - 0.15, 0.12);
          fg.add(neonRoof);
        }
      }
      this.cityCivicGroup.add(fg);
    });

    // Update civic lot kiosk rings (reflecting Lv.0 -> Lv.3)
    CIVIC_LOT_SPOTS.forEach((spot) => {
      const lvl = this.getCivicLevel(state, spot.upgradeId);
      const ring = this.civicLotRings.get(spot.upgradeId);
      if (ring) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.color.set(lvl >= 3 ? '#10b981' : lvl > 0 ? '#2dd4bf' : '#a855f7');
        ring.scale.setScalar(lvl >= 3 ? 1.22 : lvl > 0 ? 1.1 : 0.94);
      }
    });

    // 1. Owned Storefront Facade Upgrades & Sidewalk Amenities (All 9 Businesses)
    CITY_BUSINESS_SPOTS.forEach((spot) => {
      const st = owned[spot.businessId];
      const level = st?.level ?? 0;
      const ring = this.businessDoorRings.get(spot.businessId);
      if (ring) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.color.set(level > 0 ? '#10b981' : '#38bdf8');
        ring.scale.setScalar(level > 0 ? 1.12 : 0.92);
      }

      if (level <= 0) return;

      const storeGroup = new THREE.Group();
      storeGroup.position.set(spot.facadeX, 0, spot.facadeZ);
      storeGroup.rotation.y = spot.facing;

      const windowGlow = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 1.5, 0.08),
        new THREE.MeshBasicMaterial({ color: '#fde68a' })
      );
      windowGlow.position.set(0, 1.05, 0.08);

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.14, 0.95),
        new THREE.MeshStandardMaterial({ color: spot.accentColor, roughness: 0.55 })
      );
      awning.position.set(0, 2.22, 0.46);
      awning.rotation.x = 0.22;

      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.24, 0.12),
        new THREE.MeshBasicMaterial({ color: spot.accentColor })
      );
      signBoard.position.set(0, 2.68, 0.12);
      storeGroup.add(windowGlow, awning, signBoard);

      if (level >= 2) {
        const boxMat = new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.8 });
        const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.75 });
        for (const px of [-1.45, 1.45]) {
          const planter = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.45), boxMat);
          planter.position.set(px, 0.26, 0.48);
          const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), leafMat);
          shrub.position.set(px, 0.58, 0.48);
          storeGroup.add(planter, shrub);
        }
      }

      if (level >= 3) {
        const metalMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65 });
        const tableTop = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.38, 0.06, 10),
          new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.7 })
        );
        tableTop.position.set(1.9, 0.78, 0.75);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 6), metalMat);
        pole.position.set(1.9, 0.85, 0.75);
        const umbrella = new THREE.Mesh(
          new THREE.ConeGeometry(0.72, 0.26, 8),
          new THREE.MeshStandardMaterial({ color: spot.accentColor, roughness: 0.6 })
        );
        umbrella.position.set(1.9, 1.72, 0.75);
        storeGroup.add(tableTop, pole, umbrella);
      }

      this.cityCivicGroup.add(storeGroup);
    });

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
        [-38.5, -4.6, 1],
        [38.5, 4.6, -1],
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

    // 4. Infrastructure Upgrade: Repaved Bike Lanes OR Unbuilt Slum Pothole Patches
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
    } else {
      // Unbuilt slum road potholes & cracked gravel patches
      const potholeMat = new THREE.MeshBasicMaterial({
        color: '#0b0d11',
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const potholes: Array<[number, number, number]> = [
        [-25.5, 1.4, 1.3],
        [-36.2, -1.5, 1.5],
        [-3.2, -1.6, 1.2],
        [24.4, 1.3, 1.4],
        [-12.6, -15.5, 1.3],
        [15.4, 17.2, 1.5],
      ];
      for (const [px, pz, r] of potholes) {
        const hole = new THREE.Mesh(new THREE.CircleGeometry(r * 0.55, 9), potholeMat);
        hole.rotation.x = -Math.PI / 2;
        hole.position.set(px, 0.025, pz);
        this.cityCivicGroup.add(hole);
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
        [18.0, -14.2, -Math.PI / 2],
        ...(transitLvl >= 2
          ? ([
              [-9.8, 13.8, -Math.PI / 2],
              [9.8, -13.8, Math.PI / 2],
            ] as Array<[number, number, number]>)
          : []),
        ...(transitLvl >= 3
          ? ([
              [-35.5, 4.6, Math.PI],
              [35.5, -4.6, 0],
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
  }

  private rebuildInterior(state: GameState) {
    const hasDryingBuds = state.processingBatches.length > 0 || state.inventory.wetBudGrams > 0 ? 1 : 0;
    const sig = `${state.activeSiteId}#${JSON.stringify(state.upgrades)}#${state.employees.length}#${hasDryingBuds}`;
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
    this.growLightRigFade = null;

    const tier = FACILITY_TIERS[state.activeSiteId || state.facilityTier];
    const w = tier.roomWidth + 2;
    const d = tier.roomDepth + 2;
    const h = 3.8;

    this.interiorBounds = {
      minX: -w / 2 + 0.4,
      maxX: w / 2 - 0.4,
      minZ: -d / 2 + 0.4,
      maxZ: d / 2 - 0.4,
    };

    // Floor
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.2, d),
      new THREE.MeshStandardMaterial({ map: this.textures.concreteFloor, roughness: 0.9 })
    );
    floor.position.set(0, -0.1, 0);
    floor.receiveShadow = true;
    this.interiorDynamicGroup.add(floor);

    // Ceiling Slab (for full First-Person room immersion)
    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.25, 0.2, d + 0.25),
      new THREE.MeshStandardMaterial({ color: '#1a1f29', roughness: 0.92 })
    );
    ceiling.position.set(0, h + 0.1, 0);
    this.interiorDynamicGroup.add(ceiling);

    // Walls (Back, Left, Right, plus South Doorway Wall)
    const wallMat = new THREE.MeshStandardMaterial({
      map: state.upgrades.mylarWalls ? this.textures.mylarWall : this.textures.cinderWall,
      roughness: state.upgrades.mylarWalls ? 0.3 : 0.85,
      metalness: state.upgrades.mylarWalls ? 0.65 : 0.08,
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.25), wallMat);
    backWall.position.set(0, h / 2, -d / 2);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, h, d), wallMat);
    leftWall.position.set(-w / 2, h / 2, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, h, d), wallMat);
    rightWall.position.set(w / 2, h / 2, 0);

    // South wall split around center 1.5m doorway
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
    const baseboardBack = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.16, 0.05), conduitMat);
    baseboardBack.position.set(0, 0.08, -d / 2 + 0.14);
    const pipeBack = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, w - 0.5, 6), conduitMat);
    pipeBack.rotation.z = Math.PI / 2;
    pipeBack.position.set(0, 2.75, -d / 2 + 0.15);
    const breakerBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.1), conduitMat);
    breakerBox.position.set(w / 2 - 0.16, 1.55, -d * 0.22);
    const breakerLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.1, 0.02),
      new THREE.MeshBasicMaterial({ color: '#22c55e' })
    );
    breakerLed.position.set(w / 2 - 0.21, 1.65, -d * 0.22);
    this.interiorDynamicGroup.add(baseboardBack, pipeBack, breakerBox, breakerLed);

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
    const exitRing = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.72, 14),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide })
    );
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.y = 0.04;
    const exitMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.5, roughness: 0.6 });
    const exitDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.25, 0.08), exitMat);
    exitDoorLeaf.position.set(0, 1.12, 0.42);
    const exitBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    exitBeacon.position.set(0, 2.4, 0.38);
    const exitHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 2.2, 1.15),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    exitHit.position.set(0, 1.1, 0.15);
    exitGroup.add(exitRing, exitDoorLeaf, exitBeacon, exitHit);
    this.interiorDynamicGroup.add(exitGroup);
    this.interiorInteractables.push(exitGroup);

    // Lighting Rig + Volumetric Lamp Cone (transparent when underneath)
    const lightX = -w * 0.18;
    let lightHex = '#fde68a';
    if (state.upgrades.lighting === 'cfl') {
      lightHex = '#fde68a';
      this.growLight.color.set(lightHex);
      this.growLight.intensity = 1.75;
    } else if (state.upgrades.lighting === 'hps') {
      lightHex = '#f59e0b';
      this.growLight.color.set(lightHex);
      this.growLight.intensity = 2.5;
    } else {
      lightHex = state.upgrades.lighting === 'led_uvb' ? '#e879f9' : '#f8fafc';
      this.growLight.color.set(lightHex);
      this.growLight.intensity = 2.65;
    }
    this.growLight.position.set(lightX, 3.15, -0.3);

    const rigGroup = new THREE.Group();
    rigGroup.position.set(lightX, 3.22, -0.3);
    const cableMat = new THREE.MeshStandardMaterial({
      color: '#475569',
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

    const slotsCount = state.growSlots.length;
    const cols = slotsCount <= 4 ? 2 : slotsCount <= 8 ? 2 : slotsCount <= 12 ? 3 : 4;
    const rows = Math.ceil(slotsCount / cols);
    const rigSpanX = Math.max(1.8, cols * 1.45);
    const rigSpanZ = Math.max(1.4, rows * 1.25);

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

    const coneRadius = Math.max(1.75, rigSpanX * 0.68);
    const coneMat = new THREE.MeshBasicMaterial({
      color: lightHex,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const volumetricCone = new THREE.Mesh(
      new THREE.ConeGeometry(coneRadius, 2.75, 16, 1, true),
      coneMat
    );
    volumetricCone.position.y = -1.42;
    rigGroup.add(volumetricCone);
    this.interiorDynamicGroup.add(rigGroup);

    const halfFootX = Math.max(rigSpanX * 0.52, coneRadius * 0.72) + 0.55;
    const halfFootZ = Math.max(rigSpanZ * 0.52, coneRadius * 0.72) + 0.55;
    this.growLightRigFade = {
      minX: lightX - halfFootX,
      maxX: lightX + halfFootX,
      minZ: -0.3 - halfFootZ,
      maxZ: -0.3 + halfFootZ,
      rigBox: new THREE.Box3(
        new THREE.Vector3(lightX - rigSpanX * 0.55, 1.8, -0.3 - rigSpanZ * 0.45),
        new THREE.Vector3(lightX + rigSpanX * 0.55, 3.65, -0.3 + rigSpanZ * 0.45)
      ),
      solidMats: rigSolidMats,
      coneMat,
      currentFade: 1,
    };

    // Grow Bays
    const slots = state.growSlots;
    const spacingX = 1.6;
    const spacingZ = 1.6;
    const startX = -w * 0.18 - ((cols - 1) * spacingX) / 2;
    const startZ = -0.3 - ((rows - 1) * spacingZ) / 2;

    slots.forEach((_, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * spacingX;
      const z = startZ + row * spacingZ;
      this.slotPositions.push({ index: idx, x, z });

      const bayGroup = new THREE.Group();
      bayGroup.position.set(x, 0, z);
      bayGroup.userData.interact = {
        type: 'grow_slot',
        id: idx,
        x,
        z,
        reach: 2.1,
      } as InteractMeta;
      this.interiorBaysGroup.add(bayGroup);
      this.interiorInteractables.push(bayGroup);
      this.growBayRuntimes.push({
        group: bayGroup,
        plantObj: null,
        sig: '',
        bayIndex: idx,
        stage: 'empty',
      });
    });

    // Climate & Automation Props
    if (state.upgrades.climate !== 'none') {
      const fanGroup = new THREE.Group();
      fanGroup.position.set(-w / 2 + 0.65, 0, -d / 2 + 0.9);
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.22, 1.0, 6),
        new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6 })
      );
      stand.position.y = 0.5;
      const cage = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.025, 6, 12),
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
      fanGroup.add(stand, cage, bladeGroup);

      if (state.upgrades.climate === 'carbon' || state.upgrades.climate === 'hepa_silent') {
        const scrubber = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.85, 8),
          new THREE.MeshStandardMaterial({
            color: state.upgrades.climate === 'hepa_silent' ? '#cbd5e1' : '#334155',
            metalness: 0.7,
            roughness: 0.35,
          })
        );
        scrubber.rotation.z = Math.PI / 2;
        scrubber.position.set(0.45, 2.75, -0.15);
        const duct = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.65, 8),
          new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.75 })
        );
        duct.position.set(0.05, 3.05, -0.15);
        fanGroup.add(scrubber, duct);
      }

      this.interiorDynamicGroup.add(fanGroup);
    }

    if (state.upgrades.co2Tank) {
      const co2Group = new THREE.Group();
      co2Group.position.set(-w / 2 + 0.6, 0, d / 2 - 1.1);
      const co2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 1.1, 8),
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
      co2Group.add(co2, neck, regulator);
      this.interiorDynamicGroup.add(co2Group);
    }

    if (state.upgrades.irrigation !== 'manual') {
      const resGroup = new THREE.Group();
      resGroup.position.set(-w / 2 + 0.65, 0, 0);
      const tank = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.65, 1.0),
        new THREE.MeshStandardMaterial({
          color: state.upgrades.irrigation === 'hydro' ? '#0284c7' : '#334155',
          roughness: 0.6,
        })
      );
      tank.position.y = 0.325;
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.06, 1.04),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
      );
      lid.position.y = 0.66;
      resGroup.add(tank, lid);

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
    }

    if (state.upgrades.smartHygrometer) {
      const hygro = new THREE.Group();
      hygro.position.set(0, 2.0, -d / 2 + 0.16);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.36, 0.06),
        new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.5 })
      );
      const ledPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(0.44, 0.24),
        new THREE.MeshBasicMaterial({ color: '#10b981' })
      );
      ledPanel.position.z = 0.035;
      hygro.add(frame, ledPanel);
      this.interiorDynamicGroup.add(hygro);
    }

    // Processing Bench (NE)
    const px = w * 0.28;
    const pz = -d * 0.22;
    this.benchPos = { x: px, z: pz };
    this.interiorColliders.push({
      minX: px - 1.35,
      maxX: px + 1.35,
      minZ: pz - 0.6,
      maxZ: pz + 0.6,
    });

    const benchGroup = new THREE.Group();
    benchGroup.position.set(px, 0, pz);
    benchGroup.userData.interact = {
      type: 'processing',
      id: 'bench',
      x: px,
      z: pz,
      reach: 2.5,
    } as InteractMeta;

    const benchTop = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.1, 1.0),
      new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.8 })
    );
    benchTop.position.y = 0.85;
    benchGroup.add(benchTop);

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
    benchGroup.add(rackPostL, rackPostR, rackBar);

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

    // Office Desk & CRT PC (SE)
    const ox = w * 0.28;
    const oz = d * 0.22;
    this.deskPos = { x: ox, z: oz };
    this.interiorColliders.push({
      minX: ox - 0.9,
      maxX: ox + 0.9,
      minZ: oz - 0.5,
      maxZ: oz + 0.5,
    });

    const deskGroup = new THREE.Group();
    deskGroup.position.set(ox, 0, oz);
    deskGroup.userData.interact = {
      type: 'office_pc',
      id: 'pc',
      x: ox,
      z: oz,
      reach: 2.3,
    } as InteractMeta;
    const deskTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.08, 0.85),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 })
    );
    deskTop.position.y = 0.78;
    for (const dx of [-0.68, 0.68]) {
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
      new THREE.BoxGeometry(0.55, 0.45, 0.55),
      new THREE.MeshStandardMaterial({ map: this.textures.woodBench, roughness: 0.85 })
    );
    supplyCrate.position.set(1.05, 0.225, -0.1);
    deskGroup.add(
      deskTop,
      crt,
      screen,
      keyboard,
      tower,
      towerLed,
      deskHit,
      chairSeat,
      chairBack,
      chairStem,
      supplyCrate
    );
    this.interiorDynamicGroup.add(deskGroup);
    this.interiorInteractables.push(deskGroup);

    // Crew NPCs inside room
    const empColors = ['#2563eb', '#059669', '#d97706', '#7c3aed'];
    state.employees.forEach((emp, i) => {
      const empRig = buildCharacterRig(
        {
          skinTone: i % 2 === 0 ? '#d4996a' : '#eab68d',
          hairOrHat: i % 2 === 0 ? 'beanie' : 'cap',
          hairColor: '#0f172a',
          eyeStyle: 'chill',
          facialHair: i === 0 ? 'stubble' : 'none',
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
  }

  private syncStaffTargets(state: GameState) {
    if (this.staffRuntimes.length === 0) return;
    for (let i = 0; i < this.staffRuntimes.length; i++) {
      const rt = this.staffRuntimes[i];
      const emp = state.employees[i];
      if (!emp) continue;
      if (emp.assignedBayIndex === -1) {
        rt.targetX = Math.min(
          this.interiorBounds.maxX - 0.3,
          Math.max(this.interiorBounds.minX + 0.3, this.benchPos.x - 0.55 + (i % 2) * 0.75)
        );
        rt.targetZ = Math.min(this.interiorBounds.maxZ - 0.3, this.benchPos.z + 1.05);
        rt.lookAtX = this.benchPos.x;
        rt.lookAtZ = this.benchPos.z;
      } else if (
        typeof emp.assignedBayIndex === 'number' &&
        this.slotPositions[emp.assignedBayIndex]
      ) {
        const sp = this.slotPositions[emp.assignedBayIndex];
        const side = i % 2 === 0 ? -0.58 : 0.58;
        rt.targetX = Math.min(
          this.interiorBounds.maxX - 0.3,
          Math.max(this.interiorBounds.minX + 0.3, sp.x + side)
        );
        rt.targetZ = Math.min(this.interiorBounds.maxZ - 0.3, sp.z + 0.52);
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

    const tray = new THREE.Mesh(
      geos.tray,
      new THREE.MeshStandardMaterial({
        color: slot.stage === 'ready' ? '#14532d' : '#272c35',
        roughness: 0.85,
      })
    );
    tray.position.y = 0.025;
    g.add(tray);

    const hitBox = new THREE.Mesh(
      geos.hitBox,
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.675;
    g.add(hitBox);

    if (slot.stage === 'empty') {
      const ring = new THREE.Mesh(
        geos.emptyRing,
        new THREE.MeshBasicMaterial({ color: '#475569', side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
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
    saucer.position.y = 0.07;
    const potBody = new THREE.Mesh(geos.potBody, potMat);
    potBody.position.y = 0.24;
    const potRim = new THREE.Mesh(geos.potRim, potMat);
    potRim.position.y = 0.4;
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
    soil.position.y = 0.41;
    g.add(soil);

    if (hasAutoWater) {
      const dripStake = new THREE.Mesh(
        geos.dripStake,
        new THREE.MeshStandardMaterial({ color: '#0ea5e9' })
      );
      dripStake.position.set(0.18, 0.49, 0.14);
      const dripRing = new THREE.Mesh(
        geos.dripRing,
        new THREE.MeshStandardMaterial({ color: '#0284c7' })
      );
      dripRing.rotation.x = Math.PI / 2;
      dripRing.position.y = 0.44;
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
    plant.position.y = 0.42;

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
        this.cameraYaw = Math.PI;
      } else if (this.activeZone === 'venue') {
        this.playerX = state.venuePos?.x ?? 0;
        this.playerZ = state.venuePos?.z ?? 2.4;
        this.cameraYaw = 0;
      } else {
        this.playerX = state.interiorPos.x;
        this.playerZ = state.interiorPos.z;
        this.cameraYaw = 0;
      }
      this.playerGroup.position.set(this.playerX, 0, this.playerZ);
      this.cameraPitch = -0.04;
      this.applyZoneVisibility();
      this.snapCamera();
      this.copSuspicion = 0;
      this.bustFired = false;
    }

    // Highlight ALL unlocked grow site doorways green, activeSiteId slightly larger, locked muted
    this.facilityPortalsMeshes.forEach((ring, tid) => {
      const siteUnlocked = Boolean(state.sites?.[tid as FacilityTierId]?.unlocked);
      const isFocused = tid === state.activeSiteId;
      const mat = ring.material as THREE.MeshBasicMaterial;
      if (siteUnlocked) {
        mat.color.set('#22c55e');
        ring.scale.setScalar(isFocused ? 1.2 : 1.02);
      } else {
        mat.color.set('#475569');
        ring.scale.setScalar(0.78);
      }
    });
    this.facilityPortalNeonMeshes.forEach((neon, tid) => {
      const siteUnlocked = Boolean(state.sites?.[tid as FacilityTierId]?.unlocked);
      const mat = neon.material as THREE.MeshBasicMaterial;
      mat.color.set(siteUnlocked ? '#22c55e' : '#64748b');
    });

    // Highlight unlocked distributors
    const unlockedTierIdx = this.getHighestUnlockedIdx();
    this.distRings.forEach((ring, did) => {
      const distDef = DISTRIBUTORS.find((d) => d.id === did);
      const unlocked = distDef
        ? FACILITY_ORDER.indexOf(distDef.tierRequired) <= unlockedTierIdx
        : false;
      ring.visible = unlocked;
    });

    if (!state.raid.active && !state.isArrested && this.bustFired) {
      this.bustFired = false;
      this.copSuspicion = 0;
    }

    this.updatePlayerAppearance(state.appearance);
    this.syncCityCivic(state);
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
    this.waypointGroup.position.set(wp.x, 0.08, wp.z);
    const col = wp.color || '#10b981';
    this.waypointBeamMat.color.set(col);
    (this.waypointRing.material as THREE.MeshBasicMaterial).color.set(col);
  }

  public teleportPlayer(zone: WorldZone, x: number, z: number, facingYaw?: number) {
    this.activeZone = zone;
    this.playerX = x;
    this.playerZ = z;
    this.playerGroup.position.set(x, 0, z);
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
    this.cityGroup.visible = this.activeZone === 'city';
    this.interiorGroup.visible = this.activeZone === 'interior';
    this.venueGroup.visible = this.activeZone === 'venue';
    this.citySun.visible = this.activeZone === 'city';
    this.playerGroup.visible = this.titleOrbit || this.settings.cameraMode === 'third';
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
    this.touchSprintActive = false;
    this.isDraggingCamera = false;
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
    const wasOrbit = this.titleOrbit;
    this.titleOrbit = enabled;
    this.playerGroup.visible = enabled || this.settings.cameraMode === 'third';
    if (enabled) {
      this.exitPointerLock();
    } else if (wasOrbit && !enabled) {
      this.cameraYaw = this.activeZone === 'interior' ? 0 : Math.PI - 0.12;
      this.cameraPitch = -0.04;
      this.snapCamera();
    }
  }

  public updateSettings(next: GameSettings) {
    const modeChanged = this.settings.cameraMode !== next.cameraMode;
    this.settings = { ...next };
    this.playerGroup.visible = this.titleOrbit || this.settings.cameraMode === 'third';
    if (modeChanged && !this.titleOrbit) {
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
        ? CITY_COLLIDERS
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

  private applyPlayCamera() {
    if (this.settings.cameraMode === 'third') {
      const groundY = this.activeZone === 'city' ? 0.08 : 0;
      const pivotY = groundY + 1.46;
      const pitch = THREE.MathUtils.clamp(this.cameraPitch, -0.72, 0.38);
      const cosP = Math.cos(pitch);
      const fwdX = -Math.sin(this.cameraYaw) * cosP;
      const fwdY = Math.sin(pitch);
      const fwdZ = -Math.cos(this.cameraYaw) * cosP;
      const rightX = Math.cos(this.cameraYaw);
      const rightZ = -Math.sin(this.cameraYaw);

      const shoulderOffset = this.activeZone === 'city' ? 0.48 : 0.34;
      const pivotX = this.playerX + rightX * shoulderOffset;
      const pivotZ = this.playerZ + rightZ * shoulderOffset;

      const maxDist = this.activeZone === 'city' ? 3.6 : 2.3;
      let safeDist = 0.35;
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        const d = (maxDist * i) / steps;
        const testX = pivotX - fwdX * d;
        const testZ = pivotZ - fwdZ * d;
        if (this.isPointInsideColliders(testX, testZ, 0.28)) {
          break;
        }
        safeDist = d;
      }

      const camX = pivotX - fwdX * safeDist;
      const camY = Math.max(groundY + 0.42, pivotY - fwdY * safeDist);
      const camZ = pivotZ - fwdZ * safeDist;
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(pivotX + fwdX * 12, pivotY + fwdY * 12, pivotZ + fwdZ * 12);
      return;
    }

    const eyeY = (this.activeZone === 'city' ? 0.08 : 0) + 1.62 + this.headBobOffset;
    this.camera.position.set(this.playerX, eyeY, this.playerZ);
    this.camera.rotation.set(this.cameraPitch, this.cameraYaw, 0, 'YXZ');
  }

  private snapCamera() {
    if (this.titleOrbit) {
      this.camera.position.set(-18, 18.5, 28);
      this.camera.lookAt(-6, 1.4, 2);
      return;
    }
    this.applyPlayCamera();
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
    if (this.inputDisabled || this.titleOrbit) {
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
    let maxIdx = FACILITY_ORDER.indexOf(this.latestState.facilityTier);
    if (this.latestState.sites) {
      FACILITY_ORDER.forEach((tid, idx) => {
        if (this.latestState.sites[tid]?.unlocked && idx > maxIdx) {
          maxIdx = idx;
        }
      });
    }
    return maxIdx;
  }

  private buildPromptFromMeta(meta: InteractMeta): NearbyPrompt | null {
    const dist = Math.hypot(this.playerX - meta.x, this.playerZ - meta.z);
    const inReach = dist <= meta.reach;

    if (meta.type === 'enter_facility') {
      const tid = (meta.tierId || meta.id) as FacilityTierId;
      const tierDef = FACILITY_TIERS[tid];
      const unlocked = Boolean(this.latestState.sites?.[tid]?.unlocked);
      if (unlocked) {
        return {
          type: 'enter_facility',
          id: tid,
          actionText: `Enter ${tierDef.name}`,
          subText: inReach
            ? `Step inside (${tierDef.maxGrowSlots} bays)`
            : `Walk closer (${dist.toFixed(1)}m) to enter`,
          hovered: true,
          inReach,
          distanceMeters: dist,
        };
      }
      return {
        type: 'enter_facility',
        id: `lease_${tid}`,
        actionText: `Lease ${tierDef.name} (${tierDef.depositLTC.toFixed(1)} LTC)`,
        subText: inReach
          ? `Open Leases to unlock +${tierDef.maxGrowSlots} bays simultaneously`
          : `Walk closer (${dist.toFixed(1)}m) to inspect property`,
        hovered: true,
        inReach,
        distanceMeters: dist,
      };
    }

    if (meta.type === 'distributor') {
      const distId = String(meta.id);
      const distDef = DISTRIBUTORS.find((x) => x.id === distId);
      if (!distDef) return null;
      const tierIdx = this.getHighestUnlockedIdx();
      const unlocked = FACILITY_ORDER.indexOf(distDef.tierRequired) <= tierIdx;
      const spot = DISTRIBUTOR_SPOTS.find((s) => s.distributorId === distId);
      if (!unlocked) {
        const reqTier = FACILITY_TIERS[distDef.tierRequired];
        return {
          type: 'distributor',
          id: `talk_${distDef.id}`,
          actionText: `${distDef.name} (Requires ${reqTier.name})`,
          subText: inReach
            ? `Lease ${reqTier.name} in Phone [P] -> Leases (${reqTier.depositLTC.toFixed(1)} LTC) or sell via Dante`
            : `Walk closer (${dist.toFixed(1)}m) for tier info`,
          hovered: true,
          inReach,
          distanceMeters: dist,
        };
      }
      const inv = this.latestState.inventory;
      const hasStash =
        inv.driedFlowerGrams >= 0.5 ||
        inv.curedFlowerGrams >= 0.5 ||
        inv.oilGrams >= 0.5 ||
        inv.ediblesUnits >= 1;
      return {
        type: 'distributor',
        id: `talk_${distDef.id}`,
        actionText: hasStash
          ? `Sell Stash / Trade with ${distDef.name}`
          : `Check In with ${distDef.name}`,
        subText: inReach
          ? hasStash
            ? `${spot?.spotName || 'Corner'} · Instant Direct P2P Sales`
            : `${spot?.spotName || 'Corner'} · Open Encrypted Comms`
          : `Walk closer (${dist.toFixed(1)}m) to talk`,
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
      return {
        type: 'city_business',
        id: bizId,
        actionText:
          level > 0
            ? level >= 3
              ? `Inspect ${def.name} (Max Lv.3)`
              : `Upgrade ${def.name} (Lv.${level} -> Lv.${level + 1})`
            : `Buy / Renovate ${def.name} (${def.buyCostLTC.toFixed(2)} LTC)`,
        subText: inReach
          ? level > 0
            ? `Paying +${def.dailyNetProfitLTC[level - 1].toFixed(2)} LTC/day · ${def.jobsSupported[level - 1]} jobs`
            : `+${def.dailyNetProfitLTC[0].toFixed(2)} LTC/day net · ${def.jobsSupported[0]} local jobs`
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
      const bribedUntil = this.latestState.copBribes?.[copId] ?? 0;
      const isBribed = bribedUntil > curDayFloat + 0.05;
      const cost = getStreetCopBribeCost(this.latestState);
      return {
        type: 'police_cop',
        id: copId,
        actionText: isBribed
          ? 'Officer Paid Off (Looking Away)'
          : `Bribe Patrol Officer (${cost.toFixed(3)} LTC)`,
        subText: inReach
          ? isBribed
            ? `Safe passage for ${((bribedUntil - curDayFloat) * 24).toFixed(0)}h · Cone disabled`
            : 'Slips officer hush money (-18% Heat & safe passage for 2 days)'
          : `Walk closer (${dist.toFixed(1)}m) to slip bribe`,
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
      if (lvl <= 0) return null;
      return {
        type: 'enter_venue',
        id: v.id,
        actionText: `Enter ${v.name} (Lv.${lvl})`,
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
      if (e.code === 'KeyE' && !e.repeat) {
        this.triggerCurrentPrompt();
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
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.inputDisabled) return;

      if (this.isPointerLocked && !this.titleOrbit) {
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
      this.pointerDownButton = -1;
      this.activeLookPointerId = null;

      if (
        wasTapOrClick &&
        !this.inputDisabled &&
        !this.titleOrbit &&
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

        if (this.hoveredInteract) {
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

        // Clicking open viewport engages FPS Pointer Lock on desktop mouse only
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
      if (this.inputDisabled) return;
      e.preventDefault();
      this.zoomFov = THREE.MathUtils.clamp(
        this.zoomFov + (e.deltaY > 0 ? 2 : -2),
        52,
        82
      );
      this.camera.fov = this.zoomFov;
      this.camera.updateProjectionMatrix();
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

  private updatePlayerMovement(dt: number) {
    if (
      this.inputDisabled ||
      this.latestState.paused ||
      this.latestState.raid.active ||
      this.latestState.isArrested
    ) {
      this.headBobOffset = THREE.MathUtils.damp(this.headBobOffset, 0, 12, dt);
      return;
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
    if (len > 0.01) {
      const analogThrottle = Math.min(1, len);
      mx /= len;
      mz /= len;
      const sprinting =
        this.touchSprintActive ||
        this.heldKeys.has('ShiftLeft') ||
        this.heldKeys.has('ShiftRight');
      const speed =
        (this.activeZone === 'city' ? 6.4 : 4.5) *
        analogThrottle *
        (sprinting ? 1.48 : 1);

      const nextX = this.playerX + mx * speed * dt;
      const nextZ = this.playerZ + mz * speed * dt;

      const resolved =
        this.activeZone === 'city'
          ? resolveCircleCollisions(nextX, nextZ, 0.36, CITY_COLLIDERS, CITY_BOUNDS)
          : this.activeZone === 'venue'
          ? resolveCircleCollisions(
              nextX,
              nextZ,
              0.32,
              this.venueColliders,
              this.venueBounds
            )
          : resolveCircleCollisions(
              nextX,
              nextZ,
              0.32,
              this.interiorColliders,
              this.interiorBounds
            );

      this.playerX = resolved.x;
      this.playerZ = resolved.z;

      this.walkPhase += dt * (sprinting ? 14 : 10);
      this.headBobTimer += dt * (sprinting ? 12 : 9);
      this.headBobOffset =
        this.settings.cameraMode === 'third'
          ? 0
          : Math.sin(this.headBobTimer) * (sprinting ? 0.045 : 0.03);

      if (this.leftLeg && this.rightLeg && this.leftArm && this.rightArm) {
        const swing = Math.sin(this.walkPhase) * (sprinting ? 0.62 : 0.46);
        this.leftLeg.rotation.x = swing;
        this.rightLeg.rotation.x = -swing;
        this.leftArm.rotation.x = -swing * 0.7;
        this.rightArm.rotation.x = swing * 0.7;
      }
    } else {
      this.headBobOffset = THREE.MathUtils.damp(this.headBobOffset, 0, 12, dt);
      if (this.leftLeg && this.rightLeg && this.leftArm && this.rightArm) {
        this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 12, dt);
        this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 12, dt);
        this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, 0, 12, dt);
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, 0, 12, dt);
      }
    }

    // Sync radar arrow direction cleanly with look direction
    this.playerYaw = this.titleOrbit ? this.playerYaw : this.cameraYaw + Math.PI;
    this.playerGroup.position.set(this.playerX, this.activeZone === 'city' ? 0.08 : 0, this.playerZ);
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

    const inv = this.latestState.inventory;
    const carryingContraband =
      inv.driedFlowerGrams + inv.curedFlowerGrams + inv.oilGrams + inv.ediblesUnits >= 1;
    const suspicious = carryingContraband || this.latestState.heat >= 60;
    const pLvl = this.getCivicLevel(this.latestState, 'policeStation');
    const precinctShield = pLvl >= 3 ? 0.16 : pLvl === 2 ? 0.32 : pLvl === 1 ? 0.55 : 1.0;
    const curDayFloat = this.latestState.day + this.latestState.dayProgress / 100;

    let anySpotted = false;

    for (const cop of this.cops) {
      const target = cop.waypoints[cop.wpIndex];
      const dx = target.x - cop.x;
      const dz = target.z - cop.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.25) {
        cop.wpIndex = (cop.wpIndex + 1) % cop.waypoints.length;
      } else {
        cop.x += (dx / dist) * cop.speed * dt;
        cop.z += (dz / dist) * cop.speed * dt;
        cop.yaw = Math.atan2(dx, dz);
      }

      cop.mesh.position.set(cop.x, 0.08, cop.z);
      cop.mesh.rotation.y = cop.yaw;
      if (cop.mesh.userData?.interact) {
        cop.mesh.userData.interact.x = cop.x;
        cop.mesh.userData.interact.z = cop.z;
      }

      const isBribed =
        this.patrolImmunityTimer > 0 ||
        (this.latestState.copBribes?.[cop.id] ?? 0) > curDayFloat;
      cop.bribed = isBribed;

      let copSpotted = false;
      if (!isBribed && suspicious) {
        const px = this.playerX - cop.x;
        const pz = this.playerZ - cop.z;
        const pDist = Math.hypot(px, pz);
        if (pDist < 5.6) {
          const fx = Math.sin(cop.yaw);
          const fz = Math.cos(cop.yaw);
          const dot = (px / (pDist || 1)) * fx + (pz / (pDist || 1)) * fz;
          if (dot > 0.72) {
            copSpotted = true;
            anySpotted = true;
          }
        }
      }

      if (isBribed) {
        cop.coneMat.color.set('#38bdf8');
        cop.coneMat.opacity = 0.14;
      } else if (copSpotted) {
        cop.coneMat.color.set('#ef4444');
        cop.coneMat.opacity = 0.36;
      } else {
        cop.coneMat.color.set(suspicious ? '#f59e0b' : '#facc15');
        cop.coneMat.opacity = 0.2;
      }
    }

    if (anySpotted) {
      this.copSuspicion = Math.min(100, this.copSuspicion + dt * 88 * precinctShield);
      if (this.copSuspicion >= 100 && !this.bustFired) {
        this.bustFired = true;
        this.callbacks.onPoliceBust(
          carryingContraband
            ? 'A street patrol caught you carrying packaged product in plain sight!'
            : 'Patrol units flagged high heat around your block and moved in!'
        );
      }
    } else {
      this.copSuspicion = Math.max(0, this.copSuspicion - dt * 45);
    }
  }

  private updateGrowLightFade(dt: number) {
    const fade = this.growLightRigFade;
    if (!fade) return;

    if (this.activeZone !== 'interior' || this.titleOrbit) {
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
          const dPortal = Math.hypot(this.playerX - portal.x, this.playerZ - portal.z);
          if (dPortal < 2.3 && dPortal < bestDist) {
            const tierDef = FACILITY_TIERS[portal.tierId];
            const unlocked = Boolean(this.latestState.sites?.[portal.tierId]?.unlocked);
            best = unlocked
              ? {
                  type: 'enter_facility',
                  id: portal.tierId,
                  actionText: `Enter ${tierDef.name}`,
                  subText: `Step inside (${tierDef.maxGrowSlots} bays)`,
                  hovered: false,
                  inReach: true,
                  distanceMeters: dPortal,
                }
              : {
                  type: 'enter_facility',
                  id: `lease_${portal.tierId}`,
                  actionText: `Lease ${tierDef.name} (${tierDef.depositLTC.toFixed(1)} LTC)`,
                  subText: `Open Leases to unlock +${tierDef.maxGrowSlots} bays simultaneously`,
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
          const d = Math.hypot(this.playerX - spot.x, this.playerZ - spot.z);
          if (d < 2.35 && d < bestDist) {
            const distDef = DISTRIBUTORS.find((x) => x.id === spot.distributorId);
            const tierIdx = this.getHighestUnlockedIdx();
            const unlocked = distDef
              ? FACILITY_ORDER.indexOf(distDef.tierRequired) <= tierIdx
              : false;
            if (distDef && !unlocked) {
              const reqTier = FACILITY_TIERS[distDef.tierRequired];
              best = {
                type: 'distributor',
                id: `talk_${distDef.id}`,
                actionText: `${distDef.name} (Requires ${reqTier.name})`,
                subText: `Open Phone [P] -> Leases (${reqTier.depositLTC.toFixed(1)} LTC) to lease, or sell via Dante`,
                hovered: false,
                inReach: true,
                distanceMeters: d,
              };
            } else if (distDef) {
              const inv = this.latestState.inventory;
              const hasStash =
                inv.driedFlowerGrams >= 0.5 ||
                inv.curedFlowerGrams >= 0.5 ||
                inv.oilGrams >= 0.5 ||
                inv.ediblesUnits >= 1;
              best = {
                type: 'distributor',
                id: `talk_${distDef.id}`,
                actionText: hasStash
                  ? `Sell Stash / Trade with ${distDef.name}`
                  : `Check In with ${distDef.name}`,
                subText: hasStash
                  ? `${spot.spotName} · Instant Direct P2P Sales`
                  : `${spot.spotName} · Open Encrypted Comms`,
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

        for (const spot of CITY_BUSINESS_SPOTS) {
          const d = Math.hypot(this.playerX - spot.x, this.playerZ - spot.z);
          if (d < 2.6 && d < bestDist) {
            const def = CITY_BUSINESSES.find((b) => b.id === spot.businessId);
            if (def) {
              const st = this.latestState.ownedBusinesses?.[spot.businessId];
              const level = st?.level ?? 0;
              best = {
                type: 'city_business',
                id: spot.businessId,
                actionText:
                  level > 0
                    ? level >= 3
                      ? `Inspect ${def.name} (Max Lv.3)`
                      : `Upgrade ${def.name} (Lv.${level} -> Lv.${level + 1})`
                    : `Buy / Renovate ${def.name} (${def.buyCostLTC.toFixed(2)} LTC)`,
                subText:
                  level > 0
                    ? `Paying +${def.dailyNetProfitLTC[level - 1].toFixed(2)} LTC/day · ${def.jobsSupported[level - 1]} jobs`
                    : `+${def.dailyNetProfitLTC[0].toFixed(2)} LTC/day net · ${def.jobsSupported[0]} local jobs`,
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
                : `Bribe Patrol Officer (${cost.toFixed(3)} LTC)`,
              subText: isBribed
                ? `Safe passage for ${((bribedUntil - curDayFloat) * 24).toFixed(0)}h`
                : 'Slips officer hush money (-18% Heat & safe passage)',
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

        // Enterable renovated/owned building doorways
        for (const v of VENUE_DEFS) {
          if (v.openAirOnly) continue;
          const lvl = getVenueLevel(this.latestState, v);
          if (lvl <= 0) continue;
          const d = Math.hypot(this.playerX - v.doorX, this.playerZ - v.doorZ);
          if (d < 2.2 && d < bestDist) {
            best = {
              type: 'enter_venue',
              id: v.id,
              actionText: `Enter ${v.name} (Lv.${lvl})`,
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
      this.targetRing.position.set(ringX, 0.08, ringZ);
      (this.targetRing.material as THREE.MeshBasicMaterial).color.set(ringColor);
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

    // 2. Cycle crossroads traffic signals (Green -> Yellow -> Red every 9s)
    const cycle = elapsed % 9.0;
    const nsPhase: 'green' | 'yellow' | 'red' =
      cycle < 3.6 ? 'green' : cycle < 4.5 ? 'yellow' : 'red';
    const ewPhase: 'green' | 'yellow' | 'red' =
      cycle < 4.5 ? 'red' : cycle < 8.1 ? 'green' : 'yellow';

    for (const sig of this.trafficSignals) {
      sig.nsGreen.color.set(nsPhase === 'green' ? '#22c55e' : '#052e16');
      sig.nsYellow.color.set(nsPhase === 'yellow' ? '#facc15' : '#422006');
      sig.nsRed.color.set(nsPhase === 'red' ? '#ef4444' : '#450a0a');
      sig.ewGreen.color.set(ewPhase === 'green' ? '#22c55e' : '#052e16');
      sig.ewYellow.color.set(ewPhase === 'yellow' ? '#facc15' : '#422006');
      sig.ewRed.color.set(ewPhase === 'red' ? '#ef4444' : '#450a0a');
    }

    // 3. Move cruising ambient traffic cars along avenues & boulevard
    if (this.activeZone !== 'city' && !this.titleOrbit) return;
    if (this.latestState.paused || this.latestState.raid.active || this.latestState.isArrested) return;

    for (const car of this.trafficCars) {
      const target = car.waypoints[car.wpIndex];
      const dx = target.x - car.x;
      const dz = target.z - car.z;
      const dist = Math.hypot(dx, dz);

      // Pause politely just outside player if very close
      const dp = Math.hypot(this.playerX - car.x, this.playerZ - car.z);
      const yielded = dp < 3.6 && !this.titleOrbit;

      if (!yielded) {
        if (dist < 0.3) {
          car.wpIndex = (car.wpIndex + 1) % car.waypoints.length;
        } else {
          car.x += (dx / dist) * car.speed * dt;
          car.z += (dz / dist) * car.speed * dt;
          car.yaw = Math.atan2(dx, dz);
        }
      }
      car.mesh.position.set(car.x, 0.02, car.z);
      car.mesh.rotation.y = car.yaw;
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    this.updatePlayerMovement(dt);
    this.updateCops(dt);
    this.updateCityAmbience(dt, elapsed);
    this.resolveNearbyPrompt();

    if (this.titleOrbit) {
      const orbitAngle = elapsed * 0.14;
      const cx = -6 + Math.sin(orbitAngle) * 32;
      const cz = 2 + Math.cos(orbitAngle) * 28;
      this.camera.position.set(cx, 18.5, cz);
      this.camera.lookAt(-6, 1.4, 2);
    } else {
      this.applyPlayCamera();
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

    if (this.activeZone === 'interior' && !this.latestState.paused && !this.titleOrbit) {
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
      this.waypointRing.rotation.z = elapsed * 1.8;
      const pulse = 0.92 + Math.sin(elapsed * 4) * 0.14;
      this.waypointRing.scale.setScalar(pulse);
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
    this.npcRigs.forEach((r) => r.dispose());
    this.venueNpcRigs.forEach((r) => r.dispose());
    this.clearGroup(this.cityGroup);
    this.clearGroup(this.interiorDynamicGroup);
    this.clearGroup(this.venueGroup);
    this.disposeMaterialsOnly(this.interiorBaysGroup);
    this.disposePlantGeos();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

void CITY_UPGRADES;
