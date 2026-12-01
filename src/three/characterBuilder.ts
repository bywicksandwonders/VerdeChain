import * as THREE from 'three';
import { CharacterAppearance } from '../types/game';

export interface CharacterRigHandles {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  headGroup: THREE.Group;
  dispose: () => void;
}

export interface CharacterRigOptions {
  withLocatorRing?: boolean;
  withBackpack?: boolean;
  pantsColor?: string;
  bootColor?: string;
  badgeColor?: string;
}

function darkenHex(hex: string, factor: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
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
  } = options;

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
      roughness: 0.68,
      metalness: 0.06,
      flatShading: false,
    })
  );
  const jacketTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: darkenHex(appearance.outfitColor, 0.7),
      roughness: 0.78,
      flatShading: false,
    })
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pantsColor,
      roughness: 0.82,
      flatShading: false,
    })
  );
  const bootMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: bootColor,
      roughness: 0.52,
      metalness: 0.14,
      flatShading: false,
    })
  );
  const soleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.75,
      flatShading: false,
    })
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.skinTone,
      roughness: 0.6,
      flatShading: false,
    })
  );
  const skinShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: darkenHex(appearance.skinTone, 0.88),
      roughness: 0.65,
      flatShading: false,
    })
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.hairColor,
      roughness: 0.78,
      flatShading: false,
    })
  );
  const hairTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: darkenHex(appearance.hairColor, 0.7),
      roughness: 0.84,
      flatShading: false,
    })
  );
  const packMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.62,
      metalness: 0.12,
      flatShading: false,
    })
  );
  const buckleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.28,
      metalness: 0.85,
    })
  );

  // 1. Articulated Tapered Legs + Sculpted Sneakers (hip pivots at y = 0.56 so foot bottom sits at y = 0)
  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.072, 0.27, 12));
  const kneeGeo = trackGeo(new THREE.SphereGeometry(0.071, 10, 8));
  const calfGeo = trackGeo(new THREE.CylinderGeometry(0.071, 0.056, 0.25, 12));
  const shoeUpperGeo = trackGeo(new THREE.CapsuleGeometry(0.058, 0.09, 6, 10));
  const soleGeo = trackGeo(new THREE.CylinderGeometry(0.064, 0.068, 0.032, 12));

  const buildLegPivot = (sideX: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(sideX, 0.56, 0);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.set(0, -0.13, 0);
    thigh.castShadow = true;

    const knee = new THREE.Mesh(kneeGeo, pantsMat);
    knee.position.set(0, -0.26, 0.005);

    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.position.set(0, -0.385, 0);
    calf.castShadow = true;

    const shoe = new THREE.Mesh(shoeUpperGeo, bootMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.02, 1.08, 0.72);
    shoe.position.set(0, -0.51, 0.032);
    shoe.castShadow = true;

    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.scale.set(1.0, 1.0, 1.62);
    sole.position.set(0, -0.544, 0.032);

    legPivot.add(thigh, knee, calf, shoe, sole);
    return legPivot;
  };

  const leftLeg = buildLegPivot(-0.105);
  const rightLeg = buildLegPivot(0.105);

  // 2. Anatomical Tapered Torso + Pelvis + Collar + Zipper
  const pelvis = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.172, 0.184, 0.14, 14)),
    pantsMat
  );
  pelvis.scale.set(1.08, 1, 0.72);
  pelvis.position.set(0, 0.54, 0);
  pelvis.castShadow = true;

  const torso = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.21, 0.168, 0.48, 16)),
    jacketMat
  );
  torso.scale.set(1.08, 1, 0.70);
  torso.position.set(0, 0.82, 0);
  torso.castShadow = true;

  const chest = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.195, 14, 12)),
    jacketMat
  );
  chest.scale.set(1.12, 0.74, 0.74);
  chest.position.set(0, 0.93, 0.015);
  chest.castShadow = true;

  const waistTrim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.176, 0.18, 0.065, 16)),
    jacketTrimMat
  );
  waistTrim.scale.set(1.09, 1, 0.72);
  waistTrim.position.set(0, 0.59, 0);

  const collar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.105, 0.036, 8, 16)),
    jacketTrimMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.06, -0.005);

  const zipper = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.44, 6)),
    buckleMat
  );
  zipper.position.set(0, 0.82, 0.138);

  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.064, 0.074, 0.12, 12)),
    skinShadeMat
  );
  neck.position.set(0, 1.09, 0);

  // 3. Articulated Sculpted Arms (shoulder pivots at y = 1.01)
  const shoulderGeo = trackGeo(new THREE.SphereGeometry(0.074, 12, 10));
  const upperArmGeo = trackGeo(new THREE.CylinderGeometry(0.064, 0.054, 0.21, 12));
  const elbowGeo = trackGeo(new THREE.SphereGeometry(0.053, 10, 8));
  const forearmGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.042, 0.20, 12));
  const cuffGeo = trackGeo(new THREE.TorusGeometry(0.046, 0.014, 8, 14));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.048, 10, 8));

  const buildArmPivot = (sideX: number): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(sideX, 1.01, 0);

    const shoulder = new THREE.Mesh(shoulderGeo, jacketMat);
    shoulder.castShadow = true;

    const upperArm = new THREE.Mesh(upperArmGeo, jacketMat);
    upperArm.position.set(0, -0.105, 0);
    upperArm.castShadow = true;

    const elbow = new THREE.Mesh(elbowGeo, jacketMat);
    elbow.position.set(0, -0.21, 0);

    const forearm = new THREE.Mesh(forearmGeo, jacketMat);
    forearm.position.set(0, -0.31, 0.01);
    forearm.castShadow = true;

    const cuff = new THREE.Mesh(cuffGeo, jacketTrimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.405, 0.014);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.scale.set(0.84, 1.15, 0.72);
    hand.position.set(0, -0.46, 0.018);

    armPivot.add(shoulder, upperArm, elbow, forearm, cuff, hand);
    return armPivot;
  };

  const leftArm = buildArmPivot(-0.26);
  const rightArm = buildArmPivot(0.26);

  if (withBackpack) {
    const packShape = new THREE.Shape();
    const pw = 0.145;
    const ph = 0.19;
    packShape.moveTo(-pw + 0.04, -ph);
    packShape.lineTo(pw - 0.04, -ph);
    packShape.quadraticCurveTo(pw, -ph, pw, -ph + 0.04);
    packShape.lineTo(pw, ph - 0.06);
    packShape.quadraticCurveTo(pw, ph, pw - 0.06, ph);
    packShape.lineTo(-pw + 0.06, ph);
    packShape.quadraticCurveTo(-pw, ph, -pw, ph - 0.06);
    packShape.lineTo(-pw, -ph + 0.04);
    packShape.quadraticCurveTo(-pw, -ph, -pw + 0.04, -ph);

    const packGeo = trackGeo(
      new THREE.ExtrudeGeometry(packShape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 2,
      })
    );
    packGeo.center();

    const backpack = new THREE.Mesh(packGeo, packMat);
    backpack.position.set(0, 0.83, -0.2);
    backpack.castShadow = true;

    const pocket = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.068, 0.09, 6, 10)),
      jacketTrimMat
    );
    pocket.rotation.z = Math.PI / 2;
    pocket.scale.set(0.95, 1, 0.65);
    pocket.position.set(0, 0.73, -0.27);

    const buckle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.07, 8)),
      buckleMat
    );
    buckle.rotation.z = Math.PI / 2;
    buckle.position.set(0, 0.89, -0.275);
    group.add(backpack, pocket, buckle);
  }

  if (badgeColor) {
    const badge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.036, 0.032, 0.016, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: badgeColor, metalness: 0.85, roughness: 0.25 }))
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.11, 0.93, 0.145);
    group.add(badge);
  }

  // 4. Sculpted Oval GTA San Andreas Head + Facial Anatomy (pivot y = 1.26)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.26, 0);

  const cranium = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.136, 18, 14)),
    skinMat
  );
  cranium.scale.set(0.91, 1.08, 0.98);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.108, 14, 10)),
    skinMat
  );
  jaw.scale.set(0.92, 0.76, 0.94);
  jaw.position.set(0, -0.068, 0.018);
  headGroup.add(jaw);

  // Rounded Ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.036, 10, 8));
  const earL = new THREE.Mesh(earGeo, skinShadeMat);
  earL.scale.set(0.48, 1.0, 0.75);
  earL.position.set(-0.126, -0.005, -0.01);
  const earR = new THREE.Mesh(earGeo, skinShadeMat);
  earR.scale.set(0.48, 1.0, 0.75);
  earR.position.set(0.126, -0.005, -0.01);
  headGroup.add(earL, earR);

  // Sculpted Nose Wedge
  const nose = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.022, 0.056, 8)),
    skinShadeMat
  );
  nose.rotation.x = Math.PI * 0.18;
  nose.position.set(0, -0.018, 0.134);
  headGroup.add(nose);

  // Subtle Mouth / Lips
  const mouthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: darkenHex(appearance.skinTone, 0.54),
      roughness: 0.72,
    })
  );
  const mouth = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.011, 0.056, 4, 8)),
    mouthMat
  );
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.078, 0.118);
  headGroup.add(mouth);

  // Eyes & Brows
  const browMat = trackMat(
    new THREE.MeshStandardMaterial({ color: hairTrimMat.color, roughness: 0.8 })
  );
  if (appearance.eyeStyle === 'cyber') {
    const visor = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.132, 0.132, 0.048, 14, 1, false, -0.68, 1.36)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: '#0ea5e9',
          emissive: '#0284c7',
          emissiveIntensity: 0.85,
          roughness: 0.18,
          metalness: 0.7,
        })
      )
    );
    visor.position.set(0, 0.025, 0.012);
    headGroup.add(visor);
  } else {
    const scleraMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 })
    );
    const pupilMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15 })
    );
    const eyeScaleY =
      appearance.eyeStyle === 'chill' ? 0.65 : appearance.eyeStyle === 'wide' ? 1.15 : 0.9;
    const scleraGeo = trackGeo(new THREE.SphereGeometry(0.022, 10, 8));
    const pupilGeo = trackGeo(new THREE.SphereGeometry(0.012, 8, 8));
    const browGeo = trackGeo(new THREE.CapsuleGeometry(0.008, 0.036, 4, 8));

    for (const side of [-1, 1]) {
      const ex = side * 0.052;
      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      sclera.scale.set(1.15, eyeScaleY, 0.55);
      sclera.position.set(ex, 0.026, 0.116);

      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.scale.set(1, 1, 0.55);
      pupil.position.set(ex, 0.026, 0.123);

      const brow = new THREE.Mesh(browGeo, browMat);
      brow.rotation.z =
        Math.PI / 2 +
        (appearance.eyeStyle === 'focused'
          ? side * 0.18
          : appearance.eyeStyle === 'chill'
          ? -side * 0.06
          : 0);
      brow.position.set(ex, appearance.eyeStyle === 'wide' ? 0.064 : 0.058, 0.118);
      headGroup.add(sclera, pupil, brow);
    }
  }

  // Sculpted Facial Hair
  const beardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: appearance.facialHair === 'stubble' ? darkenHex(appearance.skinTone, 0.72) : appearance.hairColor,
      roughness: 0.85,
      flatShading: false,
    })
  );
  if (appearance.facialHair === 'stubble') {
    const jawStubble = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.111, 14, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48)),
      beardMat
    );
    jawStubble.scale.set(0.94, 0.8, 0.96);
    jawStubble.position.set(0, -0.066, 0.018);
    headGroup.add(jawStubble);
  } else if (appearance.facialHair === 'goatee') {
    const stache = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.01, 0.056, 4, 8)),
      beardMat
    );
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, -0.052, 0.122);
    const chin = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.048, 10, 8)),
      beardMat
    );
    chin.scale.set(0.95, 1.15, 0.72);
    chin.position.set(0, -0.112, 0.102);
    headGroup.add(stache, chin);
  } else if (appearance.facialHair === 'full_beard') {
    const beardBase = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.118, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55)),
      beardMat
    );
    beardBase.scale.set(0.96, 0.92, 0.98);
    beardBase.position.set(0, -0.068, 0.02);
    const stache = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.013, 0.068, 4, 8)),
      beardMat
    );
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, -0.05, 0.124);
    headGroup.add(beardBase, stache);
  }

  // Curved Eyewear / Sunglasses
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
        roughness: 0.24,
      })
    );
    const lensMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: lensColor,
        metalness: 0.45,
        roughness: 0.12,
        transparent: true,
        opacity: appearance.glasses === 'shades' ? 0.94 : 0.76,
      })
    );

    const bridge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.044, 6)),
      frameMat
    );
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.032, 0.136);
    headGroup.add(bridge);

    const templeGeo = trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 6));
    for (const side of [-1, 1]) {
      const temple = new THREE.Mesh(templeGeo, frameMat);
      temple.rotation.x = Math.PI / 2;
      temple.position.set(side * 0.124, 0.03, 0.055);
      headGroup.add(temple);

      if (appearance.glasses === 'round') {
        const rim = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.032, 0.005, 8, 16)),
          frameMat
        );
        rim.position.set(side * 0.054, 0.026, 0.134);
        const lens = new THREE.Mesh(
          trackGeo(new THREE.CircleGeometry(0.03, 14)),
          lensMat
        );
        lens.position.set(side * 0.054, 0.026, 0.133);
        headGroup.add(rim, lens);
      } else {
        const lensGeo = trackGeo(new THREE.SphereGeometry(0.038, 12, 10));
        const lens = new THREE.Mesh(lensGeo, lensMat);
        lens.scale.set(
          appearance.glasses === 'shades' ? 1.18 : 1.06,
          appearance.glasses === 'aviators' ? 0.88 : 0.68,
          0.32
        );
        lens.position.set(side * 0.055, 0.024, 0.132);
        const rim = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.038, 0.005, 6, 16)),
          frameMat
        );
        rim.scale.set(
          appearance.glasses === 'shades' ? 1.18 : 1.06,
          appearance.glasses === 'aviators' ? 0.88 : 0.68,
          0.5
        );
        rim.position.set(side * 0.055, 0.024, 0.132);
        headGroup.add(lens, rim);
      }
    }
  }

  // Sculpted Hair & Headwear (all smooth curved geometry)
  if (appearance.hairOrHat === 'beanie') {
    const cuff = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.128, 0.026, 10, 20)),
      hairTrimMat
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.scale.set(0.96, 1.04, 1.0);
    cuff.position.set(0, 0.088, -0.004);

    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.142, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54)),
      hairMat
    );
    dome.scale.set(0.95, 1.05, 1.02);
    dome.position.set(0, 0.075, -0.004);

    const pom = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.038, 10, 8)),
      hairTrimMat
    );
    pom.position.set(0, 0.228, -0.008);
    headGroup.add(cuff, dome, pom);
  } else if (appearance.hairOrHat === 'cap') {
    const crown = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.146, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      hairMat
    );
    crown.scale.set(0.94, 0.92, 1.02);
    crown.position.set(0, 0.058, -0.004);

    // Curved crescent visor brim
    const visorShape = new THREE.Shape();
    visorShape.absarc(0, 0, 0.142, 0.15, Math.PI - 0.15, false);
    visorShape.absarc(0, 0.055, 0.112, Math.PI - 0.15, 0.15, true);
    const visorGeo = trackGeo(
      new THREE.ExtrudeGeometry(visorShape, {
        depth: 0.014,
        bevelEnabled: true,
        bevelSize: 0.004,
        bevelThickness: 0.004,
        bevelSegments: 2,
      })
    );
    const brim = new THREE.Mesh(visorGeo, hairTrimMat);
    brim.rotation.x = Math.PI / 2 + 0.14;
    brim.position.set(0, 0.084, 0.058);

    const button = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.018, 8, 6)),
      hairTrimMat
    );
    button.position.set(0, 0.194, -0.004);
    headGroup.add(crown, brim, button);
  } else if (appearance.hairOrHat === 'bucket') {
    const crown = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.126, 0.142, 0.105, 18)),
      hairMat
    );
    crown.scale.set(0.96, 1, 1.04);
    crown.position.set(0, 0.132, -0.004);

    const band = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.144, 0.148, 0.024, 18)),
      hairTrimMat
    );
    band.scale.set(0.96, 1, 1.04);
    band.position.set(0, 0.095, -0.004);

    const brim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.146, 0.215, 0.042, 18, 1, true)),
      hairTrimMat
    );
    brim.scale.set(0.96, 1, 1.04);
    brim.position.set(0, 0.072, -0.004);
    headGroup.add(crown, band, brim);
  } else if (appearance.hairOrHat === 'short_hair') {
    const scalp = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      hairMat
    );
    scalp.scale.set(0.95, 1.04, 1.01);
    scalp.position.set(0, 0.045, -0.01);

    const frontQuiff = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.095, 12, 10)),
      hairMat
    );
    frontQuiff.scale.set(1.12, 0.56, 0.78);
    frontQuiff.position.set(0, 0.132, 0.072);

    const backFade = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.134, 0.118, 0.12, 14, 1, false, Math.PI * 0.55, Math.PI * 0.9)),
      hairTrimMat
    );
    backFade.position.set(0, 0.025, -0.016);
    headGroup.add(scalp, frontQuiff, backFade);
  } else if (appearance.hairOrHat === 'afro') {
    const crown = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.205, 18, 14)),
      hairMat
    );
    crown.scale.set(1.04, 0.88, 1.0);
    crown.position.set(0, 0.12, -0.028);
    headGroup.add(crown);
  } else if (appearance.hairOrHat === 'buzz') {
    const buzzCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.139, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      hairTrimMat
    );
    buzzCap.scale.set(0.93, 1.06, 0.99);
    buzzCap.position.set(0, 0.025, -0.005);
    headGroup.add(buzzCap);
  }

  if (withLocatorRing) {
    const locatorRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.36, 0.45, 22)),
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
    pelvis,
    torso,
    chest,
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
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
