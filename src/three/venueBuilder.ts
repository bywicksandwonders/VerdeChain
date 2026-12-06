import * as THREE from 'three';
import { AABBBox } from '../data/cityMap';
import { VenueDef } from '../data/venues';
import { NearbyPrompt, SignStyle } from '../types/game';
import { buildCharacterRig, CharacterRigHandles } from './characterBuilder';
import { PS1TexturePack } from './textures';

export interface VenueInteractMeta {
  type: NearbyPrompt['type'];
  id: string | number;
  x: number;
  z: number;
  reach: number;
}

export interface VenueHaloRef {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  maxOpacity: number;
  radius: number;
}

export interface VenueBuildResult {
  colliders: AABBBox[];
  interactables: THREE.Object3D[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  exitPos: { x: number; z: number };
  perkPos: { x: number; z: number };
  upgradePos: { x: number; z: number };
  npcRigs: CharacterRigHandles[];
  npcIdleMeshes: Array<{ obj: THREE.Object3D; phase: number }>;
  halos: VenueHaloRef[];
}

export function buildVenueInterior(
  venue: VenueDef,
  level: number,
  perkClaimedToday: boolean,
  textures: PS1TexturePack,
  rootGroup: THREE.Group
): VenueBuildResult {
  const rw = venue.roomWidth;
  const rd = venue.roomDepth;
  const wallH = 3.95;
  const hw = rw / 2;
  const hd = rd / 2;

  const colliders: AABBBox[] = [];
  const interactables: THREE.Object3D[] = [];
  const npcRigs: CharacterRigHandles[] = [];
  const npcIdleMeshes: Array<{ obj: THREE.Object3D; phase: number }> = [];
  const halos: VenueHaloRef[] = [];

  const createVenueHalo = (worldX: number, worldZ: number, colorHex: string, size = 1.45, radius = 3.2): VenueHaloRef => {
    const mat = new THREE.MeshBasicMaterial({
      map: textures.softGlowHalo,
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
    return { mesh, mat, x: worldX, z: worldZ, maxOpacity: 0.42, radius };
  };

  const addBoxCollider = (cx: number, cz: number, w: number, d: number) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    });
  };

  // 1. Warm Layered Interior Lighting
  const amb = new THREE.AmbientLight('#e2e8f0', 0.68);
  const mainPt = new THREE.PointLight('#fff4d6', 1.65, Math.max(rw, rd) * 2.4, 1.15);
  mainPt.position.set(0, wallH - 0.55, 0.25);
  const accentPt = new THREE.PointLight(venue.accentColor, 0.85, 13, 1.35);
  accentPt.position.set(0, 2.5, -hd + 1.45);
  const entryPt = new THREE.PointLight('#fed7aa', 0.65, 9, 1.4);
  entryPt.position.set(0, 2.45, hd - 1.2);
  rootGroup.add(amb, mainPt, accentPt, entryPt);

