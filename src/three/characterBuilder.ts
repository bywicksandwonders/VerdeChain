import * as THREE from 'three';
import { AccessoryStyle, CharacterAppearance, WeaponClass } from '../types/game';

export interface CharacterRigHandles {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  headGroup: THREE.Group;
  gunGroup?: THREE.Group;
  dispose: () => void;
}

export interface CharacterRigOptions {
  withLocatorRing?: boolean;
  withBackpack?: boolean;
  accessory?: AccessoryStyle;
  pantsColor?: string;
  bootColor?: string;
  badgeColor?: string;
  weaponColor?: string;
  weaponClass?: WeaponClass;
  isCultHitman?: boolean;
  isArmsDealer?: boolean;
}

function darkenHex(hex: string, factor: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

/**
 * Builds a multi-part 3D firearm oriented in right-hand grip coordinates:
 * - Barrel points along `-Y` (so when rightArm aims at rotation.x = -1.48, barrel points forward `+Z`)
 * - Top sights / scope / rail face `+Z` (points up `+Y` when aiming)
 * - Grip / magazine extend toward `-Z` (points down `-Y` when aiming)
 */
export function buildWeaponMeshGroup(
  weaponClass: WeaponClass,
  weaponColor: string,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const gunGroup = new THREE.Group();

  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.42,
      metalness: 0.72,
    })
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: weaponColor,
      roughness: 0.32,
      metalness: 0.78,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.35,
      metalness: 0.85,
    })
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#78350f',
      roughness: 0.74,
      metalness: 0.08,
    })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ca8a04',
      roughness: 0.35,
      metalness: 0.75,
    })
  );

  // Pistol grip centered near hand origin
  const grip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.038, 0.055, 0.095)),
    frameMat
  );
  grip.position.set(0, 0.005, -0.025);
  grip.rotation.x = 0.18;
  gunGroup.add(grip);

  if (weaponClass === 'pistol') {
    const lowerFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.042, 0.2, 0.036)),
      frameMat
    );
    lowerFrame.position.set(0, -0.07, 0.022);
    const slide = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.044, 0.21, 0.042)),
      accentMat
    );
    slide.position.set(0, -0.075, 0.052);
    const muzzle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.075, 8)),
      steelMat
    );
    muzzle.position.set(0, -0.21, 0.048);
    gunGroup.add(lowerFrame, slide, muzzle);
    return gunGroup;
  }

  if (weaponClass === 'pdw') {
    const receiver = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.052, 0.26, 0.068)),
      accentMat
    );
    receiver.position.set(0, -0.09, 0.048);
    const shroud = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.044, 0.14, 0.05)),
      frameMat
    );
    shroud.position.set(0, -0.27, 0.05);
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.09, 8)),
      steelMat
    );
    barrel.position.set(0, -0.37, 0.05);
    const extMag = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.032, 0.048, 0.145)),
      frameMat
    );
    extMag.position.set(0, -0.14, -0.045);
    extMag.rotation.x = -0.12;
    const foregrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.03, 0.032, 0.075)),
      frameMat
    );
    foregrip.position.set(0, -0.25, -0.012);
    const optic = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.03, 0.06, 0.034)),
      steelMat
    );
    optic.position.set(0, -0.09, 0.095);
    gunGroup.add(receiver, shroud, barrel, extMag, foregrip, optic);
    return gunGroup;
  }

  if (weaponClass === 'shotgun') {
    const stock = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.046, 0.17, 0.075)),
      woodMat
    );
    stock.position.set(0, 0.11, 0.028);
    stock.rotation.x = 0.12;
    const receiver = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.054, 0.22, 0.066)),
      accentMat
    );
    receiver.position.set(0, -0.07, 0.048);
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.42, 8)),
      steelMat
    );
    barrel.position.set(0, -0.38, 0.064);
    const magTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 8)),
      frameMat
    );
    magTube.position.set(0, -0.34, 0.032);
    const pump = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.052, 0.16, 0.056)),
      woodMat
    );
    pump.position.set(0, -0.3, 0.025);
    gunGroup.add(stock, receiver, barrel, magTube, pump);
    return gunGroup;
  }

  if (weaponClass === 'rifle') {
    const stock = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.046, 0.19, 0.078)),
      frameMat
    );
    stock.position.set(0, 0.11, 0.042);
    const receiver = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.054, 0.26, 0.072)),
      accentMat
    );
    receiver.position.set(0, -0.09, 0.05);
    const handguard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.048, 0.22, 0.06)),
      frameMat
    );
    handguard.position.set(0, -0.31, 0.054);
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.24, 8)),
      steelMat
    );
    barrel.position.set(0, -0.5, 0.054);
    const mag = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.034, 0.058, 0.15)),
      steelMat
    );
    mag.position.set(0, -0.16, -0.048);
    mag.rotation.x = -0.18;
    const carryRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.03, 0.18, 0.036)),
      frameMat
    );
    carryRail.position.set(0, -0.09, 0.102);
    gunGroup.add(stock, receiver, handguard, barrel, mag, carryRail);
    return gunGroup;
  }

  if (weaponClass === 'dmr') {
    const stock = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.046, 0.21, 0.082)),
      frameMat
    );
    stock.position.set(0, 0.12, 0.042);
    const receiver = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.054, 0.28, 0.072)),
      accentMat
    );
    receiver.position.set(0, -0.1, 0.05);
    const shroud = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.046, 0.24, 0.056)),
      steelMat
    );
    shroud.position.set(0, -0.34, 0.054);
    const longBarrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.34, 8)),
      frameMat
    );
    longBarrel.position.set(0, -0.58, 0.054);
    const scopeTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 8)),
      frameMat
    );
    scopeTube.position.set(0, -0.12, 0.112);
    const scopeLens = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.045, 8)),
      accentMat
    );
    scopeLens.position.set(0, -0.23, 0.112);
    const mag = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.034, 0.058, 0.11)),
      frameMat
    );
    mag.position.set(0, -0.16, -0.032);
    gunGroup.add(stock, receiver, shroud, longBarrel, scopeTube, scopeLens, mag);
    return gunGroup;
  }

  // 'lmg' — Heavy belt-fed squad automatic machine gun
  const stock = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.054, 0.2, 0.088)),
    frameMat
  );
  stock.position.set(0, 0.12, 0.046);
  const receiver = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.074, 0.3, 0.09)),
    accentMat
  );
  receiver.position.set(0, -0.11, 0.052);
  const shroud = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.064, 0.26, 0.072)),
    steelMat
  );
  shroud.position.set(0, -0.37, 0.056);
  const heavyBarrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 0.32, 8)),
    frameMat
  );
  heavyBarrel.position.set(0, -0.58, 0.058);
  const ammoBox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.11, 0.115)),
    brassMat
  );
  ammoBox.position.set(0.015, -0.17, -0.042);
  const feedCover = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.068, 0.16, 0.03)),
    steelMat
  );
  feedCover.position.set(0, -0.09, 0.108);
  const bipodL = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.13, 6)),
    frameMat
  );
  bipodL.position.set(-0.03, -0.44, -0.01);
  bipodL.rotation.z = 0.22;
  const bipodR = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.13, 6)),
    frameMat
  );
  bipodR.position.set(0.03, -0.44, -0.01);
  bipodR.rotation.z = -0.22;
  gunGroup.add(stock, receiver, shroud, heavyBarrel, ammoBox, feedCover, bipodL, bipodR);
  return gunGroup;
}

