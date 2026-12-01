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
  const wallH = 3.85;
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

  // 1. Lighting
  const amb = new THREE.AmbientLight('#dbeafe', 0.52);
  const mainPt = new THREE.PointLight('#fef3c7', 1.55, Math.max(rw, rd) * 1.9, 1.2);
  mainPt.position.set(0, wallH - 0.55, -0.4);
  const accentPt = new THREE.PointLight(venue.accentColor, 0.95, 11, 1.4);
  accentPt.position.set(0, 2.5, -hd + 1.2);
  rootGroup.add(amb, mainPt, accentPt);

  // 2. Floor, Ceiling, Baseboards & Shell Walls
  const floorTex =
    venue.floorStyle === 'wood'
      ? textures.venueWoodFloor
      : venue.floorStyle === 'tile'
      ? textures.venueTileFloor
      : textures.concreteFloor;
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: venue.floorStyle === 'tile' ? '#d8e2ee' : '#ffffff',
    roughness: venue.floorStyle === 'concrete' ? 0.88 : 0.65,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  rootGroup.add(floor);

  const ceilingMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.95 });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = wallH;
  rootGroup.add(ceiling);

  const wallMat = new THREE.MeshStandardMaterial({
    map: venue.floorStyle === 'concrete' ? textures.cinderWall : undefined,
    color: venue.wallColor,
    roughness: 0.85,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });
  const accentMat = new THREE.MeshStandardMaterial({ color: venue.accentColor, roughness: 0.45 });
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodBench, roughness: 0.72 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.65, roughness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    emissive: '#0c4a6e',
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.62,
    roughness: 0.15,
  });

  // Back (North), West, East walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(rw, wallH, 0.2), wallMat);
  backWall.position.set(0, wallH / 2, -hd);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, wallH, rd), wallMat);
  leftWall.position.set(-hw, wallH / 2, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, wallH, rd), wallMat);
  rightWall.position.set(hw, wallH / 2, 0);

  // South front wall with central exit doorway gap
  const segW = Math.max(1.2, (rw - 1.5) / 2);
  const frontL = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, 0.2), wallMat);
  frontL.position.set(-hw + segW / 2, wallH / 2, hd);
  const frontR = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, 0.2), wallMat);
  frontR.position.set(hw - segW / 2, wallH / 2, hd);
  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(1.6, wallH - 2.35, 0.2), wallMat);
  frontHeader.position.set(0, 2.35 + (wallH - 2.35) / 2, hd);
  rootGroup.add(backWall, leftWall, rightWall, frontL, frontR, frontHeader);

  // Interior overhead lamp fixtures
  for (const lx of [-rw * 0.22, rw * 0.22]) {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.28), trimMat);
    fixture.position.set(lx, wallH - 0.05, 0);
    const tube = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.05, 0.18),
      new THREE.MeshBasicMaterial({ color: '#fef9c3' })
    );
    tube.position.set(lx, wallH - 0.09, 0);
    rootGroup.add(fixture, tube);
  }

  // Main Interior Signboard on Back Wall
  const backSignTex = textures.createSignBoardTexture(
    venue.name,
    `${venue.subtitle} · LV.${level}/3`,
    '#0f172a',
    '#f8fafc',
    venue.accentColor
  );
  const backSign = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.min(rw * 0.56, 4.4), 1.1),
    new THREE.MeshBasicMaterial({ map: backSignTex })
  );
  backSign.position.set(0, 2.78, -hd + 0.14);
  rootGroup.add(backSign);

  // 3. South Exit Doorway (Interactive)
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

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.32, 0.18), trimMat);
  doorFrame.position.set(0, 1.16, 0);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.1, 0.1), woodMat);
  doorPanel.position.set(0, 1.05, 0.02);
  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.2, 0.08),
    new THREE.MeshBasicMaterial({ color: '#22c55e' })
  );
  exitSign.position.set(0, 2.48, -0.05);
  const exitRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.62, 16),
    new THREE.MeshBasicMaterial({ color: '#22c55e', side: THREE.DoubleSide })
  );
  exitRing.rotation.x = -Math.PI / 2;
  exitRing.position.set(0, 0.03, -0.58);
  const exitHit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 1.1), hitMat);
  exitHit.position.set(0, 1.2, -0.2);
  exitGroup.add(doorFrame, doorPanel, exitSign, exitRing, exitHit);
  rootGroup.add(exitGroup);
  interactables.push(exitGroup);

  // 4. Venue NPC + Daily Perk Station (North-West / Counter zone)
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

  const counterDesk = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.92, 0.72), woodMat);
  counterDesk.position.set(0, 0.46, -0.15);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 0.8), trimMat);
  counterTop.position.set(0, 0.95, -0.15);
  const perkTerminal = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.36, 0.34),
    new THREE.MeshStandardMaterial({
      color: perkClaimedToday ? '#475569' : '#10b981',
      emissive: perkClaimedToday ? '#0f172a' : '#059669',
      emissiveIntensity: perkClaimedToday ? 0.15 : 0.7,
    })
  );
  perkTerminal.position.set(0.35, 1.17, -0.14);
  const perkRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.64, 16),
    new THREE.MeshBasicMaterial({
      color: perkClaimedToday ? '#64748b' : '#10b981',
      side: THREE.DoubleSide,
    })
  );
  perkRing.rotation.x = -Math.PI / 2;
  perkRing.position.set(0, 0.03, 0.56);
  const perkHit = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.9, 1.6), hitMat);
  perkHit.position.set(0, 0.95, 0);
  perkStation.add(counterDesk, counterTop, perkTerminal, perkRing, perkHit);
  rootGroup.add(perkStation);
  interactables.push(perkStation);
  addBoxCollider(perkX, perkZ - 0.38, 1.95, 1.25);

  // 5. In-Room Property Deed / Upgrade Terminal (South-East wall)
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

  const kioskPed = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 0.65), trimMat);
  kioskPed.position.y = 0.5;
  const crt = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.44, 0.42),
    new THREE.MeshStandardMaterial({ map: textures.crtScreen, roughness: 0.35 })
  );
  crt.position.set(0, 1.22, -0.05);
  const upgBeacon = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.08, 0.08),
    new THREE.MeshBasicMaterial({ color: level >= 3 ? '#10b981' : '#f59e0b' })
  );
  upgBeacon.position.set(0, 1.52, 0.1);
  const upgRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.58, 16),
    new THREE.MeshBasicMaterial({
      color: level >= 3 ? '#10b981' : '#f59e0b',
      side: THREE.DoubleSide,
    })
  );
  upgRing.rotation.x = -Math.PI / 2;
  upgRing.position.set(-0.55, 0.03, 0);
  const upgHit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 1.0), hitMat);
  upgHit.position.y = 0.9;
  upgGroup.add(kioskPed, crt, upgBeacon, upgRing, upgHit);
  rootGroup.add(upgGroup);
  interactables.push(upgGroup);
  addBoxCollider(upgX, upgZ, 0.9, 0.72);

  // 6. Archetype-Specific Custom 3D Props & Furniture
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

  switch (venue.archetype) {
    case 'bodega': {
      // Beverage coolers along back right + snack gondolas on left
      for (const cx of [1.4, 2.8]) {
        addPropBox(cx, 1.1, -hd + 0.55, 1.1, 2.2, 0.72, metalMat);
        addPropBox(cx, 1.15, -hd + 0.92, 0.92, 1.65, 0.06, glassMat, false);
      }
      addPropBox(-hw + 1.05, 0.75, 0.5, 0.7, 1.5, 2.6, accentMat);
      addPropBox(0.95, 0.72, 0.4, 0.65, 1.44, 2.2, woodMat);
      break;
    }
    case 'laundromat': {
      // Row of front-load washers along west wall & dryers along north-east
      for (let i = 0; i < 4; i++) {
        const wz = -1.8 + i * 1.15;
        addPropBox(-hw + 0.6, 0.58, wz, 0.85, 1.12, 0.95, metalMat);
        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26, 0.26, 0.08, 12),
          glassMat
        );
        drum.rotation.z = Math.PI / 2;
        drum.position.set(-hw + 1.04, 0.62, wz);
        rootGroup.add(drum);
      }
      addPropBox(1.5, 0.44, -0.3, 1.35, 0.88, 2.2, woodMat);
      addPropBox(1.5, 1.0, -0.3, 0.35, 0.24, 0.25, accentMat, false);
      break;
    }
    case 'auto_garage': {
      // Hydraulic car lift + raised coupe + red tool chest
      const liftMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.5 });
      addPropBox(1.9, 1.2, -0.8, 0.24, 2.4, 0.24, liftMat);
      addPropBox(3.7, 1.2, -0.8, 0.24, 2.4, 0.24, liftMat);
      addPropBox(2.8, 1.52, -0.8, 1.65, 0.48, 3.1, accentMat, false);
      addPropBox(2.8, 1.92, -0.9, 1.35, 0.42, 1.6, trimMat, false);
      addPropBox(-hw + 0.75, 0.62, 0.8, 0.85, 1.24, 1.45, liftMat);
      for (let t = 0; t < 3; t++) {
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), trimMat);
        tire.position.set(-hw + 0.8, 0.14 + t * 0.23, -1.2);
        rootGroup.add(tire);
      }
      break;
    }
    case 'diner': {
      // Stools along counter + 2 retro booths on west wall
      for (const sx of [perkX - 0.55, perkX + 0.55]) {
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.56, 10), accentMat);
        stool.position.set(sx, 0.28, perkZ + 0.65);
        rootGroup.add(stool);
      }
      for (const bz of [-0.6, 1.4]) {
        addPropBox(-hw + 0.95, 0.42, bz, 1.3, 0.84, 0.85, woodMat);
        addPropBox(-hw + 0.95, 0.46, bz - 0.62, 1.35, 0.92, 0.36, accentMat);
        addPropBox(-hw + 0.95, 0.46, bz + 0.62, 1.35, 0.92, 0.36, accentMat);
      }
      break;
    }
    case 'lounge': {
      // Backlit bottle wall + DJ booth + VIP corner sofa
      addPropBox(2.0, 1.15, -hd + 0.35, 2.4, 2.2, 0.35, trimMat);
      addPropBox(2.0, 1.5, -hd + 0.55, 2.0, 0.12, 0.18, accentMat, false);
      addPropBox(-hw + 0.9, 0.42, 1.2, 1.1, 0.84, 2.4, accentMat);
      addPropBox(-hw + 2.1, 0.3, 1.2, 0.85, 0.6, 1.5, glassMat);
      break;
    }
    case 'records': {
      // Vinyl LP flip bins + vintage stereo speakers + wall covers
      for (const bx of [1.3, 2.6]) {
        addPropBox(bx, 0.52, -0.6, 0.95, 1.04, 1.85, woodMat);
      }
      addPropBox(-hw + 0.65, 0.85, -hd + 0.8, 0.68, 1.7, 0.68, trimMat);
      addPropBox(hw - 0.65, 0.85, -hd + 0.8, 0.68, 1.7, 0.68, trimMat);
      break;
    }
    case 'courier': {
      // Parcel steel shelving + stacked cardboard shipping boxes
      const boxMat = new THREE.MeshStandardMaterial({ color: '#c28d53', roughness: 0.85 });
      addPropBox(-hw + 0.75, 1.05, 0.2, 0.9, 2.1, 3.2, metalMat);
      addPropBox(2.0, 0.45, -1.2, 1.1, 0.9, 1.1, boxMat);
      addPropBox(2.05, 1.22, -1.15, 0.82, 0.65, 0.82, boxMat, false);
      break;
    }
    case 'pharmacy': {
      // Apothecary shelving + glass display
      addPropBox(1.9, 1.1, -hd + 0.45, 2.6, 2.2, 0.55, metalMat);
      addPropBox(-hw + 0.85, 0.9, 0.4, 0.7, 1.8, 2.6, glassMat);
      const crossV = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.85, 0.08),
        new THREE.MeshBasicMaterial({ color: '#10b981' })
      );
      crossV.position.set(2.2, 2.8, -hd + 0.14);
      const crossH = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.24, 0.08),
        new THREE.MeshBasicMaterial({ color: '#10b981' })
      );
      crossH.position.set(2.2, 2.8, -hd + 0.14);
      rootGroup.add(crossV, crossH);
      break;
    }
    case 'bakery': {
      // Pastry display case + baker's oven + table
      addPropBox(1.8, 0.58, -0.4, 1.8, 1.16, 0.85, glassMat);
      addPropBox(2.4, 1.15, -hd + 0.6, 1.6, 2.3, 1.0, trimMat);
      addPropBox(-hw + 1.0, 0.38, 1.1, 1.0, 0.76, 1.0, woodMat);
      break;
    }
    case 'residential': {
      // Living room sofa + coffee table + TV stand + rug
      const rug = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 2.2),
        new THREE.MeshStandardMaterial({ color: venue.accentColor, roughness: 0.9 })
      );
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(1.3, 0.02, -0.2);
      rootGroup.add(rug);
      addPropBox(2.2, 0.4, -0.2, 0.9, 0.8, 2.3, accentMat);
      addPropBox(0.95, 0.26, -0.2, 0.68, 0.52, 1.25, woodMat);
      addPropBox(-hw + 0.65, 0.55, 0.8, 0.6, 1.1, 1.6, trimMat);
      break;
    }
    case 'print_shop': {
      // Heavy offset printing press + paper ream stacks
      addPropBox(1.85, 0.72, -0.8, 1.8, 1.44, 1.4, metalMat);
      const paperMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.75 });
      addPropBox(-hw + 0.85, 0.48, 0.6, 0.95, 0.96, 1.1, paperMat);
      break;
    }
    case 'pawn_clock': {
      // Glass display cases + grandfather clock
      addPropBox(1.6, 0.54, 0.0, 1.85, 1.08, 0.75, glassMat);
      addPropBox(-hw + 0.7, 1.25, -0.8, 0.72, 2.5, 0.55, woodMat);
      const face = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.06, 12),
        new THREE.MeshBasicMaterial({ color: '#fef3c7' })
      );
      face.rotation.z = Math.PI / 2;
      face.position.set(-hw + 1.07, 2.0, -0.8);
      rootGroup.add(face);
      break;
    }
    case 'cinema': {
      // Mini screening rows + red velvet screen wall + popcorn machine
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 1.9),
        new THREE.MeshBasicMaterial({ color: '#e2e8f0' })
      );
      screen.position.set(1.6, 1.8, -hd + 0.14);
      rootGroup.add(screen);
      for (const rz of [-0.4, 0.9]) {
        addPropBox(1.6, 0.42, rz, 2.6, 0.84, 0.65, accentMat);
      }
      addPropBox(-hw + 0.75, 0.78, 0.6, 0.75, 1.56, 0.75, accentMat);
      break;
    }
    case 'union_hall': {
      // Long conference table + podium
      addPropBox(1.6, 0.4, 0.0, 1.45, 0.8, 3.2, woodMat);
      addPropBox(-hw + 0.9, 0.62, 0.8, 0.7, 1.24, 0.7, accentMat);
      break;
    }
    case 'warehouse_office': {
      // Stacked timber shipping crates + filing cabinets
      addPropBox(2.2, 0.58, -1.0, 1.2, 1.16, 1.2, woodMat);
      addPropBox(2.2, 1.58, -1.0, 0.85, 0.85, 0.85, woodMat, false);
      addPropBox(-hw + 0.65, 0.75, 0.7, 0.7, 1.5, 1.6, metalMat);
      break;
    }
    case 'bunker_ops': {
      // Blinking server racks + central ops table
      addPropBox(2.3, 1.15, -hd + 0.65, 0.9, 2.3, 0.85, trimMat);
      addPropBox(3.4, 1.15, -hd + 0.65, 0.9, 2.3, 0.85, trimMat);
      addPropBox(1.6, 0.44, 0.2, 1.5, 0.88, 1.2, metalMat);
      break;
    }
    case 'library': {
      // Double-sided oak bookshelves & reading table
      addPropBox(2.2, 1.15, -1.2, 2.8, 2.3, 0.65, woodMat);
      addPropBox(2.2, 1.15, 0.5, 2.8, 2.3, 0.65, woodMat);
      addPropBox(-hw + 1.05, 0.38, 1.0, 1.15, 0.76, 1.85, woodMat);
      break;
    }
    case 'school': {
      // Green chalkboard on wall + 4 student desks
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 1.4, 0.08),
        new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.75 })
      );
      board.position.set(1.8, 1.7, -hd + 0.14);
      rootGroup.add(board);
      for (const dx of [1.0, 2.8]) {
        for (const dz of [-0.8, 0.9]) {
          addPropBox(dx, 0.38, dz, 0.9, 0.76, 0.65, woodMat);
        }
      }
      break;
    }
    case 'precinct': {
      // Booking desk + barred holding cell on west side + evidence lockers
      addPropBox(-hw + 1.2, 1.25, 0.6, 2.1, 2.5, 2.2, metalMat);
      addPropBox(2.4, 1.1, -hd + 0.6, 2.2, 2.2, 0.7, trimMat);
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.35, 0.08, 6),
        new THREE.MeshBasicMaterial({ color: '#facc15' })
      );
      shield.rotation.x = Math.PI / 2;
      shield.position.set(2.4, 2.7, -hd + 0.14);
      rootGroup.add(shield);
      break;
    }
    case 'fire_hall': {
      // Fire truck front cab inside bay + brass pole + gear lockers
      const fireRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42 });
      addPropBox(2.1, 1.05, -0.4, 2.2, 2.1, 3.6, fireRedMat);
      addPropBox(2.1, 1.55, 0.85, 2.1, 0.85, 0.08, glassMat, false);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, wallH, 10), accentMat);
      pole.position.set(-hw + 1.1, wallH / 2, 0.8);
      rootGroup.add(pole);
      addBoxCollider(-hw + 1.1, 0.8, 0.4, 0.4);
      break;
    }
    case 'hospital': {
      // Recovery beds with monitors + red medical cross
      const sheetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
      for (const bx of [1.4, 3.2]) {
        addPropBox(bx, 0.36, -0.8, 1.05, 0.72, 2.0, sheetMat);
        addPropBox(bx, 0.95, -1.65, 0.45, 0.38, 0.25, glassMat, false);
      }
      const medCrossV = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.9, 0.08),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      medCrossV.position.set(2.2, 2.75, -hd + 0.14);
      const medCrossH = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.26, 0.08),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      medCrossH.position.set(2.2, 2.75, -hd + 0.14);
      rootGroup.add(medCrossV, medCrossH);
      break;
    }
    default:
      break;
  }

  // 7. Lv.2 & Lv.3 Interior Upgrades (potted plants, extra ceiling trim, VIP plaques)
  if (level >= 2) {
    const potMat = new THREE.MeshStandardMaterial({ map: textures.terracottaPot, roughness: 0.8 });
    const leafMat = new THREE.MeshStandardMaterial({ map: textures.leafPixel, roughness: 0.7 });
    for (const px of [-hw + 0.65, hw - 0.65]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 8), potMat);
      pot.position.set(px, 0.21, -hd + 0.55);
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), leafMat);
      bush.position.set(px, 0.64, -hd + 0.55);
      rootGroup.add(pot, bush);
    }
  }
  if (level >= 3) {
    const crownStrip = new THREE.Mesh(
      new THREE.BoxGeometry(rw - 0.3, 0.08, 0.08),
      new THREE.MeshBasicMaterial({ color: venue.accentColor })
    );
    crownStrip.position.set(0, wallH - 0.15, -hd + 0.14);
    rootGroup.add(crownStrip);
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
