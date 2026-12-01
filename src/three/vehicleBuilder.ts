import * as THREE from 'three';

function addWheels(
  car: THREE.Group,
  positions: Array<[number, number, number]>,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  hubMat: THREE.Material,
  radius = 0.27,
  width = 0.19
) {
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 16);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.015, 14);
  const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.03, 10);

  for (const [wx, wy, wz] of positions) {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, wy, wz);
    tire.castShadow = true;

    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, wy, wz);

    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, wy, wz);

    car.add(tire, rim, hub);
  }
}

function createSedanProfileGeo(
  bodyWidth: number,
  style: 'sedan' | 'lowrider' | 'muscle'
): THREE.BufferGeometry {
  // Side profile in X (rear -Z after rotateY(-PI/2), front +Z) and Y (height)
  const s = new THREE.Shape();
  const rearX = -1.68;
  const frontX = 1.68;
  const deckH = style === 'lowrider' ? 0.68 : 0.72;
  const hoodH = style === 'muscle' ? 0.73 : 0.66;
  const roofH = style === 'lowrider' ? 1.18 : 1.24;

  s.moveTo(rearX, 0.24);
  // Rear wheel arch cutout
  s.lineTo(-1.32, 0.24);
  s.absarc(-1.02, 0.24, 0.30, Math.PI, 0, true);
  // Rocker sill
  s.lineTo(0.72, 0.24);
  // Front wheel arch cutout
  s.absarc(1.02, 0.24, 0.30, Math.PI, 0, true);
  // Front bumper lower & grille nose
  s.lineTo(frontX, 0.26);
  s.lineTo(frontX + 0.04, 0.48);
  s.lineTo(frontX - 0.04, hoodH - 0.04);
  // Sloped hood
  s.lineTo(0.68, hoodH + 0.04);
  // Angled windshield
  s.lineTo(0.24, roofH);
  // Roofline
  s.lineTo(-0.68, roofH);
  // Fastback rear window
  s.lineTo(-1.12, deckH + 0.06);
  // Trunk deck
  s.lineTo(rearX + 0.05, deckH);
  s.lineTo(rearX - 0.03, 0.46);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: bodyWidth,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -bodyWidth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildSedanVehicle(
  paintHex: string,
  style: 'sedan' | 'lowrider' | 'muscle' = 'sedan'
): THREE.Group {
  const car = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughness: 0.28,
    metalness: 0.42,
    clearcoat: 0.88,
    clearcoatRoughness: 0.16,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    metalness: 0.85,
    roughness: 0.12,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    metalness: 0.9,
    roughness: 0.2,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.22 });
  const headLightMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 });

  const body = new THREE.Mesh(createSedanProfileGeo(1.48, style), paintMat);
  body.castShadow = true;
  body.receiveShadow = true;
  car.add(body);

  // Dark recessed cabin glass block (windshield + side windows + rear glass)
  const cabinShape = new THREE.Shape();
  const roofH = style === 'lowrider' ? 1.15 : 1.21;
  cabinShape.moveTo(-1.08, 0.74);
  cabinShape.lineTo(-0.65, roofH);
  cabinShape.lineTo(0.22, roofH);
  cabinShape.lineTo(0.64, 0.74);
  cabinShape.closePath();

  const glassGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 1.50,
    bevelEnabled: false,
  });
  glassGeo.translate(0, 0, -0.75);
  glassGeo.rotateY(-Math.PI / 2);
  const cabinGlass = new THREE.Mesh(glassGeo, glassMat);
  car.add(cabinGlass);

  // Chrome bumpers & grille
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.12, 0.14), chromeMat);
  frontBumper.position.set(0, 0.30, 1.72);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.12, 0.14), chromeMat);
  rearBumper.position.set(0, 0.31, -1.72);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.06), darkTrimMat);
  grille.position.set(0, 0.48, 1.70);

  // Side chrome trim strips
  for (const sx of [-0.79, 0.79]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 2.95), chromeMat);
    strip.position.set(sx, 0.50, 0);
    car.add(strip);
  }

  // Headlights & Taillights
  for (const lx of [-0.56, 0.56]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.05), headLightMat);
    hl.position.set(lx, 0.50, 1.71);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.05), tailLightMat);
    tl.position.set(lx, 0.52, -1.71);
    car.add(hl, tl);
  }

  car.add(frontBumper, rearBumper, grille);
  addWheels(
    car,
    [
      [-0.75, 0.26, 1.02],
      [0.75, 0.26, 1.02],
      [-0.75, 0.26, -1.02],
      [0.75, 0.26, -1.02],
    ],
    tireMat,
    rimMat,
    paintMat,
    0.26,
    0.18
  );

  return car;
}