export function buildCharacterRig(
  appearance: CharacterAppearance,
  options: CharacterRigOptions = {}
): CharacterRigHandles {
  const {
    withLocatorRing = false,
    withBackpack = true,
    pantsColor = '#1e293b',
    bootColor = '#0f172a',
    badgeColor,
    weaponColor,
    weaponClass = 'pistol',
    isCultHitman = false,
    isArmsDealer = false,
  } = options;
  const activeAccessory: AccessoryStyle =
    options.accessory ?? appearance.accessory ?? (withBackpack ? 'backpack' : 'none');

  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const jacketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.outfitColor,
      roughness: 0.72,
      metalness: 0.05,
      flatShading: true,
    })
  );
  const jacketTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: darkenHex(appearance.outfitColor, 0.72),
      roughness: 0.85,
      flatShading: true,
    })
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pantsColor,
      roughness: 0.88,
      flatShading: true,
    })
  );
  const bootMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: bootColor,
      roughness: 0.6,
      metalness: 0.15,
      flatShading: true,
    })
  );
  const soleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.8,
      flatShading: true,
    })
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.skinTone,
      roughness: 0.68,
      flatShading: true,
    })
  );
  const skinShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: darkenHex(appearance.skinTone, 0.88),
      roughness: 0.72,
      flatShading: true,
    })
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.hairColor,
      roughness: 0.82,
      flatShading: true,
    })
  );
  const hairTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: darkenHex(appearance.hairColor, 0.72),
      roughness: 0.88,
      flatShading: true,
    })
  );
  const packMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.65,
      metalness: 0.15,
      flatShading: true,
    })
  );
  const buckleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.3,
      metalness: 0.85,
    })
  );

  const isFemale = appearance.gender === 'female';
  const armX = isFemale ? 0.255 : 0.285;
  const legX = isFemale ? 0.095 : 0.1;

  // Legs + Sneakers (character faces +Z -> left is +X, right is -X)
  const legGeo = trackGeo(new THREE.BoxGeometry(isFemale ? 0.148 : 0.155, 0.46, isFemale ? 0.168 : 0.175));
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(legX, 0.29, 0);
  leftLeg.castShadow = true;

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(-legX, 0.29, 0);
  rightLeg.castShadow = true;

  const bootGeo = trackGeo(new THREE.BoxGeometry(isFemale ? 0.156 : 0.165, 0.08, 0.23));
  const soleGeo = trackGeo(new THREE.BoxGeometry(isFemale ? 0.16 : 0.17, 0.025, 0.24));
  for (const leg of [leftLeg, rightLeg]) {
    const shoe = new THREE.Mesh(bootGeo, bootMat);
    shoe.position.set(0, -0.23, 0.025);
    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.275, 0.025);
    leg.add(shoe, sole);
  }

  // Torso + Jacket Collar + Zipper Seam + Waist Trim
  const torsoGroup = new THREE.Group();
  if (isFemale) {
    const chestTorso = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.37, 0.30, 0.23)),
      jacketMat
    );
    chestTorso.position.y = 0.91;
    chestTorso.castShadow = true;

    const waistSegment = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.15, 0.205)),
      jacketMat
    );
    waistSegment.position.y = 0.70;
    waistSegment.castShadow = true;

    const hipSegment = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.395, 0.125, 0.245)),
      jacketMat
    );
    hipSegment.position.y = 0.58;
    hipSegment.castShadow = true;
    torsoGroup.add(chestTorso, waistSegment, hipSegment);
  } else {
    const torso = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.43, 0.54, 0.25)),
      jacketMat
    );
    torso.position.y = 0.79;
    torso.castShadow = true;
    torsoGroup.add(torso);
  }

  const waistTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(isFemale ? 0.405 : 0.445, 0.065, isFemale ? 0.255 : 0.265)),
    jacketTrimMat
  );
  waistTrim.position.y = 0.545;

  const collar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(isFemale ? 0.265 : 0.3, 0.088, isFemale ? 0.24 : 0.26)),
    jacketTrimMat
  );
  collar.position.set(0, 1.07, -0.01);

  const zipper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.024, 0.48, 0.02)),
    buckleMat
  );
  zipper.position.set(0, 0.79, isFemale ? 0.118 : 0.128);

  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(isFemale ? 0.056 : 0.065, isFemale ? 0.066 : 0.075, 0.1, 6)),
    skinShadeMat
  );
  neck.position.set(0, 1.09, 0);

  if (isArmsDealer) {
    const vestMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#292524',
        roughness: 0.78,
        metalness: 0.2,
        flatShading: true,
      })
    );
    const pouchMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#b45309',
        roughness: 0.65,
        metalness: 0.35,
      })
    );
    const vestRig = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.455, 0.36, 0.275)),
      vestMat
    );
    vestRig.position.set(0, 0.81, 0);
    group.add(vestRig);
    for (const px of [-0.12, 0.12]) {
      const pouch = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.095, 0.11, 0.045)),
        pouchMat
      );
      pouch.position.set(px, 0.73, 0.145);
      group.add(pouch);
    }
  }

  // Arms + Cuffs + Hands (Left = +X, Right = -X)
  const armW = isFemale ? 0.108 : 0.125;
  const armD = isFemale ? 0.124 : 0.14;
  const armGeo = trackGeo(new THREE.BoxGeometry(armW, 0.41, armD));
  const cuffGeo = trackGeo(new THREE.BoxGeometry(armW + 0.008, 0.05, armD + 0.008));
  const handGeo = trackGeo(new THREE.BoxGeometry(isFemale ? 0.092 : 0.105, 0.09, isFemale ? 0.098 : 0.11));

  const leftArm = new THREE.Mesh(armGeo, jacketMat);
  leftArm.position.set(armX, 0.79, 0);
  leftArm.castShadow = true;
  const leftCuff = new THREE.Mesh(cuffGeo, jacketTrimMat);
  leftCuff.position.set(0, -0.19, 0);
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(0, -0.25, 0.01);
  leftArm.add(leftCuff, leftHand);

  const rightArm = new THREE.Mesh(armGeo, jacketMat);
  rightArm.position.set(-armX, 0.79, 0);
  rightArm.castShadow = true;
  const rightCuff = new THREE.Mesh(cuffGeo, jacketTrimMat);
  rightCuff.position.set(0, -0.19, 0);
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0, -0.25, 0.01);
  rightArm.add(rightCuff, rightHand);

  let gunGroup: THREE.Group | undefined;
  if (weaponColor) {
    gunGroup = buildWeaponMeshGroup(weaponClass, weaponColor, trackGeo, trackMat);
    gunGroup.position.set(0, -0.26, 0.035);
    rightArm.add(gunGroup);
  }

  if (activeAccessory === 'backpack') {
    const backpack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.39, 0.15)),
      packMat
    );
    backpack.position.set(0, 0.8, -0.19);
    backpack.castShadow = true;

    const pocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.05)),
      jacketTrimMat
    );
    pocket.position.set(0, 0.71, -0.27);

    const buckle = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.04, 0.03)),
      buckleMat
    );
    buckle.position.set(0, 0.87, -0.27);
    group.add(backpack, pocket, buckle);
  } else if (activeAccessory === 'satchel') {
    const leatherMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#5c3a21',
        roughness: 0.78,
        flatShading: true,
      })
    );
    const strap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.62, 0.27)),
      leatherMat
    );
    strap.position.set(0.02, 0.77, 0);
    strap.rotation.z = 0.52;
    const bag = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.24, 0.24)),
      leatherMat
    );
    bag.position.set(0.24, 0.56, -0.04);
    bag.castShadow = true;
    const flap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.12, 0.09, 0.25)),
      buckleMat
    );
    flap.position.set(0.245, 0.63, -0.04);
    group.add(strap, bag, flap);
  } else if (activeAccessory === 'coffee') {
    const cupMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65, flatShading: true })
    );
    const sleeveMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.9, flatShading: true })
    );
    const lidMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, flatShading: true })
    );
    const cup = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.042, 0.033, 0.115, 7)),
      cupMat
    );
    cup.position.set(0, -0.29, 0.06);
    const sleeve = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.044, 0.039, 0.048, 7)),
      sleeveMat
    );
    sleeve.position.set(0, -0.295, 0.06);
    const lid = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.046, 0.045, 0.02, 7)),
      lidMat
    );
    lid.position.set(0, -0.228, 0.06);
    rightArm.add(cup, sleeve, lid);
  }

  if (badgeColor) {
    const badge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.075, 0.085, 0.02)),
      trackMat(new THREE.MeshStandardMaterial({ color: badgeColor, metalness: 0.85, roughness: 0.25 }))
    );
    badge.position.set(0.11, 0.91, 0.13);
    group.add(badge);
  }

  // Head + Facial Features Group (pivot at head center y=1.24)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.24, 0);

  // Tapered upper skull prevents boxy head corners from poking through hats, afros, or sculpted hair
  const cranium = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.262, 0.232, 0.264)),
    skinMat
  );
  cranium.position.set(0, -0.024, 0);
  cranium.castShadow = true;

  const upperCranium = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.222, 0.048, 0.224)),
    skinMat
  );
  upperCranium.position.set(0, 0.114, -0.002);
  upperCranium.castShadow = true;
  headGroup.add(cranium, upperCranium);

  // Ears
  const earGeo = trackGeo(new THREE.BoxGeometry(0.038, 0.082, 0.058));
  const earL = new THREE.Mesh(earGeo, skinShadeMat);
  earL.position.set(-0.14, 0, -0.01);
  const earR = new THREE.Mesh(earGeo, skinShadeMat);
  earR.position.set(0.14, 0, -0.01);
  headGroup.add(earL, earR);

  // Nose bridge (protrudes cleanly below glasses bridge)
  const nose = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.042, 0.052, 0.026)),
    skinShadeMat
  );
  nose.position.set(0, -0.022, 0.141);
  headGroup.add(nose);

  // Mouth
  const mouthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isFemale
        ? new THREE.Color(appearance.skinTone).lerp(new THREE.Color('#be4b62'), 0.55)
        : darkenHex(appearance.skinTone, 0.52),
      roughness: isFemale ? 0.52 : 0.8,
    })
  );
  const mouth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(isFemale ? 0.084 : 0.095, isFemale ? 0.024 : 0.02, 0.016)),
    mouthMat
  );
  mouth.position.set(0, -0.082, 0.134);
  headGroup.add(mouth);

  // Eyes & Brows (face points +Z)
  const browMat = trackMat(
    new THREE.MeshStandardMaterial({ color: hairTrimMat.color, roughness: 0.85 })
  );
  if (appearance.eyeStyle === 'cyber') {
    const visor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.226, 0.055, 0.035)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: '#0ea5e9',
          emissive: '#0284c7',
          emissiveIntensity: 0.9,
          roughness: 0.2,
          metalness: 0.7,
        })
      )
    );
    visor.position.set(0, 0.03, 0.137);
    headGroup.add(visor);
  } else {
    const scleraMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
    );
    const pupilMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2 })
    );
    const eyeH =
      appearance.eyeStyle === 'chill' ? 0.028 : appearance.eyeStyle === 'wide' ? 0.048 : 0.038;
    const scleraGeo = trackGeo(new THREE.BoxGeometry(0.056, eyeH, 0.015));
    const pupilGeo = trackGeo(
      new THREE.BoxGeometry(0.028, Math.min(eyeH, 0.034), 0.018)
    );
    const browGeo = trackGeo(new THREE.BoxGeometry(0.064, isFemale ? 0.014 : 0.018, 0.02));
    const lashGeo = isFemale ? trackGeo(new THREE.BoxGeometry(0.022, 0.012, 0.016)) : null;

    for (const side of [-1, 1]) {
      const ex = side * 0.061;
      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      sclera.position.set(ex, 0.03, 0.132);
      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(ex, 0.03, 0.134);
      const brow = new THREE.Mesh(browGeo, browMat);
      brow.position.set(ex, appearance.eyeStyle === 'wide' ? 0.072 : 0.064, 0.135);
      if (appearance.eyeStyle === 'focused') {
        brow.rotation.z = side * 0.16;
      } else if (appearance.eyeStyle === 'chill') {
        brow.rotation.z = -side * 0.06;
      }
      headGroup.add(sclera, pupil, brow);
      if (lashGeo) {
        const lash = new THREE.Mesh(lashGeo, pupilMat);
        lash.position.set(side * 0.091, 0.046, 0.134);
        lash.rotation.z = side * 0.28;
        headGroup.add(lash);
      }
    }
  }

  // Facial Hair
  if (!isFemale && appearance.facialHair !== 'none') {
    const beardMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: appearance.facialHair === 'stubble' ? darkenHex(appearance.skinTone, 0.7) : appearance.hairColor,
        roughness: 0.9,
        flatShading: true,
      })
    );
    if (appearance.facialHair === 'stubble') {
      const jawStubble = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.268, 0.085, 0.252)),
        beardMat
      );
      jawStubble.position.set(0, -0.095, 0.012);
      headGroup.add(jawStubble);
    } else if (appearance.facialHair === 'goatee') {
      const stache = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.11, 0.022, 0.024)),
        beardMat
      );
      stache.position.set(0, -0.056, 0.135);
      const chin = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.105, 0.075, 0.045)),
        beardMat
      );
      chin.position.set(0, -0.11, 0.125);
      headGroup.add(stache, chin);
    } else if (appearance.facialHair === 'full_beard') {
      const beardBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.278, 0.115, 0.26)),
        beardMat
      );
      beardBase.position.set(0, -0.095, 0.016);
      const stache = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 0.028, 0.032)),
        beardMat
      );
      stache.position.set(0, -0.054, 0.137);
      headGroup.add(beardBase, stache);
    }
  }

  // Glasses / Eyewear
  if (appearance.glasses !== 'none') {
    const frameColor =
      appearance.glasses === 'aviators'
        ? '#eab308'
        : appearance.glasses === 'round'
        ? '#cbd5e1'
        : '#0f172a';
    const lensColor =
      appearance.glasses === 'aviators'
        ? '#78350f'
        : appearance.glasses === 'round'
        ? '#38bdf8'
        : '#090d16';

    const frameMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: frameColor,
        metalness: 0.78,
        roughness: 0.28,
      })
    );
    const lensMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: lensColor,
        metalness: 0.35,
        roughness: 0.15,
        transparent: true,
        opacity: appearance.glasses === 'shades' ? 0.92 : 0.72,
      })
    );

    const bridge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.014, 0.018)),
      frameMat
    );
    bridge.position.set(0, 0.036, 0.153);
    headGroup.add(bridge);

    const templeGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.014, 0.175));
    for (const side of [-1, 1]) {
      const temple = new THREE.Mesh(templeGeo, frameMat);
      temple.position.set(side * 0.138, 0.034, 0.064);
      headGroup.add(temple);

      if (appearance.glasses === 'round') {
        const rim = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.042, 0.007, 5, 10)),
          frameMat
        );
        rim.position.set(side * 0.063, 0.03, 0.149);
        const lens = new THREE.Mesh(
          trackGeo(new THREE.CircleGeometry(0.038, 10)),
          lensMat
        );
        lens.position.set(side * 0.063, 0.03, 0.148);
        headGroup.add(rim, lens);
      } else {
        const lensW = appearance.glasses === 'shades' ? 0.088 : 0.078;
        const lensH = appearance.glasses === 'aviators' ? 0.062 : 0.048;
        const frame = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(lensW + 0.016, lensH + 0.014, 0.014)),
          frameMat
        );
        frame.position.set(side * 0.065, 0.028, 0.148);
        const lens = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(lensW, lensH, 0.018)),
          lensMat
        );
        lens.position.set(side * 0.065, 0.028, 0.15);
        headGroup.add(frame, lens);
      }
    }
  }

  // Hair or Headwear (cleanly encompasses tapered upperCranium with temple & nape wraps)
  if (appearance.hairOrHat === 'beanie') {
    const cuff = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.304, 0.068, 0.304)),
      hairTrimMat
    );
    cuff.position.set(0, 0.116, 0);
    const dome = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.284, 0.088, 0.284)),
      hairMat
    );
    dome.position.set(0, 0.184, -0.004);
    const pom = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.082, 0.046, 0.082)),
      hairTrimMat
    );
    pom.position.set(0, 0.238, -0.004);
    const napeTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.268, 0.056, 0.044)),
      hairTrimMat
    );
    napeTrim.position.set(0, 0.056, -0.146);
    headGroup.add(cuff, dome, pom, napeTrim);
  } else if (appearance.hairOrHat === 'cap') {
    const crown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.094, 0.3)),
      hairMat
    );
    crown.position.set(0, 0.138, 0);
    const brim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.274, 0.022, 0.15)),
      hairTrimMat
    );
    brim.position.set(0, 0.098, 0.202);
    const button = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.036, 0.016, 0.036)),
      hairTrimMat
    );
    button.position.set(0, 0.192, 0);
    const backStrap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.268, 0.052, 0.042)),
      hairTrimMat
    );
    backStrap.position.set(0, 0.056, -0.145);
    headGroup.add(crown, brim, button, backStrap);
  } else if (appearance.hairOrHat === 'bucket') {
    const crown = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.204, 0.224, 0.108, 8)),
      hairMat
    );
    crown.rotation.y = Math.PI / 8;
    crown.position.set(0, 0.148, 0);
    const band = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.226, 0.23, 0.026, 8)),
      hairTrimMat
    );
    band.rotation.y = Math.PI / 8;
    band.position.set(0, 0.106, 0);
    const brim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.228, 0.306, 0.032, 8)),
      hairTrimMat
    );
    brim.rotation.y = Math.PI / 8;
    brim.position.set(0, 0.09, 0);
    headGroup.add(crown, band, brim);
  } else if (appearance.hairOrHat === 'short_hair') {
    const top = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.294, 0.074, 0.296)),
      hairMat
    );
    top.position.set(0, 0.136, -0.006);
    const frontWave = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.25, 0.046, 0.082)),
      hairMat
    );
    frontWave.position.set(0, 0.13, 0.11);
    const backHair = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.282, 0.182, 0.048)),
      hairTrimMat
    );
    backHair.position.set(0, 0.044, -0.148);
    const templeGeo = trackGeo(new THREE.BoxGeometry(0.034, 0.096, 0.155));
    for (const side of [-1, 1]) {
      const templeFade = new THREE.Mesh(templeGeo, hairTrimMat);
      templeFade.position.set(side * 0.138, 0.068, -0.036);
      headGroup.add(templeFade);
    }
    headGroup.add(top, frontWave, backHair);
  } else if (appearance.hairOrHat === 'afro') {
    const crown = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.224, 0)),
      hairMat
    );
    crown.scale.set(1.06, 0.86, 1.04);
    crown.position.set(0, 0.172, -0.022);
    const baseCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.176, 0.172, 0.118, 8)),
      hairMat
    );
    baseCore.rotation.y = Math.PI / 8;
    baseCore.position.set(0, 0.11, -0.022);
    const napeWrap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.278, 0.125, 0.048)),
      hairTrimMat
    );
    napeWrap.position.set(0, 0.042, -0.146);
    headGroup.add(crown, baseCore, napeWrap);
  } else if (appearance.hairOrHat === 'buzz') {
    const buzzCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.278, 0.054, 0.28)),
      hairTrimMat
    );
    buzzCap.position.set(0, 0.128, -0.002);
    const crownDeck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.242, 0.024, 0.244)),
      hairMat
    );
    crownDeck.position.set(0, 0.148, -0.002);
    const backFade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.274, 0.135, 0.036)),
      hairTrimMat
    );
    backFade.position.set(0, 0.046, -0.14);
    const sideFadeGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.082, 0.138));
    for (const side of [-1, 1]) {
      const sideFade = new THREE.Mesh(sideFadeGeo, hairTrimMat);
      sideFade.position.set(side * 0.134, 0.066, -0.036);
      headGroup.add(sideFade);
    }
    headGroup.add(buzzCap, crownDeck, backFade);
  } else if (appearance.hairOrHat === 'long_waves') {
    const crown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.304, 0.08, 0.304)),
      hairMat
    );
    crown.position.set(0, 0.136, -0.006);
    const bangsL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.126, 0.046, 0.058)),
      hairMat
    );
    bangsL.position.set(0.068, 0.116, 0.126);
    bangsL.rotation.z = -0.14;
    const bangsR = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.126, 0.046, 0.058)),
      hairMat
    );
    bangsR.position.set(-0.068, 0.116, 0.126);
    bangsR.rotation.z = 0.14;
    const backCascade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.31, 0.42, 0.072)),
      hairTrimMat
    );
    backCascade.position.set(0, -0.075, -0.15);
    const sideTressGeo = trackGeo(new THREE.BoxGeometry(0.056, 0.36, 0.165));
    for (const side of [-1, 1]) {
      const sideTress = new THREE.Mesh(sideTressGeo, hairMat);
      sideTress.position.set(side * 0.15, -0.045, -0.04);
      headGroup.add(sideTress);
    }
    headGroup.add(crown, bangsL, bangsR, backCascade);
  } else if (appearance.hairOrHat === 'ponytail') {
    const crown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.294, 0.072, 0.296)),
      hairMat
    );
    crown.position.set(0, 0.134, -0.006);
    const sweptFront = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.258, 0.038, 0.068)),
      hairMat
    );
    sweptFront.position.set(0, 0.126, 0.118);
    const templeGeo = trackGeo(new THREE.BoxGeometry(0.034, 0.092, 0.15));
    for (const side of [-1, 1]) {
      const temple = new THREE.Mesh(templeGeo, hairTrimMat);
      temple.position.set(side * 0.138, 0.066, -0.034);
      headGroup.add(temple);
    }
    const backWrap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.282, 0.165, 0.046)),
      hairTrimMat
    );
    backWrap.position.set(0, 0.05, -0.148);
    const scrunchy = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.028, 8)),
      jacketMat
    );
    scrunchy.rotation.x = Math.PI / 2;
    scrunchy.position.set(0, 0.088, -0.17);
    const tail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.105, 0.29, 0.09)),
      hairMat
    );
    tail.position.set(0, -0.03, -0.22);
    tail.rotation.x = -0.26;
    const tailTip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.11, 0.068)),
      hairTrimMat
    );
    tailTip.position.set(0, -0.175, -0.256);
    tailTip.rotation.x = -0.22;
    headGroup.add(crown, sweptFront, backWrap, scrunchy, tail, tailTip);
  } else if (appearance.hairOrHat === 'bob_cut') {
    const crown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.304, 0.078, 0.304)),
      hairMat
    );
    crown.position.set(0, 0.134, -0.004);
    const fringe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.262, 0.042, 0.056)),
      hairMat
    );
    fringe.position.set(0, 0.112, 0.126);
    const backBob = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.306, 0.225, 0.062)),
      hairTrimMat
    );
    backBob.position.set(0, 0.022, -0.15);
    const sideBobGeo = trackGeo(new THREE.BoxGeometry(0.054, 0.215, 0.25));
    for (const side of [-1, 1]) {
      const sideBob = new THREE.Mesh(sideBobGeo, hairMat);
      sideBob.position.set(side * 0.15, 0.024, -0.008);
      headGroup.add(sideBob);
    }
    headGroup.add(crown, fringe, backBob);
  } else if (appearance.hairOrHat === 'braided_bun') {
    const crown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.294, 0.072, 0.296)),
      hairMat
    );
    crown.position.set(0, 0.134, -0.006);
    const braidBand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.304, 0.038, 0.065)),
      hairTrimMat
    );
    braidBand.position.set(0, 0.136, 0.062);
    const templeGeo = trackGeo(new THREE.BoxGeometry(0.034, 0.092, 0.15));
    for (const side of [-1, 1]) {
      const temple = new THREE.Mesh(templeGeo, hairTrimMat);
      temple.position.set(side * 0.138, 0.066, -0.034);
      headGroup.add(temple);
    }
    const backCover = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.282, 0.175, 0.046)),
      hairTrimMat
    );
    backCover.position.set(0, 0.046, -0.148);
    const bunBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.078, 0.088, 0.082, 8)),
      hairMat
    );
    bunBase.rotation.x = Math.PI / 2;
    bunBase.position.set(0, 0.105, -0.184);
    const bunCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.056, 0.072, 0.044, 8)),
      hairTrimMat
    );
    bunCap.rotation.x = Math.PI / 2;
    bunCap.position.set(0, 0.105, -0.226);
    headGroup.add(crown, braidBand, backCover, bunBase, bunCap);
  }

  if (isCultHitman) {
    const hoodMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#18181b',
        roughness: 0.88,
        flatShading: true,
      })
    );
    const veilMaskMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#9f1239',
        roughness: 0.72,
        flatShading: true,
      })
    );
    const hoodTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.325, 0.14, 0.325)),
      hoodMat
    );
    hoodTop.position.set(0, 0.12, -0.01);
    const hoodBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.33, 0.28, 0.14)),
      hoodMat
    );
    hoodBack.position.set(0, -0.02, -0.1);
    const mask = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.125, 0.14)),
      veilMaskMat
    );
    mask.position.set(0, -0.07, 0.092);
    headGroup.add(hoodTop, hoodBack, mask);
  }

  if (activeAccessory === 'headphones') {
    const phoneMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.5 })
    );
    const padMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.65 })
    );
    const isWideHair =
      appearance.hairOrHat === 'long_waves' || appearance.hairOrHat === 'bob_cut';
    const isTallCrown =
      appearance.hairOrHat === 'beanie' ||
      appearance.hairOrHat === 'cap' ||
      appearance.hairOrHat === 'afro';
    const isBucket = appearance.hairOrHat === 'bucket';
    const cupX = isBucket ? 0.205 : isWideHair ? 0.194 : 0.168;
    const archY = isTallCrown ? 0.082 : isBucket ? 0.048 : 0.066;
    const cupY = isBucket ? 0.002 : 0.012;
    const archZ = isBucket ? -0.032 : -0.01;

    const arch = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(cupX, 0.015, 5, 14, Math.PI)),
      phoneMat
    );
    arch.position.set(0, archY, archZ);
    if (isBucket) {
      arch.rotation.x = -0.22;
    }
    headGroup.add(arch);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.034, 8)),
        phoneMat
      );
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side * cupX, cupY, archZ);
      const pad = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.02, 8)),
        padMat
      );
      pad.rotation.z = Math.PI / 2;
      pad.position.set(side * (cupX - 0.017), cupY, archZ);
      headGroup.add(cup, pad);
    }
  }

  if (withLocatorRing) {
    const locatorRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.36, 0.45, 18)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: '#34d399',
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthTest: false,
        })
      )
    );
    locatorRing.rotation.x = -Math.PI / 2;
    locatorRing.position.y = 0.04;
    locatorRing.renderOrder = 999;
    group.add(locatorRing);
  }

  group.add(
    leftLeg,
    rightLeg,
    torsoGroup,
    waistTrim,
    collar,
    zipper,
    neck,
    leftArm,
    rightArm,
    headGroup
  );

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    gunGroup,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
