import * as THREE from 'three';
import { AABBBox } from '../data/cityMap';
import { VenueDef } from '../data/venues';
import { NearbyPrompt } from '../types/game';
import { buildCharacterRig, CharacterRigHandles } from './characterBuilder';
import { PS1TexturePack } from './textures';

export interface VenueInteractMeta {
  type: NearbyPrompt['type'];
  id: string | number;
  x: number;
  z: number;
  reach: number;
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
  const backSignTex = textures.createSignBoardTexture(
    venue.name,
    `${venue.subtitle} · LV.${level}/3`,
    '#0f172a',
    '#f8fafc',
    venue.accentColor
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
  const exitRing = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.56, 18),
    new THREE.MeshBasicMaterial({ color: '#22c55e', side: THREE.DoubleSide })
  );
  exitRing.rotation.x = -Math.PI / 2;
  exitRing.position.set(0, 0.03, -0.58);
  const exitHit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 1.1), hitMat);
  exitHit.position.set(0, 1.2, -0.2);
  exitGroup.add(doorFrame, doorPanel, doorGlass, pushBar, welcomeMat, exitHousing, exitSign, exitRing, exitHit);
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

  const perkRing = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.58, 18),
    new THREE.MeshBasicMaterial({
      color: perkClaimedToday ? '#64748b' : '#10b981',
      side: THREE.DoubleSide,
    })
  );
  perkRing.rotation.x = -Math.PI / 2;
  perkRing.position.set(0, 0.03, 0.58);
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
    perkRing,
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
  const upgRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.56, 18),
    new THREE.MeshBasicMaterial({
      color: level >= 3 ? '#10b981' : '#f59e0b',
      side: THREE.DoubleSide,
    })
  );
  upgRing.rotation.x = -Math.PI / 2;
  upgRing.position.set(-0.55, 0.03, 0);
  const upgHit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 1.0), hitMat);
  upgHit.position.y = 0.9;
  upgGroup.add(kioskPed, kioskTop, crt, upgBeacon, upgRing, upgHit);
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
      // Double beverage coolers with illuminated interior shelves & drink rows + central snack gondola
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
      // West wall shelf rack + East snack gondola
      addPropBox(-hw + 0.68, 0.85, 0.45, 0.64, 1.7, 2.35, darkWoodMat);
      addPropBox(1.85, 0.72, 0.15, 0.72, 1.44, 2.15, woodMat);
      for (const sy of [0.55, 0.98, 1.38]) {
        addPropBox(1.85, sy, 0.15, 0.78, 0.05, 2.18, accentMat, false);
      }
      break;
    }

    case 'laundromat': {
      // Stainless steel front-loaders with recessed glass drums + folding table + folded laundry stacks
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
      addPropBox(1.85, 0.44, -0.35, 1.25, 0.88, 2.1, woodMat);
      // Folded linen stacks & detergent bottle on folding table
      addPropBox(1.78, 0.94, -0.75, 0.42, 0.12, 0.36, accentMat, false);
      addPropBox(1.78, 1.05, -0.75, 0.38, 0.1, 0.34, whiteEnamel, false);
      addPropBox(1.92, 1.0, 0.25, 0.22, 0.24, 0.18, brassMat, false);
      break;
    }

    case 'auto_garage': {
      // Two-post hydraulic lift + detailed 8-part coupe + red rolling tool chest + stacked tires
      const liftMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.48 });
      const tireMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.88 });
      const carPaintMat = new THREE.MeshStandardMaterial({ color: venue.accentColor, metalness: 0.45, roughness: 0.35 });
      // Two lift columns + top hydraulic beam
      addPropBox(1.98, 1.35, -0.75, 0.24, 2.7, 0.24, liftMat);
      addPropBox(3.82, 1.35, -0.75, 0.24, 2.7, 0.24, liftMat);
      addPropBox(2.9, 2.66, -0.75, 2.08, 0.16, 0.24, liftMat, false);
      // Raised coupe chassis, cabin, windshield, bumpers, 4 wheels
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

      // Red drawer tool chest + tire stack on West side
      addPropBox(-hw + 0.72, 0.62, 0.85, 0.82, 1.24, 1.4, liftMat);
      for (let dIdx = 0; dIdx < 4; dIdx++) {
        addPropBox(-hw + 1.15, 0.28 + dIdx * 0.25, 0.85, 0.04, 0.16, 1.24, metalMat, false);
      }
      for (let t = 0; t < 3; t++) {
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), tireMat);
        tire.position.set(-hw + 0.78, 0.14 + t * 0.23, -1.15);
        rootGroup.add(tire);
      }
      addBoxCollider(-hw + 0.78, -1.15, 0.68, 0.68);
      break;
    }

    case 'diner': {
      // Chrome-trimmed East pie/espresso counter + swivel stools + 2 padded West booths + menu board
      addPropBox(2.35, 0.48, -0.85, 0.78, 0.96, 2.35, woodMat);
      addPropBox(2.35, 0.99, -0.85, 0.88, 0.08, 2.45, metalMat, false);
      // Espresso machine & glass pie dome on counter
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
        rootGroup.add(tLeg);
        addBoxCollider(-hw + 0.98, bz, 1.2, 0.82);
        addPropBox(-hw + 0.98, 0.46, bz - 0.62, 1.26, 0.92, 0.36, accentMat);
        addPropBox(-hw + 0.98, 0.46, bz + 0.62, 1.26, 0.92, 0.36, accentMat);
      }
      addFramedArt(hw - 0.15, 2.35, -0.85, 1.9, 1.0, -Math.PI / 2, '#1e293b');
      break;
    }

    case 'lounge': {
      // Backlit bottle display cabinet + tufted VIP corner sofa + brass/glass cocktail table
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
      // Corner booth sofa + cushions + glass table
      addPropBox(-hw + 0.85, 0.28, 1.1, 1.02, 0.44, 2.3, accentMat);
      addPropBox(-hw + 0.44, 0.68, 1.1, 0.22, 0.52, 2.3, accentMat, false);
      addPropBox(-hw + 2.02, 0.44, 1.1, 0.78, 0.06, 1.4, glassMat, false);
      addPropBox(-hw + 2.02, 0.22, 1.1, 0.42, 0.4, 0.9, brassMat);
      addFramedArt(-hw + 0.14, 2.15, 0.9, 1.5, 1.0, Math.PI / 2);
      break;
    }

    case 'records': {
      // Slanted oak LP flip bins + wood hi-fi speakers with woofers + wall album sleeves
      for (const bx of [1.55, 2.85]) {
        addPropBox(bx, 0.45, -0.55, 0.92, 0.9, 1.85, darkWoodMat);
        for (let r = 0; r < 5; r++) {
          addPropBox(bx, 0.98, -1.2 + r * 0.34, 0.78, 0.28, 0.06, r % 2 === 0 ? accentMat : trimMat, false);
        }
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
      // Multi-shelf steel parcel rack + cardboard cartons
      addPropBox(-hw + 0.72, 1.05, 0.35, 0.84, 2.1, 3.0, metalMat);
      for (const sy of [0.35, 1.05, 1.75]) {
        addPropBox(-hw + 0.72, sy, 0.35, 0.88, 0.05, 3.04, trimMat, false);
      }
      addPropBox(2.1, 0.45, -1.1, 1.1, 0.9, 1.1, boxMat);
      addPropBox(2.1, 0.91, -1.1, 1.12, 0.03, 0.12, tapeMat, false);
      addPropBox(2.15, 1.22, -1.05, 0.82, 0.65, 0.82, boxMat, false);
      addPropBox(2.15, 1.55, -1.05, 0.84, 0.03, 0.1, tapeMat, false);
      break;
    }

    case 'pharmacy': {
      // Apothecary shelving with bottle jars + glass showcase + framed green cross
      addPropBox(1.95, 1.1, -hd + 0.45, 2.5, 2.2, 0.55, darkWoodMat);
      for (let s = 0; s < 3; s++) {
        const sy = 0.7 + s * 0.52;
        for (let b = 0; b < 5; b++) {
          const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 8), accentMat);
          jar.position.set(1.1 + b * 0.42, sy + 0.14, -hd + 0.62);
          rootGroup.add(jar);
        }
      }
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
      // Wooden-base glass pastry display case with golden loaves + deck oven + bistro table
      const crustMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.75 });
      addPropBox(2.0, 0.36, -0.35, 1.8, 0.72, 0.86, woodMat);
      addPropBox(2.0, 0.96, -0.35, 1.74, 0.52, 0.78, glassMat, false);
      for (const lx of [1.45, 1.98, 2.5]) {
        const loaf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.2), crustMat);
        loaf.position.set(lx, 0.82, -0.35);
        rootGroup.add(loaf);
      }
      addPropBox(2.45, 1.15, -hd + 0.6, 1.55, 2.3, 0.95, trimMat);
      addPropBox(2.45, 1.15, -hd + 1.09, 1.1, 0.62, 0.05, glassMat, false);
      // Marble bistro table
      addPropBox(-hw + 0.98, 0.72, 1.05, 0.95, 0.06, 0.95, new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35 }), false);
      const bistroPed = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 0.68, 8), trimMat);
      bistroPed.position.set(-hw + 0.98, 0.34, 1.05);
      rootGroup.add(bistroPed);
      addBoxCollider(-hw + 0.98, 1.05, 0.95, 0.95);
      break;
    }

    case 'residential': {
      // Woven rug + tufted sofa with throw pillows + end-table lamp + coffee table + media credenza & TV
      const rug = new THREE.Mesh(
        new THREE.PlaneGeometry(3.1, 2.3),
        new THREE.MeshStandardMaterial({ color: venue.accentColor, roughness: 0.92 })
      );
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(1.75, 0.02, -0.35);
      rootGroup.add(rug);
      // Sofa seat, backrest, armrests, cushions
      addPropBox(2.45, 0.26, -0.35, 0.86, 0.44, 2.15, accentMat);
      addPropBox(2.8, 0.62, -0.35, 0.22, 0.64, 2.15, accentMat, false);
      addPropBox(2.45, 0.44, -1.36, 0.86, 0.38, 0.18, accentMat, false);
      addPropBox(2.45, 0.44, 0.66, 0.86, 0.38, 0.18, accentMat, false);
      // Coffee table + lamp
      addPropBox(1.3, 0.24, -0.35, 0.62, 0.48, 1.15, woodMat);
      addPropBox(-hw + 0.62, 0.42, 0.85, 0.58, 0.84, 1.55, darkWoodMat);
      addPropBox(-hw + 0.56, 1.24, 0.85, 0.12, 0.72, 1.28, trimMat, false);
      addFramedArt(hw - 0.14, 2.1, -0.35, 1.4, 0.95, -Math.PI / 2, '#f59e0b');
      break;
    }

    case 'print_shop': {
      addPropBox(2.05, 0.72, -0.75, 1.75, 1.44, 1.35, metalMat);
      for (const ry of [0.95, 1.25]) {
        const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 10), trimMat);
        roller.rotation.z = Math.PI / 2;
        roller.position.set(2.05, ry, -0.1);
        rootGroup.add(roller);
      }
      const paperMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.75 });
      addPropBox(-hw + 0.82, 0.48, 0.65, 0.9, 0.96, 1.05, paperMat);
      addPropBox(-hw + 0.82, 0.08, 0.65, 0.98, 0.12, 1.12, woodMat, false);
      break;
    }

    case 'pawn_clock': {
      addPropBox(1.85, 0.38, -0.15, 1.78, 0.76, 0.74, darkWoodMat);
      addPropBox(1.85, 0.94, -0.15, 1.72, 0.42, 0.68, glassMat, false);
      addPropBox(-hw + 0.68, 1.25, -0.75, 0.68, 2.5, 0.54, darkWoodMat);
      addPropBox(-hw + 0.68, 2.55, -0.75, 0.78, 0.16, 0.62, brassMat, false);
      const face = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.06, 14),
        new THREE.MeshBasicMaterial({ color: '#fef3c7' })
      );
      face.rotation.z = Math.PI / 2;
      face.position.set(-hw + 1.03, 2.0, -0.75);
      rootGroup.add(face);
      break;
    }

    case 'cinema': {
      const velvetMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.78 });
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
      addPropBox(-hw + 0.75, 0.45, 0.65, 0.72, 0.9, 0.72, accentMat);
      addPropBox(-hw + 0.75, 1.22, 0.65, 0.66, 0.66, 0.66, glassMat, false);
      break;
    }

    case 'union_hall': {
      addPropBox(1.95, 0.74, -0.15, 1.38, 0.08, 3.05, darkWoodMat, false);
      for (const tz of [-1.25, 0.95]) {
        addPropBox(1.95, 0.36, tz, 0.9, 0.7, 0.22, darkWoodMat, false);
      }
      addBoxCollider(1.95, -0.15, 1.38, 3.05);
      addPropBox(-hw + 0.88, 0.62, 0.85, 0.68, 1.24, 0.68, darkWoodMat);
      addFramedArt(1.95, 2.2, -hd + 0.14, 1.6, 1.1, 0, '#1e3a8a');
      break;
    }

    case 'warehouse_office': {
      addPropBox(2.25, 0.58, -0.95, 1.15, 1.16, 1.15, woodMat);
      addPropBox(2.25, 0.58, -0.95, 1.2, 0.1, 1.2, darkWoodMat, false);
      addPropBox(2.25, 1.58, -0.95, 0.82, 0.85, 0.82, woodMat, false);
      addPropBox(-hw + 0.65, 0.75, 0.75, 0.68, 1.5, 1.5, metalMat);
      break;
    }

    case 'bunker_ops': {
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
      break;
    }

    case 'library': {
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
      break;
    }

    case 'precinct': {
      // West steel bar cell + evidence lockers + brass shield plaque
      addPropBox(-hw + 1.15, 0.16, 0.65, 1.95, 0.32, 2.1, metalMat);
      for (let bx = -hw + 0.3; bx <= -hw + 2.05; bx += 0.28) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), metalMat);
        bar.position.set(bx, 1.4, 1.65);
        rootGroup.add(bar);
      }
      addBoxCollider(-hw + 1.15, 0.65, 1.95, 2.1);
      addPropBox(2.45, 1.1, -hd + 0.6, 2.1, 2.2, 0.68, trimMat);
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
      // Detailed multi-part red fire engine + brass pole + wall hose rack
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
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, wallH, 10), brassMat);
      pole.position.set(-hw + 1.05, wallH / 2, 0.85);
      rootGroup.add(pole);
      addBoxCollider(-hw + 1.05, 0.85, 0.42, 0.42);
      break;
    }

    case 'hospital': {
      const sheetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
      const pillowMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.75 });
      for (const bx of [1.65, 3.35]) {
        addPropBox(bx, 0.28, -0.8, 1.02, 0.42, 1.98, metalMat);
        addPropBox(bx, 0.56, -0.8, 0.96, 0.2, 1.9, sheetMat, false);
        addPropBox(bx, 0.7, -1.52, 0.62, 0.12, 0.34, pillowMat, false);
        addPropBox(bx, 0.68, -1.78, 1.02, 0.84, 0.08, metalMat, false);
        addPropBox(bx + 0.62, 1.08, -1.55, 0.36, 0.32, 0.22, glassMat, false);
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
  };
}