export function buildPoliceCruiser(): THREE.Group {
  const car = new THREE.Group();

  const blackPaint = new THREE.MeshPhysicalMaterial({
    color: '#0f172a',
    roughness: 0.25,
    metalness: 0.45,
    clearcoat: 0.9,
  });
  const whitePaint = new THREE.MeshPhysicalMaterial({
    color: '#f8fafc',
    roughness: 0.26,
    metalness: 0.15,
    clearcoat: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    metalness: 0.82,
    roughness: 0.12,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.2 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#090b0f', roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 });

  // Black base sedan profile
  const body = new THREE.Mesh(createSedanProfileGeo(1.52, 'sedan'), blackPaint);
  body.castShadow = true;
  car.add(body);

  // Iconic LSPD white side doors + roof panel
  const doorWrap = new THREE.Mesh(new THREE.BoxGeometry(1.61, 0.44, 1.25), whitePaint);
  doorWrap.position.set(0, 0.48, -0.14);
  const roofWhite = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.06, 0.94), whitePaint);
  roofWhite.position.set(0, 1.26, -0.22);

  // Cabin glass
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.08, 0.74);
  cabinShape.lineTo(-0.65, 1.21);
  cabinShape.lineTo(0.22, 1.21);
  cabinShape.lineTo(0.64, 0.74);
  cabinShape.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(cabinShape, { depth: 1.54, bevelEnabled: false });
  glassGeo.translate(0, 0, -0.77);
  glassGeo.rotateY(-Math.PI / 2);
  const cabinGlass = new THREE.Mesh(glassGeo, glassMat);

  // Pushbar bullbar + bumpers
  const bullBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.14), chromeMat);
  bullBar.position.set(0, 0.42, 1.76);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.12, 0.14), chromeMat);
  rearBumper.position.set(0, 0.31, -1.72);

  // Red & Blue Lightbar
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.24), chromeMat);
  barBase.position.set(0, 1.30, -0.18);
  const barRed = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.11, 0.20),
    new THREE.MeshBasicMaterial({ color: '#ef4444' })
  );
  barRed.position.set(-0.28, 1.35, -0.18);
  const barBlue = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.11, 0.20),
    new THREE.MeshBasicMaterial({ color: '#3b82f6' })
  );
  barBlue.position.set(0.28, 1.35, -0.18);

  const headLightMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  for (const lx of [-0.56, 0.56]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.05), headLightMat);
    hl.position.set(lx, 0.50, 1.71);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.05), tailLightMat);
    tl.position.set(lx, 0.52, -1.71);
    car.add(hl, tl);
  }

  car.add(doorWrap, roofWhite, cabinGlass, bullBar, rearBumper, barBase, barRed, barBlue);
  addWheels(
    car,
    [
      [-0.76, 0.27, 1.02],
      [0.76, 0.27, 1.02],
      [-0.76, 0.27, -1.02],
      [0.76, 0.27, -1.02],
    ],
    tireMat,
    rimMat,
    blackPaint,
    0.27,
    0.19
  );
  return car;
}