  // 2. Materials Palette (textured plaster, wainscoting, terrazzo/wood/tile floor, coffered ceiling)
  const useTerrazzo =
    venue.floorStyle === 'tile' &&
    ['pharmacy', 'bakery', 'hospital', 'precinct', 'library', 'school'].includes(venue.archetype);
  const floorTex =
    venue.floorStyle === 'wood'
      ? textures.venueWoodFloor
      : useTerrazzo
      ? textures.terrazzoFloor
      : venue.floorStyle === 'tile'
      ? textures.venueTileFloor
      : textures.concreteFloor;
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: useTerrazzo ? '#e2e8f0' : venue.floorStyle === 'tile' ? '#d8e2ee' : '#ffffff',
    roughness: venue.floorStyle === 'concrete' ? 0.86 : 0.62,
  });

  const isIndustrialRoom =
    venue.floorStyle === 'concrete' ||
    venue.archetype === 'auto_garage' ||
    venue.archetype === 'warehouse_office' ||
    venue.archetype === 'bunker_ops';

  const ceilingMat = new THREE.MeshStandardMaterial({
    map: textures.cofferedCeiling,
    color: isIndustrialRoom ? '#475569' : '#cbd5e1',
    roughness: 0.88,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: isIndustrialRoom ? textures.cinderWall : textures.interiorPlaster,
    color: venue.wallColor,
    roughness: 0.86,
  });

  const wainscotWood =
    venue.floorStyle === 'wood' ||
    ['diner', 'lounge', 'bakery', 'library', 'residential', 'union_hall', 'pawn_clock', 'records'].includes(
      venue.archetype
    );
  const wainscotMat = new THREE.MeshStandardMaterial({
    map: wainscotWood ? textures.woodWainscot : textures.cinderWall,
    color: wainscotWood ? '#a67b5b' : '#475569',
    roughness: 0.78,
  });

  const trimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.58 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#452b19', roughness: 0.68 });
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodBench, roughness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: venue.accentColor, roughness: 0.48 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.68, roughness: 0.34 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.72, roughness: 0.32 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#0c4a6e',
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.55,
    roughness: 0.14,
  });
  const frontWindowMat = new THREE.MeshStandardMaterial({
    map: textures.windowPaneDay,
    emissiveMap: textures.windowPaneGlow,
    emissive: new THREE.Color('#fde68a'),
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.2,
  });

  // Floor & Coffered Ceiling with Exposed Beams + Pendant Lamps
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  rootGroup.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = wallH;
  rootGroup.add(ceiling);

  const beamMat = isIndustrialRoom ? metalMat : darkWoodMat;
  for (const bz of [-rd * 0.26, rd * 0.22]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(rw - 0.15, 0.16, 0.22), beamMat);
    beam.position.set(0, wallH - 0.08, bz);
    rootGroup.add(beam);
  }

  for (const lx of [-rw * 0.22, rw * 0.22]) {
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), trimMat);
    canopy.position.set(lx, wallH - 0.03, -0.15);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), trimMat);
    stem.position.set(lx, wallH - 0.22, -0.15);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.16, 12), trimMat);
    shade.position.set(lx, wallH - 0.42, -0.15);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#fef3c7' })
    );
    bulb.position.set(lx, wallH - 0.48, -0.15);
    rootGroup.add(canopy, stem, shade, bulb);
  }

  // Shell Walls (N, W, E, and S around central doorway)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(rw, wallH, 0.2), wallMat);
  backWall.position.set(0, wallH / 2, -hd);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, wallH, rd), wallMat);
  leftWall.position.set(-hw, wallH / 2, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, wallH, rd), wallMat);
  rightWall.position.set(hw, wallH / 2, 0);

  const segW = Math.max(1.2, (rw - 1.5) / 2);
  const frontL = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, 0.2), wallMat);
  frontL.position.set(-hw + segW / 2, wallH / 2, hd);
  const frontR = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, 0.2), wallMat);
  frontR.position.set(hw - segW / 2, wallH / 2, hd);
  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(1.5, wallH - 2.35, 0.2), wallMat);
  frontHeader.position.set(0, 2.35 + (wallH - 2.35) / 2, hd);
  rootGroup.add(backWall, leftWall, rightWall, frontL, frontR, frontHeader);

  // Wainscoting, Chair Rail, Baseboard & Crown Molding along N/W/E/S
  const wainH = 1.02;
  const addWallTrim = (
    cx: number,
    cz: number,
    len: number,
    alongZ: boolean
  ) => {
    const wBox = alongZ
      ? new THREE.BoxGeometry(0.05, wainH, len)
      : new THREE.BoxGeometry(len, wainH, 0.05);
    const wain = new THREE.Mesh(wBox, wainscotMat);
    wain.position.set(cx, wainH / 2, cz);

    const railBox = alongZ
      ? new THREE.BoxGeometry(0.08, 0.07, len)
      : new THREE.BoxGeometry(len, 0.07, 0.08);
    const rail = new THREE.Mesh(railBox, darkWoodMat);
    rail.position.set(cx, wainH + 0.03, cz);

    const baseBox = alongZ
      ? new THREE.BoxGeometry(0.07, 0.12, len)
      : new THREE.BoxGeometry(len, 0.12, 0.07);
    const base = new THREE.Mesh(baseBox, trimMat);
    base.position.set(cx, 0.06, cz);

    const crownBox = alongZ
      ? new THREE.BoxGeometry(0.09, 0.12, len)
      : new THREE.BoxGeometry(len, 0.12, 0.09);
    const crown = new THREE.Mesh(crownBox, darkWoodMat);
    crown.position.set(cx, wallH - 0.06, cz);

    rootGroup.add(wain, rail, base, crown);
  };

  addWallTrim(0, -hd + 0.12, rw - 0.32, false);
  addWallTrim(-hw + 0.12, 0, rd - 0.32, true);
  addWallTrim(hw - 0.12, 0, rd - 0.32, true);
  addWallTrim(-hw + segW / 2, hd - 0.12, segW - 0.24, false);
  addWallTrim(hw - segW / 2, hd - 0.12, segW - 0.24, false);

  // Framed Front Street-Facing Windows flanking the South door (mounted cleanly above chair rail)
  if (segW >= 2.0) {
    const winW = Math.min(2.1, segW - 0.75);
    for (const wx of [-hw + segW / 2, hw - segW / 2]) {
      const fFrame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.16, 1.48, 0.08), darkWoodMat);
      fFrame.position.set(wx, 1.94, hd - 0.13);
      const fPane = new THREE.Mesh(new THREE.PlaneGeometry(winW, 1.32), frontWindowMat);
      fPane.rotation.y = Math.PI;
      fPane.position.set(wx, 1.94, hd - 0.175);
      const fSill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.24, 0.07, 0.16), darkWoodMat);
      fSill.position.set(wx, 1.15, hd - 0.14);
      rootGroup.add(fFrame, fPane, fSill);
    }
  }

  // Framed Interior Signboard centered above NW service counter (clear of NE screens/art/crosses)
  const signW = Math.min(rw * 0.42, 3.5);
  const venueSignStyle: SignStyle =
    venue.archetype === 'pharmacy' || venue.archetype === 'hospital'
      ? 'clinic'
      : venue.archetype === 'lounge' || venue.archetype === 'pawn_clock'
      ? 'brass'
      : venue.archetype === 'library' || venue.archetype === 'school' || venue.archetype === 'union_hall'
      ? 'wood'
      : venue.archetype === 'bodega' ||
        venue.archetype === 'bakery' ||
        venue.archetype === 'diner' ||
        venue.archetype === 'records' ||
        venue.archetype === 'residential'
      ? 'awning'
      : venue.archetype === 'bunker_ops'
      ? 'uv_neon'
      : 'metal';
  const backSignTex = textures.createSignBoardTexture(
    venue.name,
    `${venue.subtitle} · LV.${level}/3`,
    '#141b26',
    '#f8fafc',
    venue.accentColor,
    venueSignStyle
  );
  const signBack = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.16, 0.98, 0.08), darkWoodMat);
  signBack.position.set(-rw * 0.18, 2.86, -hd + 0.13);
  const backSign = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, 0.86),
    new THREE.MeshBasicMaterial({ map: backSignTex })
  );
  backSign.position.set(-rw * 0.18, 2.86, -hd + 0.18);
  rootGroup.add(signBack, backSign);

  // 3. South Exit Doorway (Framed paneled door + push bar + mat + overhead EXIT sign)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const exitZ = hd - 0.14;
  const exitInteractZ = hd - 0.8;
  const exitGroup = new THREE.Group();
  exitGroup.position.set(0, 0, exitZ);
  exitGroup.userData.interact = {
    type: 'exit_venue',
    id: venue.id,
    x: 0,
    z: exitInteractZ,
    reach: 2.1,
  } as VenueInteractMeta;

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.34, 0.22), trimMat);
  doorFrame.position.set(0, 1.17, 0);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.16, 0.08), darkWoodMat);
  doorPanel.position.set(0, 1.08, 0.02);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.11), frontWindowMat);
  doorGlass.position.set(0, 1.56, 0.02);
  const pushBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.07), metalMat);
  pushBar.position.set(0, 1.02, -0.04);
  const welcomeMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.02, 0.68),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.95 })
  );
  welcomeMat.position.set(0, 0.015, -0.5);
  const exitHousing = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.1), trimMat);
  exitHousing.position.set(0, 2.5, -0.05);
  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.14, 0.04),
    new THREE.MeshBasicMaterial({ color: '#10b981' })
  );
  exitSign.position.set(0, 2.5, -0.1);
  const exitHalo = createVenueHalo(0, exitZ - 0.58, '#22c55e', 1.45, 3.2);
  exitHalo.mesh.position.set(0, 0.03, -0.58);
  halos.push(exitHalo);
  const exitHit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 1.1), hitMat);
  exitHit.position.set(0, 1.2, -0.2);
  exitGroup.add(doorFrame, doorPanel, doorGlass, pushBar, welcomeMat, exitHousing, exitSign, exitHalo.mesh, exitHit);
  rootGroup.add(exitGroup);
  interactables.push(exitGroup);

  // 4. Venue NPC + Service Counter (North-West Zone)
  const perkX = -rw * 0.18;
  const perkZ = -hd + 1.95;
  const npcRig = buildCharacterRig(venue.npcLook, {
    withBackpack: false,
    withLocatorRing: false,
    pantsColor: '#0f172a',
  });
  npcRig.group.position.set(perkX, 0, perkZ - 0.68);
  rootGroup.add(npcRig.group);
  npcRigs.push(npcRig);
  npcIdleMeshes.push({ obj: npcRig.group, phase: 0.4 });

  const perkStation = new THREE.Group();
  perkStation.position.set(perkX, 0, perkZ);
  perkStation.userData.interact = {
    type: 'venue_perk',
    id: venue.id,
    x: perkX,
    z: perkZ,
    reach: 2.35,
  } as VenueInteractMeta;

  const counterDesk = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.92, 0.72), woodMat);
  counterDesk.position.set(0, 0.46, -0.15);
  counterDesk.castShadow = true;
  counterDesk.receiveShadow = true;
  const counterFrontTrim = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.66, 0.05), darkWoodMat);
  counterFrontTrim.position.set(0, 0.46, 0.22);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.08, 0.82), trimMat);
  counterTop.position.set(0, 0.95, -0.15);

  const registerBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.36), trimMat);
  registerBase.position.set(0.42, 1.06, -0.14);
  const perkTerminal = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.28, 0.12),
    new THREE.MeshStandardMaterial({
      color: perkClaimedToday ? '#475569' : '#10b981',
      emissive: perkClaimedToday ? '#0f172a' : '#059669',
      emissiveIntensity: perkClaimedToday ? 0.15 : 0.65,
    })
  );
  perkTerminal.position.set(0.42, 1.24, -0.2);

  // Brass counter lamp on left end of counter
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 8), brassMat);
  lampBase.position.set(-0.68, 1.02, -0.12);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 6), brassMat);
  lampStem.position.set(-0.68, 1.16, -0.12);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 10), accentMat);
  lampShade.position.set(-0.68, 1.32, -0.12);

  const perkHalo = createVenueHalo(perkX, perkZ + 0.58, perkClaimedToday ? '#64748b' : '#10b981', 1.45, 3.3);
  perkHalo.mesh.position.set(0, 0.03, 0.58);
  halos.push(perkHalo);
  const perkHit = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.9, 1.6), hitMat);
  perkHit.position.set(0, 0.95, 0);
  perkStation.add(
    counterDesk,
    counterFrontTrim,
    counterTop,
    registerBase,
    perkTerminal,
    lampBase,
    lampStem,
    lampShade,
    perkHalo.mesh,
    perkHit
  );
  rootGroup.add(perkStation);
  interactables.push(perkStation);
  addBoxCollider(perkX, perkZ - 0.38, 2.02, 1.25);

  // Credenza / back-bar counter behind NPC along North wall
  const backCredenza = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.82, 0.44), darkWoodMat);
  backCredenza.position.set(perkX, 0.41, -hd + 0.34);
  rootGroup.add(backCredenza);
  addBoxCollider(perkX, -hd + 0.34, 2.1, 0.46);

  // 5. In-Room Property Deed / Upgrade Console (South-East corner)
  const upgX = hw - 1.15;
  const upgZ = hd - 1.55;
  const upgGroup = new THREE.Group();
  upgGroup.position.set(upgX, 0, upgZ);
  upgGroup.userData.interact = {
    type: 'venue_upgrade',
    id: venue.id,
    x: upgX,
    z: upgZ,
    reach: 2.3,
  } as VenueInteractMeta;

  const kioskPed = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.96, 0.64), trimMat);
  kioskPed.position.y = 0.48;
  const kioskTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.7), metalMat);
  kioskTop.position.y = 0.98;
  const crt = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.44, 0.42),
    new THREE.MeshStandardMaterial({ map: textures.crtScreen, roughness: 0.35 })
  );
  crt.position.set(0, 1.24, -0.04);
  const upgBeacon = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.07, 0.07),
    new THREE.MeshBasicMaterial({ color: level >= 3 ? '#10b981' : '#f59e0b' })
  );
  upgBeacon.position.set(0, 1.54, 0.1);
  const upgHalo = createVenueHalo(upgX - 0.55, upgZ, level >= 3 ? '#10b981' : '#f59e0b', 1.4, 3.2);
  upgHalo.mesh.position.set(-0.55, 0.03, 0);
  halos.push(upgHalo);
  const upgHit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 1.0), hitMat);
  upgHit.position.y = 0.9;
  upgGroup.add(kioskPed, kioskTop, crt, upgBeacon, upgHalo.mesh, upgHit);
  rootGroup.add(upgGroup);
  interactables.push(upgGroup);
  addBoxCollider(upgX, upgZ, 0.92, 0.72);

  // 6. Multi-Part Composite Furniture Helper
  const addPropBox = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    collide = true
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(cx, cy, cz);
    m.castShadow = true;
    m.receiveShadow = true;
    rootGroup.add(m);
    if (collide) addBoxCollider(cx, cz, w, d);
    return m;
  };

  const addFramedArt = (cx: number, cy: number, cz: number, w: number, h: number, rotY = 0, artHex = venue.accentColor) => {
    const fg = new THREE.Group();
    fg.position.set(cx, cy, cz);
    fg.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.05), darkWoodMat);
    const canvas = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ color: artHex, roughness: 0.75 })
    );
    canvas.position.z = 0.03;
    fg.add(frame, canvas);
    rootGroup.add(fg);
  };

  switch (venue.archetype) {
    case 'bodega': {
      // Double beverage coolers with illuminated interior shelves & drink rows + central snack gondola + produce crates
      const coolerGlowMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe' });
      const drinkColors = ['#ef4444', '#22c55e', '#3b82f6', '#f59e0b'];
      for (const cx of [1.55, 2.95]) {
        addPropBox(cx, 1.1, -hd + 0.52, 1.16, 2.2, 0.72, metalMat);
        addPropBox(cx, 1.18, -hd + 0.68, 0.96, 1.68, 0.42, coolerGlowMat, false);
        for (let s = 0; s < 3; s++) {
          const sy = 0.62 + s * 0.46;
          addPropBox(cx, sy, -hd + 0.72, 0.92, 0.04, 0.36, trimMat, false);
          for (let dIdx = 0; dIdx < 4; dIdx++) {
            const can = new THREE.Mesh(
              new THREE.CylinderGeometry(0.055, 0.055, 0.22, 8),
              new THREE.MeshStandardMaterial({ color: drinkColors[(s + dIdx) % drinkColors.length], roughness: 0.35 })
            );
            can.position.set(cx - 0.3 + dIdx * 0.2, sy + 0.13, -hd + 0.76);
            rootGroup.add(can);
          }
        }
        addPropBox(cx, 1.18, -hd + 0.9, 0.98, 1.72, 0.04, glassMat, false);
      }
      // West wall produce bins & wooden crates with fruit
      addPropBox(-hw + 0.68, 0.44, 0.45, 0.68, 0.88, 2.35, woodMat);
      const produceColors = ['#ef4444', '#f97316', '#22c55e'];
      for (let cIdx = 0; cIdx < 3; cIdx++) {
        const cz = -0.35 + cIdx * 0.78;
        addPropBox(-hw + 0.68, 0.96, cz, 0.54, 0.16, 0.64, darkWoodMat, false);
        for (let f = 0; f < 4; f++) {
          const fruit = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.085, 0),
            new THREE.MeshStandardMaterial({ color: produceColors[cIdx], roughness: 0.65 })
          );
          fruit.position.set(-hw + 0.62 + (f % 2) * 0.14, 1.08, cz - 0.14 + Math.floor(f / 2) * 0.24);
          rootGroup.add(fruit);
        }
      }
      // Analog hanging scale on counter & East snack gondola with chip bags
      const scaleTray = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.06, 10), metalMat);
      scaleTray.position.set(perkX - 0.25, 1.05, perkZ - 0.12);
      rootGroup.add(scaleTray);
      addPropBox(1.85, 0.72, 0.15, 0.72, 1.44, 2.15, woodMat);
      for (const sy of [0.55, 0.98, 1.38]) {
        addPropBox(1.85, sy, 0.15, 0.78, 0.05, 2.18, accentMat, false);
      }
      break;
    }

    case 'laundromat': {
      // Stainless steel front-loaders with recessed glass drums + detergent vending unit + rolling wire laundry cart + folding table
      const whiteEnamel = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35 });
      for (let i = 0; i < 4; i++) {
        const wz = -1.75 + i * 1.1;
        addPropBox(-hw + 0.58, 0.56, wz, 0.84, 1.12, 0.92, whiteEnamel);
        addPropBox(-hw + 0.58, 1.18, wz, 0.78, 0.16, 0.88, trimMat, false);
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 8, 14), metalMat);
        bezel.rotation.y = Math.PI / 2;
        bezel.position.set(-hw + 1.01, 0.58, wz);
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 12), glassMat);
        drum.rotation.z = Math.PI / 2;
        drum.position.set(-hw + 1.0, 0.58, wz);
        rootGroup.add(bezel, drum);
      }
      // Soap & coin dispenser mounted on North-East wall
      addPropBox(2.4, 1.25, -hd + 0.28, 0.92, 1.35, 0.36, accentMat);
      addPropBox(2.4, 1.38, -hd + 0.47, 0.68, 0.72, 0.04, glassMat, false);
      // Central folding table + folded laundry stacks + rolling wire laundry basket
      addPropBox(1.85, 0.44, -0.35, 1.25, 0.88, 2.1, woodMat);
      addPropBox(1.78, 0.94, -0.75, 0.42, 0.12, 0.36, accentMat, false);
      addPropBox(1.78, 1.05, -0.75, 0.38, 0.1, 0.34, whiteEnamel, false);
      addPropBox(1.92, 1.0, 0.25, 0.22, 0.24, 0.18, brassMat, false);
      // Chrome rolling basket cart
      addPropBox(3.15, 0.48, -0.35, 0.65, 0.42, 0.82, metalMat);
      addPropBox(3.15, 0.56, -0.35, 0.54, 0.28, 0.7, whiteEnamel, false);
      break;
    }

    case 'auto_garage': {
      if (venue.id === 'biz_hardware') {
        // Foundry Industrial Hardware: Timber/lumber rack + cast-iron drill press + pegboard hand tools + paint shaker & cans
        const timberMat = new THREE.MeshStandardMaterial({ color: '#d4a373', roughness: 0.82 });
        const orangeMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.48 });
        // East A-frame lumber & copper pipe rack
        addPropBox(2.7, 1.1, -0.45, 1.35, 2.2, 2.7, metalMat);
        for (let tier = 0; tier < 3; tier++) {
          const ly = 0.48 + tier * 0.68;
          addPropBox(2.7, ly, -0.45, 1.25, 0.18, 2.55, timberMat, false);
        }
        // Copper pipes stacked on upper tier
        for (let p = 0; p < 3; p++) {
          const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8), brassMat);
          pipe.rotation.x = Math.PI / 2;
          pipe.position.set(2.4 + p * 0.24, 1.98, -0.45);
          rootGroup.add(pipe);
        }
        // Paint buckets & hardware shelf along North-East wall
        addPropBox(2.2, 0.95, -hd + 0.48, 2.2, 1.9, 0.62, trimMat);
        const canColors = ['#ef4444', '#eab308', '#38bdf8', '#22c55e'];
        for (let c = 0; c < 4; c++) {
          const pail = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.13, 0.28, 10),
            new THREE.MeshStandardMaterial({ color: canColors[c], metalness: 0.35, roughness: 0.4 })
          );
          pail.position.set(1.4 + c * 0.5, 1.15, -hd + 0.52);
          rootGroup.add(pail);
        }
        // Cast-iron drill press & red rolling tool chest on West side
        addPropBox(-hw + 0.72, 0.62, 0.85, 0.82, 1.24, 1.4, orangeMat);
        addPropBox(-hw + 0.78, 0.82, -1.1, 0.62, 1.64, 0.62, metalMat);
        addPropBox(-hw + 0.88, 1.5, -1.1, 0.48, 0.36, 0.42, trimMat, false);
        // Pegboard with hanging hand saw & wrenches
        addPropBox(hw - 0.14, 1.85, 0.25, 0.06, 1.35, 1.85, woodMat, false);
        for (let t = 0; t < 4; t++) {
          addPropBox(hw - 0.2, 1.85, -0.35 + t * 0.42, 0.05, 0.52, 0.1, metalMat, false);
        }
      } else {
        // Two-post hydraulic lift + detailed 8-part coupe + red rolling tool chest + stacked tires + air compressor
        const liftMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.48 });
        const tireMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.88 });
        const carPaintMat = new THREE.MeshStandardMaterial({ color: venue.accentColor, metalness: 0.45, roughness: 0.35 });
        addPropBox(1.98, 1.35, -0.75, 0.24, 2.7, 0.24, liftMat);
        addPropBox(3.82, 1.35, -0.75, 0.24, 2.7, 0.24, liftMat);
        addPropBox(2.9, 2.66, -0.75, 2.08, 0.16, 0.24, liftMat, false);
        addPropBox(2.9, 1.48, -0.75, 1.62, 0.42, 3.05, carPaintMat, false);
        addPropBox(2.9, 1.84, -0.88, 1.32, 0.36, 1.48, carPaintMat, false);
        addPropBox(2.9, 1.83, -0.88, 1.35, 0.26, 1.22, glassMat, false);
        addPropBox(2.9, 1.34, 0.78, 1.64, 0.14, 0.12, metalMat, false);
        addPropBox(2.9, 1.34, -2.28, 1.64, 0.14, 0.12, metalMat, false);
        for (const wx of [2.15, 3.65]) {
          for (const wz of [-1.72, 0.22]) {
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12), tireMat);
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(wx, 1.28, wz);
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8), metalMat);
            hub.rotation.z = Math.PI / 2;
            hub.position.set(wx, 1.28, wz);
            rootGroup.add(wheel, hub);
          }
        }
        addBoxCollider(2.9, -0.75, 2.08, 3.15);

        // Red drawer tool chest + tire stack + upright red air compressor tank on West side
        addPropBox(-hw + 0.72, 0.62, 0.85, 0.82, 1.24, 1.4, liftMat);
        for (let dIdx = 0; dIdx < 4; dIdx++) {
          addPropBox(-hw + 1.15, 0.28 + dIdx * 0.25, 0.85, 0.04, 0.16, 1.24, metalMat, false);
        }
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.05, 10), liftMat);
        tank.position.set(-hw + 0.78, 0.56, -2.05);
        rootGroup.add(tank);
        addBoxCollider(-hw + 0.78, -2.05, 0.56, 0.56);
        for (let t = 0; t < 3; t++) {
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), tireMat);
          tire.position.set(-hw + 0.78, 0.14 + t * 0.23, -1.15);
          rootGroup.add(tire);
        }
        addBoxCollider(-hw + 0.78, -1.15, 0.68, 0.68);
      }
      break;
    }

    case 'diner': {
      if (venue.id === 'biz_bistro') {
        // Crestview Urban Bistro: Domed brick wood-fired oven + wine bottle rack + checkered tables & candlelight
        const brickMat = new THREE.MeshStandardMaterial({ map: textures.buildingBrick, color: '#991b1b', roughness: 0.78 });
        const clothMat = new THREE.MeshStandardMaterial({ color: '#fef2f2', roughness: 0.8 });
        // Brick wood-fired oven in NE corner with glowing hearth mouth + chimney pipe
        addPropBox(2.55, 0.62, -hd + 0.72, 1.65, 1.24, 1.25, brickMat);
        const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 0.78, 10), brickMat);
        dome.position.set(2.55, 1.56, -hd + 0.72);
        const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.65, 8), trimMat);
        flue.position.set(2.55, 2.75, -hd + 0.62);
        const ember = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.38, 0.12),
          new THREE.MeshBasicMaterial({ color: '#f97316' })
        );
        ember.position.set(2.55, 1.05, -hd + 1.32);
        rootGroup.add(dome, flue, ember);
        // Wine bottle rack along East wall
        addPropBox(hw - 0.42, 1.05, 0.25, 0.56, 2.1, 1.55, darkWoodMat);
        for (let r = 0; r < 3; r++) {
          for (let b = 0; b < 4; b++) {
            const bottle = new THREE.Mesh(
              new THREE.CylinderGeometry(0.04, 0.045, 0.24, 8),
              new THREE.MeshStandardMaterial({ color: '#064e3b', roughness: 0.25 })
            );
            bottle.rotation.z = Math.PI / 2;
            bottle.position.set(hw - 0.48, 0.68 + r * 0.48, -0.25 + b * 0.34);
            rootGroup.add(bottle);
          }
        }
        // Intimate linen-draped bistro tables with candles & chairs on West side
        for (const bz of [-0.45, 1.25]) {
          addPropBox(-hw + 1.05, 0.74, bz, 0.92, 0.08, 0.92, clothMat, false);
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.7, 8), trimMat);
          leg.position.set(-hw + 1.05, 0.35, bz);
          const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8), new THREE.MeshBasicMaterial({ color: '#fde68a' }));
          candle.position.set(-hw + 1.05, 0.84, bz);
          rootGroup.add(leg, candle);
          addBoxCollider(-hw + 1.05, bz, 0.95, 0.95);
        }
      } else {
        // Chrome-trimmed East pie/espresso counter + swivel stools + 2 padded West booths + menu board + jukebox
        addPropBox(2.35, 0.48, -0.85, 0.78, 0.96, 2.35, woodMat);
        addPropBox(2.35, 0.99, -0.85, 0.88, 0.08, 2.45, metalMat, false);
        addPropBox(2.4, 1.22, -1.4, 0.42, 0.38, 0.38, metalMat, false);
        const pieDome = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.22, 12), glassMat);
        pieDome.position.set(2.35, 1.14, -0.45);
        rootGroup.add(pieDome);
        for (const sz of [-1.5, -0.85, -0.2]) {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.46, 8), metalMat);
          stem.position.set(1.52, 0.23, sz);
          const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 12), accentMat);
          cushion.position.set(1.52, 0.5, sz);
          rootGroup.add(stem, cushion);
          addBoxCollider(1.52, sz, 0.45, 0.45);
        }
        for (const bz of [-0.55, 1.35]) {
          addPropBox(-hw + 0.98, 0.68, bz, 1.18, 0.06, 0.76, trimMat, false);
          const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.66, 8), metalMat);
          tLeg.position.set(-hw + 0.98, 0.33, bz);
          const ketchup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.15, 6), new THREE.MeshStandardMaterial({ color: '#dc2626' }));
          ketchup.position.set(-hw + 0.72, 0.78, bz);
          rootGroup.add(tLeg, ketchup);
          addBoxCollider(-hw + 0.98, bz, 1.2, 0.82);
          addPropBox(-hw + 0.98, 0.46, bz - 0.62, 1.26, 0.92, 0.36, accentMat);
          addPropBox(-hw + 0.98, 0.46, bz + 0.62, 1.26, 0.92, 0.36, accentMat);
        }
        // Classic glowing Wurlitzer jukebox on East wall
        addPropBox(hw - 0.52, 0.85, 1.05, 0.58, 1.65, 0.78, accentMat);
        addPropBox(hw - 0.8, 1.1, 1.05, 0.04, 0.75, 0.58, new THREE.MeshBasicMaterial({ color: '#fde68a' }), false);
        addFramedArt(hw - 0.15, 2.35, -0.85, 1.9, 1.0, -Math.PI / 2, '#1e293b');
      }
      break;
    }

    case 'lounge': {
      if (venue.id === 'biz_cybercafe') {
        // Canal Net & Cyber Cafe: Dual LAN gaming stations with glowing monitors + RGB PC towers + gaming chairs + energy cooler
        const screenGlowMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
        const towerGlowMat = new THREE.MeshBasicMaterial({ color: '#a855f7' });
        // North-East bank of 2 LAN desks
        addPropBox(2.25, 0.38, -hd + 0.68, 2.75, 0.76, 0.82, trimMat);
        for (const px of [1.45, 2.85]) {
          // Glowing monitor + keyboard + RGB tower
          addPropBox(px, 1.06, -hd + 0.52, 0.72, 0.44, 0.06, trimMat, false);
          addPropBox(px, 1.06, -hd + 0.56, 0.64, 0.36, 0.02, screenGlowMat, false);
          addPropBox(px, 0.78, -hd + 0.82, 0.44, 0.04, 0.16, trimMat, false);
          addPropBox(px + 0.46, 1.0, -hd + 0.62, 0.22, 0.44, 0.42, trimMat, false);
          addPropBox(px + 0.46, 1.0, -hd + 0.84, 0.14, 0.34, 0.02, towerGlowMat, false);
          // Ergonomic gaming chair
          addPropBox(px, 0.46, -hd + 1.48, 0.52, 0.12, 0.52, accentMat);
          addPropBox(px, 0.88, -hd + 1.72, 0.48, 0.76, 0.1, trimMat, false);
        }
        // West wall LAN station row + energy drink fridge
        addPropBox(-hw + 0.65, 0.38, 0.9, 0.82, 0.76, 2.35, trimMat);
        for (const pz of [0.25, 1.55]) {
          addPropBox(-hw + 0.5, 1.06, pz, 0.06, 0.44, 0.72, trimMat, false);
          addPropBox(-hw + 0.54, 1.06, pz, 0.02, 0.36, 0.64, screenGlowMat, false);
        }
        addPropBox(hw - 0.55, 0.95, 0.2, 0.68, 1.9, 0.72, metalMat);
        addPropBox(hw - 0.9, 1.05, 0.2, 0.04, 1.35, 0.56, screenGlowMat, false);
      } else {
        // Backlit bottle display cabinet + tufted VIP corner sofa + brass/glass cocktail table + DJ deck
        addPropBox(2.05, 1.12, -hd + 0.36, 2.45, 2.24, 0.38, darkWoodMat);
        for (let s = 0; s < 3; s++) {
          const sy = 0.85 + s * 0.48;
          addPropBox(2.05, sy, -hd + 0.56, 2.15, 0.05, 0.22, brassMat, false);
          for (let b = 0; b < 6; b++) {
            const bottle = new THREE.Mesh(
              new THREE.CylinderGeometry(0.04, 0.05, 0.26, 8),
              new THREE.MeshStandardMaterial({
                color: b % 2 === 0 ? '#f59e0b' : '#a855f7',
                emissive: b % 2 === 0 ? '#78350f' : '#4c1d95',
                emissiveIntensity: 0.35,
                roughness: 0.2,
              })
            );
            bottle.position.set(1.25 + b * 0.32, sy + 0.15, -hd + 0.56);
            rootGroup.add(bottle);
          }
        }
        addPropBox(-hw + 0.85, 0.28, 1.1, 1.02, 0.44, 2.3, accentMat);
        addPropBox(-hw + 0.44, 0.68, 1.1, 0.22, 0.52, 2.3, accentMat, false);
        addPropBox(-hw + 2.02, 0.44, 1.1, 0.78, 0.06, 1.4, glassMat, false);
        addPropBox(-hw + 2.02, 0.22, 1.1, 0.42, 0.4, 0.9, brassMat);
        addFramedArt(-hw + 0.14, 2.15, 0.9, 1.5, 1.0, Math.PI / 2);
      }
      break;
    }

    case 'records': {
      // Slanted oak LP flip bins + wood hi-fi speakers + twin turntable listening station + wall album sleeves
      for (const bx of [1.55, 2.85]) {
        addPropBox(bx, 0.45, -0.55, 0.92, 0.9, 1.85, darkWoodMat);
        for (let r = 0; r < 5; r++) {
          addPropBox(bx, 0.98, -1.2 + r * 0.34, 0.78, 0.28, 0.06, r % 2 === 0 ? accentMat : trimMat, false);
        }
      }
      // Listening bar with dual turntables on West wall
      addPropBox(-hw + 0.62, 0.46, 0.95, 0.68, 0.92, 1.9, woodMat);
      for (const tz of [0.5, 1.4]) {
        addPropBox(-hw + 0.62, 0.96, tz, 0.44, 0.07, 0.46, metalMat, false);
        const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14), trimMat);
        platter.position.set(-hw + 0.62, 1.01, tz);
        rootGroup.add(platter);
      }
      for (const sx of [-hw + 0.62, hw - 0.62]) {
        addPropBox(sx, 0.85, -hd + 0.78, 0.66, 1.7, 0.64, darkWoodMat);
        const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 12), trimMat);
        woofer.rotation.x = Math.PI / 2;
        woofer.position.set(sx, 0.68, -hd + 1.11);
        const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10), brassMat);
        tweeter.rotation.x = Math.PI / 2;
        tweeter.position.set(sx, 1.25, -hd + 1.11);
        rootGroup.add(woofer, tweeter);
      }
      addFramedArt(hw - 0.14, 2.2, -0.55, 0.8, 0.8, -Math.PI / 2, '#eab308');
      addFramedArt(hw - 0.14, 2.2, 0.65, 0.8, 0.8, -Math.PI / 2, '#ef4444');
      break;
    }

    case 'courier': {
      const boxMat = new THREE.MeshStandardMaterial({ color: '#c28d53', roughness: 0.85 });
      const tapeMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.6 });
      const redDollyMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 });
      // Multi-shelf steel parcel rack + cardboard cartons
      addPropBox(-hw + 0.72, 1.05, 0.35, 0.84, 2.1, 3.0, metalMat);
      for (const sy of [0.35, 1.05, 1.75]) {
        addPropBox(-hw + 0.72, sy, 0.35, 0.88, 0.05, 3.04, trimMat, false);
      }
      addPropBox(2.1, 0.45, -1.1, 1.1, 0.9, 1.1, boxMat);
      addPropBox(2.1, 0.91, -1.1, 1.12, 0.03, 0.12, tapeMat, false);
      addPropBox(2.15, 1.22, -1.05, 0.82, 0.65, 0.82, boxMat, false);
      addPropBox(2.15, 1.55, -1.05, 0.84, 0.03, 0.1, tapeMat, false);
      // Floor digital parcel scale + hand-truck dolly
      addPropBox(1.85, 0.07, 0.55, 0.75, 0.14, 0.75, metalMat);
      addPropBox(2.2, 0.65, 0.55, 0.08, 1.2, 0.08, metalMat, false);
      addPropBox(3.15, 0.72, -1.15, 0.55, 1.38, 0.12, redDollyMat);
      break;
    }

    case 'pharmacy': {
      // Apothecary shelving with bottle jars + brass mortar & pestle + glass showcase + framed green cross
      addPropBox(1.95, 1.1, -hd + 0.45, 2.5, 2.2, 0.55, darkWoodMat);
      for (let s = 0; s < 3; s++) {
        const sy = 0.7 + s * 0.52;
        for (let b = 0; b < 5; b++) {
          const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 8), accentMat);
          jar.position.set(1.1 + b * 0.42, sy + 0.14, -hd + 0.62);
          rootGroup.add(jar);
        }
      }
      // Mortar & pestle on front counter
      const mortar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.14, 10), brassMat);
      mortar.position.set(perkX - 0.35, 1.07, perkZ - 0.12);
      rootGroup.add(mortar);
      addPropBox(-hw + 0.82, 0.45, 0.45, 0.68, 0.9, 2.45, woodMat);
      addPropBox(-hw + 0.82, 1.32, 0.45, 0.64, 0.84, 2.4, glassMat, false);
      const crossFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.06), metalMat);
      crossFrame.position.set(2.2, 2.8, -hd + 0.13);
      const crossV = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.82, 0.06),
        new THREE.MeshBasicMaterial({ color: '#10b981' })
      );
      crossV.position.set(2.2, 2.8, -hd + 0.16);
      const crossH = new THREE.Mesh(
        new THREE.BoxGeometry(0.82, 0.22, 0.06),
        new THREE.MeshBasicMaterial({ color: '#10b981' })
      );
      crossH.position.set(2.2, 2.8, -hd + 0.16);
      rootGroup.add(crossFrame, crossV, crossH);
      break;
    }

    case 'bakery': {
      if (venue.id === 'biz_roastery') {
        // Copper Kettle Roastery: Copper drum coffee roaster + hopper chimney + cooling tray + burlap bean sacks
        const copperMat = new THREE.MeshStandardMaterial({ color: '#c26a32', metalness: 0.72, roughness: 0.28 });
        const beanMat = new THREE.MeshStandardMaterial({ color: '#3b2114', roughness: 0.85 });
        const burlapMat = new THREE.MeshStandardMaterial({ color: '#b08968', roughness: 0.92 });
        // Cast-iron & copper drum roaster centerpiece on East floor
        addPropBox(2.35, 0.46, -0.55, 1.35, 0.92, 1.55, trimMat);
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.15, 14), copperMat);
        drum.rotation.x = Math.PI / 2;
        drum.position.set(2.35, 1.28, -0.65);
        const hopper = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.52, 10), brassMat);
        hopper.rotation.x = Math.PI;
        hopper.position.set(2.35, 1.92, -0.65);
        const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.85, 8), trimMat);
        flue.position.set(2.35, 2.75, -1.05);
        const coolingTray = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.18, 14), copperMat);
        coolingTray.position.set(2.35, 0.96, 0.12);
        const beanBed = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 12), beanMat);
        beanBed.position.set(2.35, 1.06, 0.12);
        rootGroup.add(drum, hopper, flue, coolingTray, beanBed);
        addBoxCollider(2.35, -0.35, 1.45, 1.9);
        // Stacked burlap coffee bean sacks along West wall
        for (let s = 0; s < 3; s++) {
          addPropBox(-hw + 0.78, 0.22 + s * 0.28, 0.95 - s * 0.08, 0.68, 0.26, 0.92, burlapMat);
        }
        // Pour-over tasting bar
        addPropBox(-hw + 0.98, 0.72, -0.85, 0.85, 0.06, 1.25, woodMat, false);
        addPropBox(-hw + 0.98, 0.36, -0.85, 0.45, 0.7, 0.85, darkWoodMat);
      } else {
        // Wooden-base glass pastry display case with golden loaves + deck oven + flour sacks + bistro table
        const crustMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.75 });
        const flourMat = new THREE.MeshStandardMaterial({ color: '#f5f5f4', roughness: 0.9 });
        addPropBox(2.0, 0.36, -0.35, 1.8, 0.72, 0.86, woodMat);
        addPropBox(2.0, 0.96, -0.35, 1.74, 0.52, 0.78, glassMat, false);
        for (const lx of [1.45, 1.98, 2.5]) {
          const loaf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.2), crustMat);
          loaf.position.set(lx, 0.82, -0.35);
          rootGroup.add(loaf);
        }
        addPropBox(2.45, 1.15, -hd + 0.6, 1.55, 2.3, 0.95, trimMat);
        addPropBox(2.45, 1.15, -hd + 1.09, 1.1, 0.62, 0.05, glassMat, false);
        addPropBox(-hw + 0.68, 0.32, -0.3, 0.65, 0.62, 0.9, flourMat);
        // Marble bistro table
        addPropBox(-hw + 0.98, 0.72, 1.05, 0.95, 0.06, 0.95, new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35 }), false);
        const bistroPed = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 0.68, 8), trimMat);
        bistroPed.position.set(-hw + 0.98, 0.34, 1.05);
        rootGroup.add(bistroPed);
        addBoxCollider(-hw + 0.98, 1.05, 0.95, 0.95);
      }
      break;
    }

    case 'residential': {
      // Woven rug + tufted sofa + end-table lamp + coffee table with mug + media credenza & TV
      const rug = new THREE.Mesh(
        new THREE.PlaneGeometry(3.1, 2.3),
        new THREE.MeshStandardMaterial({ color: venue.accentColor, roughness: 0.92 })
      );
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(1.75, 0.02, -0.35);
      rootGroup.add(rug);
      addPropBox(2.45, 0.26, -0.35, 0.86, 0.44, 2.15, accentMat);
      addPropBox(2.8, 0.62, -0.35, 0.22, 0.64, 2.15, accentMat, false);
      addPropBox(2.45, 0.44, -1.36, 0.86, 0.38, 0.18, accentMat, false);
      addPropBox(2.45, 0.44, 0.66, 0.86, 0.38, 0.18, accentMat, false);
      // Coffee table + magazine + table lamp beside sofa
      addPropBox(1.3, 0.24, -0.35, 0.62, 0.48, 1.15, woodMat);
      addPropBox(2.45, 0.28, -1.78, 0.48, 0.56, 0.48, darkWoodMat);
      const lampShade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.22, 0.26, 10),
        new THREE.MeshBasicMaterial({ color: '#fef3c7' })
      );
      lampShade.position.set(2.45, 0.82, -1.78);
      rootGroup.add(lampShade);
      addPropBox(-hw + 0.62, 0.42, 0.85, 0.58, 0.84, 1.55, darkWoodMat);
      addPropBox(-hw + 0.56, 1.24, 0.85, 0.12, 0.72, 1.28, trimMat, false);
      addFramedArt(hw - 0.14, 2.1, -0.35, 1.4, 0.95, -Math.PI / 2, '#f59e0b');
      break;
    }

    case 'print_shop': {
      // Offset press rollers + CMYK ink barrels + pallet of newsprint paper + guillotine paper cutter
      addPropBox(2.05, 0.72, -0.75, 1.75, 1.44, 1.35, metalMat);
      for (const ry of [0.95, 1.25]) {
        const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 10), trimMat);
        roller.rotation.z = Math.PI / 2;
        roller.position.set(2.05, ry, -0.1);
        rootGroup.add(roller);
      }
      const inkColors = ['#06b6d4', '#ec4899', '#eab308', '#0f172a'];
      for (let d = 0; d < 4; d++) {
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.52, 8),
          new THREE.MeshStandardMaterial({ color: inkColors[d], roughness: 0.45 })
        );
        barrel.position.set(1.3 + d * 0.44, 0.26, -hd + 0.52);
        rootGroup.add(barrel);
      }
      const paperMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.75 });
      addPropBox(-hw + 0.82, 0.48, 0.65, 0.9, 0.96, 1.05, paperMat);
      addPropBox(-hw + 0.82, 0.08, 0.65, 0.98, 0.12, 1.12, woodMat, false);
      break;
    }

    case 'pawn_clock': {
      // Midtown Clock & Pawn Flagship Interior:
      // 1. Central velvet-lined glass jewelry/watch showcase + brass pawn balance scale
      const velvetMat = new THREE.MeshStandardMaterial({ color: '#581c87', roughness: 0.9 });
      const sunburstMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.38 });
      const spruceMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.82, roughness: 0.22 });

      addPropBox(1.85, 0.36, -0.15, 1.92, 0.72, 0.78, darkWoodMat);
      addPropBox(1.85, 0.74, -0.15, 1.78, 0.06, 0.66, velvetMat, false);
      addPropBox(1.85, 0.96, -0.15, 1.86, 0.4, 0.72, glassMat, false);
      // Pocket watches & gold rings inside glass counter
      for (const wx of [1.22, 1.62, 2.02, 2.42]) {
        const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), brassMat);
        watch.position.set(wx, 0.79, -0.15);
        rootGroup.add(watch);
      }
      // Brass balance scale sitting on top of counter
      const scalePole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.34, 8), brassMat);
      scalePole.position.set(2.42, 1.32, -0.15);
      const scaleArm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.025), brassMat);
      scaleArm.position.set(2.42, 1.46, -0.15);
      const panL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.02, 10), brassMat);
      panL.position.set(2.26, 1.32, -0.15);
      const panR = panL.clone();
      panR.position.x = 2.58;
      rootGroup.add(scalePole, scaleArm, panL, panR);

      // 2. Ornate Grandfather Clock on West wall with glass pendulum chamber, brass weights & dial hands
      addPropBox(-hw + 0.62, 1.25, -0.75, 0.68, 2.5, 0.56, darkWoodMat);
      addPropBox(-hw + 0.62, 2.56, -0.75, 0.78, 0.16, 0.64, brassMat, false);
      addPropBox(-hw + 0.95, 1.05, -0.75, 0.04, 1.15, 0.36, glassMat, false);
      const pendRod = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.75, 0.02), brassMat);
      pendRod.position.set(-hw + 0.88, 1.15, -0.75);
      const pendBob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12), brassMat);
      pendBob.rotation.z = Math.PI / 2;
      pendBob.position.set(-hw + 0.88, 0.74, -0.75);
      const face = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16),
        new THREE.MeshBasicMaterial({ color: '#fef3c7' })
      );
      face.rotation.z = Math.PI / 2;
      face.position.set(-hw + 0.99, 2.02, -0.75);
      const handH = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.03), trimMat);
      handH.position.set(-hw + 1.02, 2.06, -0.75);
      const handM = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.16), trimMat);
      handM.position.set(-hw + 1.02, 2.02, -0.68);
      rootGroup.add(pendRod, pendBob, face, handH, handM);

      // 3. Ticking Wall Clock Gallery along East wall (3 distinct framed clocks with hands)
      for (let c = 0; c < 3; c++) {
        const cz = -1.35 + c * 1.15;
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, c === 1 ? 8 : 16), brassMat);
        bezel.rotation.z = Math.PI / 2;
        bezel.position.set(hw - 0.14, 2.25, cz);
        const dial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26, 0.26, 0.09, 14),
          new THREE.MeshBasicMaterial({ color: '#fef3c7' })
        );
        dial.rotation.z = Math.PI / 2;
        dial.position.set(hw - 0.15, 2.25, cz);
        const ckHand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.03), trimMat);
        ckHand.position.set(hw - 0.18, 2.31, cz);
        rootGroup.add(bezel, dial, ckHand);
      }

      // 4. Hung Guitars & Brass Trumpet Rack + Vintage Stereo Turntable Credenza + Steel Pawn Safe
      addPropBox(2.15, 0.45, -hd + 0.56, 2.1, 0.9, 0.62, woodMat);
      // Heavy steel pawn safe under East-North wall
      addPropBox(3.45, 0.52, -hd + 0.56, 0.85, 1.04, 0.72, metalMat);
      const safeDial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), chromeMat);
      safeDial.rotation.x = Math.PI / 2;
      safeDial.position.set(3.45, 0.62, -hd + 0.94);
      // Guitars & trumpet mounted on East wall below clocks
      for (const [gz, gMat] of [
        [-1.2, sunburstMat],
        [-0.35, spruceMat],
      ] as Array<[number, THREE.Material]>) {
        const gBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.34), gMat);
        gBody.position.set(hw - 0.16, 1.25, gz);
        const gNeck = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.08), darkWoodMat);
        gNeck.position.set(hw - 0.16, 1.68, gz);
        rootGroup.add(gBody, gNeck);
      }
      const hornBell = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 10), brassMat);
      hornBell.rotation.x = Math.PI / 2;
      hornBell.position.set(hw - 0.22, 1.38, 0.55);
      // Vintage turntable + CRT radio on NE credenza
      addPropBox(1.85, 0.96, -hd + 0.56, 0.52, 0.1, 0.44, trimMat, false);
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 14), trimMat);
      lp.position.set(1.85, 1.02, -hd + 0.56);
      addPropBox(2.55, 1.12, -hd + 0.56, 0.46, 0.4, 0.42, new THREE.MeshStandardMaterial({ map: textures.crtScreen }), false);
      rootGroup.add(safeDial, hornBell, lp);
      break;
    }

    case 'cinema': {
      // Glowing 35mm projection screen + crimson velvet rows + brass & red popcorn popper cart + movie posters
      const velvetMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.78 });
      const popcornMat = new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.85, flatShading: true });
      const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(3.85, 2.05, 0.1), trimMat);
      screenFrame.position.set(1.9, 1.85, -hd + 0.14);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(3.55, 1.8),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', emissive: '#334155', emissiveIntensity: 0.35 })
      );
      screen.position.set(1.9, 1.85, -hd + 0.2);
      rootGroup.add(screenFrame, screen);
      for (const rz of [-0.5, 0.8]) {
        addPropBox(1.95, 0.3, rz, 2.35, 0.42, 0.58, velvetMat);
        addPropBox(1.95, 0.68, rz + 0.22, 2.35, 0.44, 0.16, accentMat, false);
      }
      // Classic brass popcorn cart with yellow popcorn mound on West side
      addPropBox(-hw + 0.75, 0.45, 0.65, 0.72, 0.9, 0.72, accentMat);
      addPropBox(-hw + 0.75, 1.22, 0.65, 0.66, 0.66, 0.66, glassMat, false);
      addPropBox(-hw + 0.75, 1.05, 0.65, 0.56, 0.28, 0.56, popcornMat, false);
      addPropBox(-hw + 0.75, 1.6, 0.65, 0.76, 0.12, 0.76, brassMat, false);
      addFramedArt(hw - 0.14, 2.15, 0.2, 0.9, 1.3, -Math.PI / 2, '#fb7185');
      break;
    }

    case 'union_hall': {
      // Long oak conference table + speaker lectern with mic + stacked meeting chairs + framed union crest
      addPropBox(1.95, 0.74, -0.15, 1.38, 0.08, 3.05, darkWoodMat, false);
      for (const tz of [-1.25, 0.95]) {
        addPropBox(1.95, 0.36, tz, 0.9, 0.7, 0.22, darkWoodMat, false);
      }
      addBoxCollider(1.95, -0.15, 1.38, 3.05);
      addPropBox(-hw + 0.88, 0.62, 0.85, 0.68, 1.24, 0.68, darkWoodMat);
      const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6), brassMat);
      mic.position.set(-hw + 0.88, 1.35, 0.75);
      rootGroup.add(mic);
      addFramedArt(1.95, 2.2, -hd + 0.14, 1.6, 1.1, 0, '#1e3a8a');
      break;
    }

    case 'warehouse_office': {
      // Pallet stack + yellow pallet jack + steel employee lockers
      const yellowMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45 });
      addPropBox(2.25, 0.58, -0.95, 1.15, 1.16, 1.15, woodMat);
      addPropBox(2.25, 0.58, -0.95, 1.2, 0.1, 1.2, darkWoodMat, false);
      addPropBox(2.25, 1.58, -0.95, 0.82, 0.85, 0.82, woodMat, false);
      addPropBox(2.25, 0.12, 0.15, 0.68, 0.18, 0.95, yellowMat);
      addPropBox(2.25, 0.68, 0.6, 0.1, 1.05, 0.1, yellowMat, false);
      addPropBox(-hw + 0.65, 0.95, 0.75, 0.68, 1.9, 1.5, metalMat);
      break;
    }

    case 'bunker_ops': {
      // Server racks with blinking LEDs + tactical operations desk + reinforced vault bulkhead door
      for (const sx of [1.95, 3.1]) {
        addPropBox(sx, 1.15, -hd + 0.65, 0.85, 2.3, 0.82, trimMat);
        for (let r = 0; r < 4; r++) {
          const led = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 0.04, 0.02),
            new THREE.MeshBasicMaterial({ color: r % 2 === 0 ? '#22c55e' : '#38bdf8' })
          );
          led.position.set(sx, 0.7 + r * 0.42, -hd + 1.07);
          rootGroup.add(led);
        }
      }
      addPropBox(2.05, 0.44, 0.25, 1.45, 0.88, 1.15, metalMat);
      addPropBox(2.05, 1.06, 0.1, 1.1, 0.36, 0.1, new THREE.MeshBasicMaterial({ map: textures.crtScreen }), false);
      const vaultDoor = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.16, 16), metalMat);
      vaultDoor.rotation.z = Math.PI / 2;
      vaultDoor.position.set(hw - 0.12, 1.3, 0.3);
      rootGroup.add(vaultDoor);
      break;
    }

    case 'library': {
      // Mahogany bookcases packed with colorful spines + rolling ladder + reading desk with green banker's lamp
      const spineColors = ['#991b1b', '#1e40af', '#065f46', '#92400e', '#4c1d95'];
      for (const bz of [-1.25, 0.45]) {
        addPropBox(2.35, 1.15, bz, 2.6, 2.3, 0.62, darkWoodMat);
        for (let s = 0; s < 3; s++) {
          const sy = 0.55 + s * 0.58;
          for (let k = 0; k < 8; k++) {
            addPropBox(
              1.25 + k * 0.3,
              sy + 0.16,
              bz + 0.22,
              0.22,
              0.36,
              0.18,
              new THREE.MeshStandardMaterial({ color: spineColors[(s + k) % spineColors.length], roughness: 0.7 }),
              false
            );
          }
        }
      }
      // Leaning oak library ladder against East bookcase
      addPropBox(3.1, 1.25, -0.82, 0.48, 2.45, 0.08, woodMat, false);
      addPropBox(-hw + 1.0, 0.72, 1.0, 1.05, 0.08, 1.75, darkWoodMat, false);
      addPropBox(-hw + 1.0, 0.36, 1.0, 0.72, 0.72, 1.35, woodMat);
      const bankerShade = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.14, 0.18),
        new THREE.MeshStandardMaterial({ color: '#15803d', emissive: '#14532d', emissiveIntensity: 0.4 })
      );
      bankerShade.position.set(-hw + 1.0, 0.98, 1.0);
      rootGroup.add(bankerShade);
      break;
    }

    case 'school': {
      // Green slate chalkboard + student wooden desks + classroom globe on West table
      const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(3.46, 1.56, 0.08), darkWoodMat);
      boardFrame.position.set(2.05, 1.75, -hd + 0.14);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(3.28, 1.38, 0.08),
        new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.75 })
      );
      board.position.set(2.05, 1.75, -hd + 0.17);
      rootGroup.add(boardFrame, board);
      for (const dx of [1.45, 3.05]) {
        for (const dz of [-0.85, 0.8]) {
          addPropBox(dx, 0.72, dz, 0.85, 0.06, 0.62, woodMat, false);
          addPropBox(dx, 0.36, dz, 0.7, 0.72, 0.5, metalMat);
        }
      }
      addPropBox(-hw + 0.75, 0.42, 0.9, 0.75, 0.84, 0.75, darkWoodMat);
      const globeSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 12, 10),
        new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.4 })
      );
      globeSphere.position.set(-hw + 0.75, 1.12, 0.9);
      rootGroup.add(globeSphere);
      break;
    }

    case 'precinct': {
      // West steel bar cell + evidence lockers + mugshot height board + brass shield plaque
      addPropBox(-hw + 1.15, 0.16, 0.65, 1.95, 0.32, 2.1, metalMat);
      for (let bx = -hw + 0.3; bx <= -hw + 2.05; bx += 0.28) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), metalMat);
        bar.position.set(bx, 1.4, 1.65);
        rootGroup.add(bar);
      }
      addBoxCollider(-hw + 1.15, 0.65, 1.95, 2.1);
      addPropBox(2.45, 1.1, -hd + 0.6, 2.1, 2.2, 0.68, trimMat);
      // Mugshot chart on East wall
      addFramedArt(hw - 0.14, 1.85, 0.15, 1.4, 1.9, -Math.PI / 2, '#f8fafc');
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.35, 0.08, 6),
        brassMat
      );
      shield.rotation.x = Math.PI / 2;
      shield.position.set(2.45, 2.7, -hd + 0.16);
      rootGroup.add(shield);
      break;
    }

    case 'fire_hall': {
      // Detailed multi-part red fire engine + brass pole + wall red fire-hose reel + turnout lockers
      const fireRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 });
      const tireMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 });
      addPropBox(2.45, 0.85, -0.65, 2.02, 1.25, 3.3, fireRedMat);
      addPropBox(2.45, 1.72, 0.18, 1.92, 0.72, 1.32, fireRedMat, false);
      addPropBox(2.45, 1.68, 0.86, 1.78, 0.54, 0.06, glassMat, false);
      addPropBox(2.45, 1.62, -1.35, 0.62, 0.18, 1.85, metalMat, false);
      const lightbar = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.14, 0.24),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      lightbar.position.set(2.45, 2.16, 0.32);
      rootGroup.add(lightbar);
      for (const wx of [1.45, 3.45]) {
        for (const wz of [-1.75, 0.45]) {
          const wMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12), tireMat);
          wMesh.rotation.z = Math.PI / 2;
          wMesh.position.set(wx, 0.34, wz);
          rootGroup.add(wMesh);
        }
      }
      // Coiled hose reel on East wall
      const hoseReel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 8, 14), fireRedMat);
      hoseReel.rotation.y = Math.PI / 2;
      hoseReel.position.set(hw - 0.18, 1.55, 0.95);
      rootGroup.add(hoseReel);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, wallH, 10), brassMat);
      pole.position.set(-hw + 1.05, wallH / 2, 0.85);
      rootGroup.add(pole);
      addBoxCollider(-hw + 1.05, 0.85, 0.42, 0.42);
      break;
    }

    case 'hospital': {
      // Hospital beds + rolling IV drip stand + glowing ECG heart monitor + emergency red cross
      const sheetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
      const pillowMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.75 });
      const ecgMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });
      for (const bx of [1.65, 3.35]) {
        addPropBox(bx, 0.28, -0.8, 1.02, 0.42, 1.98, metalMat);
        addPropBox(bx, 0.56, -0.8, 0.96, 0.2, 1.9, sheetMat, false);
        addPropBox(bx, 0.7, -1.52, 0.62, 0.12, 0.34, pillowMat, false);
        addPropBox(bx, 0.68, -1.78, 1.02, 0.84, 0.08, metalMat, false);
        addPropBox(bx + 0.62, 1.08, -1.55, 0.36, 0.32, 0.22, ecgMat, false);
        // Rolling IV drip stand beside head of bed
        const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.7, 6), metalMat);
        ivPole.position.set(bx - 0.62, 0.85, -1.45);
        const ivBag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.06), glassMat);
        ivBag.position.set(bx - 0.62, 1.56, -1.45);
        rootGroup.add(ivPole, ivBag);
      }
      const medFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.06), metalMat);
      medFrame.position.set(2.4, 2.75, -hd + 0.13);
      const medCrossV = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.86, 0.06),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      medCrossV.position.set(2.4, 2.75, -hd + 0.16);
      const medCrossH = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.24, 0.06),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      medCrossH.position.set(2.4, 2.75, -hd + 0.16);
      rootGroup.add(medFrame, medCrossV, medCrossH);
      break;
    }
    default:
      break;
  }

  // 7. Lv.2 & Lv.3 Interior Upgrades (Potted Corner Plants + Warm Brass Wall Sconces)
  if (level >= 2) {
    const potMat = new THREE.MeshStandardMaterial({ map: textures.terracottaPot, roughness: 0.8 });
    const leafMat = new THREE.MeshStandardMaterial({ map: textures.leafPixel, roughness: 0.7 });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#452b19', roughness: 0.85 });
    for (const px of [-hw + 0.62, hw - 0.62]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 10), potMat);
      pot.position.set(px, 0.21, -hd + 0.55);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.36, 6), stemMat);
      stem.position.set(px, 0.55, -hd + 0.55);
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), leafMat);
      crown1.position.set(px, 0.82, -hd + 0.55);
      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), leafMat);
      crown2.position.set(px + 0.12, 1.02, -hd + 0.5);
      rootGroup.add(pot, stem, crown1, crown2);
      addBoxCollider(px, -hd + 0.55, 0.55, 0.55);
    }
  }
  if (level >= 3) {
    const sconceBulbMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
    for (const sx of [-rw * 0.34, rw * 0.34]) {
      const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.05), brassMat);
      backplate.position.set(sx, 2.25, -hd + 0.13);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 8, 1, true), sconceBulbMat);
      shade.rotation.x = Math.PI;
      shade.position.set(sx, 2.34, -hd + 0.22);
      rootGroup.add(backplate, shade);
    }
  }

  return {
    colliders,
    interactables,
    bounds: {
      minX: -hw + 0.35,
      maxX: hw - 0.35,
      minZ: -hd + 0.35,
      maxZ: hd - 0.35,
    },
    exitPos: { x: 0, z: hd - 0.95 },
    perkPos: { x: perkX, z: perkZ + 0.55 },
    upgradePos: { x: upgX - 0.55, z: upgZ },
    npcRigs,
    npcIdleMeshes,
    halos,
  };
}