export function buildFireEngine(): THREE.Group {
  const truck = new THREE.Group();

  const redPaint = new THREE.MeshPhysicalMaterial({
    color: '#dc2626',
    roughness: 0.3,
    metalness: 0.25,
    clearcoat: 0.85,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.82, roughness: 0.24 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.82, roughness: 0.12 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });

  // Sculpted cab-over truck profile
  const s = new THREE.Shape();
  s.moveTo(-2.05, 0.32);
  s.lineTo(-1.55, 0.32);
  s.absarc(-1.18, 0.32, 0.34, Math.PI, 0, true);
  s.lineTo(0.84, 0.32);
  s.absarc(1.22, 0.32, 0.34, Math.PI, 0, true);
  s.lineTo(1.98, 0.34);
  s.lineTo(2.04, 1.05);
  s.lineTo(1.78, 1.66);
  s.lineTo(0.58, 1.68);
  s.lineTo(0.55, 1.48);
  s.lineTo(-2.02, 1.48);
  s.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(s, {
    depth: 1.62,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.81);
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.computeVertexNormals();

  const body = new THREE.Mesh(bodyGeo, redPaint);
  body.castShadow = true;

  // Windshield & cab side glass
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.46, 0.14), glassMat);
  windshield.position.set(0, 1.32, 1.88);
  windshield.rotation.x = -0.35;

  // Roll-up chrome equipment compartments & stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 3.85), whiteMat);
  stripe.position.set(0, 0.88, -0.05);
  for (const sz of [-1.25, -0.35, 0.45]) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(1.71, 0.62, 0.68), steelMat);
    bay.position.set(0, 0.94, sz);
    truck.add(bay);
  }

  // Front chrome bumper & grille
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.18, 0.18), steelMat);
  bumper.position.set(0, 0.38, 2.06);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.42, 0.08), steelMat);
  grille.position.set(0, 0.76, 2.04);

  // Roof extending aluminum ladder
  for (const lx of [-0.28, 0.28]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 2.85), steelMat);
    rail.position.set(lx, 1.62, -0.58);
    truck.add(rail);
  }
  for (let rz = -1.8; rz <= 0.65; rz += 0.32) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6), steelMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, 1.62, rz);
    truck.add(rung);
  }

  // Roof beacon bar
  const siren = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.14, 0.22),
    new THREE.MeshBasicMaterial({ color: '#f87171' })
  );
  siren.position.set(0, 1.78, 1.38);

  truck.add(body, windshield, stripe, bumper, grille, siren);
  addWheels(
    truck,
    [
      [-0.84, 0.32, 1.22],
      [0.84, 0.32, 1.22],
      [-0.84, 0.32, -1.18],
      [0.84, 0.32, -1.18],
    ],
    tireMat,
    steelMat,
    redPaint,
    0.32,
    0.22
  );
  return truck;
}

export function buildAmbulance(): THREE.Group {
  const amb = new THREE.Group();

  const whitePaint = new THREE.MeshPhysicalMaterial({
    color: '#f8fafc',
    roughness: 0.28,
    metalness: 0.12,
    clearcoat: 0.85,
  });
  const redMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.82, roughness: 0.12 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.25 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });

  const s = new THREE.Shape();
  s.moveTo(-1.82, 0.28);
  s.lineTo(-1.32, 0.28);
  s.absarc(-0.98, 0.28, 0.32, Math.PI, 0, true);
  s.lineTo(0.76, 0.28);
  s.absarc(1.10, 0.28, 0.32, Math.PI, 0, true);
  s.lineTo(1.78, 0.30);
  s.lineTo(1.82, 0.72);
  s.lineTo(1.22, 0.86);
  s.lineTo(0.86, 1.44);
  s.lineTo(0.45, 1.44);
  s.lineTo(0.45, 1.64);
  s.lineTo(-1.80, 1.64);
  s.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(s, {
    depth: 1.54,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.77);
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.computeVertexNormals();

  const body = new THREE.Mesh(bodyGeo, whitePaint);
  body.castShadow = true;

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.42, 0.12), glassMat);
  windshield.position.set(0, 1.15, 1.05);
  windshield.rotation.x = -0.46;

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.16, 3.4), redMat);
  stripe.position.set(0, 0.76, -0.04);

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.14, 0.14), steelMat);
  bumper.position.set(0, 0.34, 1.84);

  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.12, 0.2),
    new THREE.MeshBasicMaterial({ color: '#ef4444' })
  );
  bar.position.set(0, 1.72, 0.24);

  amb.add(body, windshield, stripe, bumper, bar);
  addWheels(
    amb,
    [
      [-0.78, 0.28, 1.10],
      [0.78, 0.28, 1.10],
      [-0.78, 0.28, -0.98],
      [0.78, 0.28, -0.98],
    ],
    tireMat,
    steelMat,
    whitePaint,
    0.28,
    0.19
  );
  return amb;
}
