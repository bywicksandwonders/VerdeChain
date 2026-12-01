import * as THREE from 'three';

function createSmoothCanvas(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  options?: { clamp?: boolean; dataMap?: boolean }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  draw(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options?.dataMap ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = options?.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = options?.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates smooth tileable multi-octave value noise into an ImageData buffer
 * (no blocky 4x4 pixel grid artifacts).
 */
function paintSmoothNoise(
  ctx: CanvasRenderingContext2D,
  size: number,
  baseR: number,
  baseG: number,
  baseB: number,
  ampR: number,
  ampG: number,
  ampB: number,
  freq: number,
  seed: number
) {
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const hash = (ix: number, iy: number, s: number) => {
    const wx = ((ix % freq) + freq) % freq;
    const wy = ((iy % freq) + freq) % freq;
    const n = Math.sin(wx * 127.1 + wy * 311.7 + s * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };

  const smoothVal = (u: number, v: number, f: number, s: number) => {
    const gx = u * f;
    const gy = v * f;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const h = (ix: number, iy: number) => {
      const wx = ((ix % f) + f) % f;
      const wy = ((iy % f) + f) % f;
      const n = Math.sin(wx * 127.1 + wy * 311.7 + s * 74.7) * 43758.5453;
      return n - Math.floor(n);
    };

    const a = h(x0, y0);
    const b = h(x0 + 1, y0);
    const c = h(x0, y0 + 1);
    const e = h(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + e) * sx * sy;
  };

  void hash;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = smoothVal(u, v, freq, seed);
      const n2 = smoothVal(u, v, freq * 2, seed + 13) * 0.5;
      const n3 = smoothVal(u, v, freq * 4, seed + 31) * 0.25;
      const val = (n1 + n2 + n3) / 1.75 - 0.5;

      const idx = (y * size + x) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.round(baseR + val * ampR)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(baseG + val * ampG)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(baseB + val * ampB)));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Converts a grayscale heightfield canvas into a smooth tangent-space RGB normal map.
 */
function heightToNormalTexture(
  size: number,
  strength: number,
  drawHeight: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  hCtx.imageSmoothingEnabled = true;
  drawHeight(hCtx, size);
  const src = hCtx.getImageData(0, 0, size, size).data;

  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  const out = nCtx.createImageData(size, size);
  const dst = out.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return src[(wy * size + wx) * 4] / 255;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hU = sample(x, y - 1);
      const hD = sample(x, y + 1);
      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      dst[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(out, 0, 0);

  const tex = new THREE.CanvasTexture(nCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export interface PS1TexturePack {
  concreteFloor: THREE.CanvasTexture;
  cinderWall: THREE.CanvasTexture;
  mylarWall: THREE.CanvasTexture;
  terracottaPot: THREE.CanvasTexture;
  soilDry: THREE.CanvasTexture;
  soilWet: THREE.CanvasTexture;
  woodBench: THREE.CanvasTexture;
  leafPixel: THREE.CanvasTexture;
  crtScreen: THREE.CanvasTexture;
  asphaltRoad: THREE.CanvasTexture;
  cleanAsphaltRoad: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  sidewalkTile: THREE.CanvasTexture;
  sidewalkNormal: THREE.CanvasTexture;
  buildingBrick: THREE.CanvasTexture;
  buildingWindowGlow: THREE.CanvasTexture;
  slumBrick: THREE.CanvasTexture;
  slumWindowGlow: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  slumTin: THREE.CanvasTexture;
  tinNormal: THREE.CanvasTexture;
  slumPlywood: THREE.CanvasTexture;
  civicLimestone: THREE.CanvasTexture;
  courtSurface: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  // GTA San Andreas high-detail textures
  stuccoWall: THREE.CanvasTexture;
  roofTile: THREE.CanvasTexture;
  roofNormal: THREE.CanvasTexture;
  palmBark: THREE.CanvasTexture;
  palmBarkNormal: THREE.CanvasTexture;
  palmFrond: THREE.CanvasTexture;
  chainLinkAlpha: THREE.CanvasTexture;
  applyMaxAnisotropy: (anisotropy: number) => void;
  dispose: () => void;
}

export function createPS1TexturePack(): PS1TexturePack {
  // Smooth stained basement/garage concrete slab
  const concreteFloor = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 54, 58, 65, 22, 22, 24, 12, 1.7);

    // Subtle oil & water stains
    const stain = ctx.createRadialGradient(180, 310, 12, 180, 310, 96);
    stain.addColorStop(0, 'rgba(18, 22, 28, 0.42)');
    stain.addColorStop(1, 'rgba(18, 22, 28, 0)');
    ctx.fillStyle = stain;
    ctx.fillRect(70, 200, 220, 220);

    // Expansion seams
    ctx.strokeStyle = 'rgba(20, 24, 30, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s / 2, s);
    ctx.moveTo(0, s / 2);
    ctx.lineTo(s, s / 2);
    ctx.stroke();
  });
  concreteFloor.repeat.set(6, 6);

  // Smooth Cinder Block Interior & Concrete Commercial Wall
  const cinderWall = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 74, 80, 88, 18, 18, 20, 16, 4.2);
    const rows = 8;
    const cols = 4;
    const h = s / rows;
    const w = s / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (w / 2);
      for (let c = -1; c <= cols; c++) {
        const bx = c * w + offset;
        const by = r * h;
        const delta = (((r * 17 + c * 31) % 15) - 7) * 1.4;
        ctx.fillStyle = `rgba(${88 + delta}, ${94 + delta}, ${104 + delta}, 0.55)`;
        ctx.fillRect(bx + 3, by + 3, w - 6, h - 6);
        // Subtle bevel highlight
        ctx.fillStyle = 'rgba(220, 226, 235, 0.12)';
        ctx.fillRect(bx + 4, by + 4, w - 8, 4);
        // Mortar joint
        ctx.fillStyle = 'rgba(30, 35, 42, 0.72)';
        ctx.fillRect(bx, by, w, 3);
        ctx.fillRect(bx, by, 3, h);
      }
    }
  });
  cinderWall.repeat.set(4, 2);

  // Reflective Mylar Foil Sheet
  const mylarWall = createSmoothCanvas(256, (ctx, s) => {
    const base = ctx.createLinearGradient(0, 0, s, s);
    base.addColorStop(0, '#cbd5e1');
    base.addColorStop(0.5, '#94a3b8');
    base.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = -s; i < s * 2; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + s, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + s, 0);
      ctx.lineTo(i, s);
      ctx.stroke();
    }
  });
  mylarWall.repeat.set(5, 2);

  // Smooth Lathe Terracotta Pot
  const terracottaPot = createSmoothCanvas(256, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#7c381c');
    grad.addColorStop(0.14, '#c26541');
    grad.addColorStop(0.55, '#a85130');
    grad.addColorStop(1, '#7d391e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(255, 220, 190, 0.12)';
    ctx.fillRect(0, 26, s, 8);
  });

  // Smooth Organic Soil (Dry & Wet)
  const soilDry = createSmoothCanvas(256, (ctx, s) => {
    paintSmoothNoise(ctx, s, 86, 62, 43, 38, 28, 22, 18, 9.1);
    for (let i = 0; i < 180; i++) {
      const x = (i * 53 + 17) % s;
      const y = (i * 97 + 29) % s;
      const r = 1.5 + (i % 3);
      ctx.fillStyle = i % 5 === 0 ? 'rgba(176, 150, 120, 0.55)' : 'rgba(42, 28, 18, 0.45)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const soilWet = createSmoothCanvas(256, (ctx, s) => {
    paintSmoothNoise(ctx, s, 40, 26, 17, 22, 15, 10, 18, 9.1);
    for (let i = 0; i < 160; i++) {
      const x = (i * 53 + 17) % s;
      const y = (i * 97 + 29) % s;
      const r = 1.5 + (i % 3);
      ctx.fillStyle = i % 6 === 0 ? 'rgba(92, 68, 48, 0.45)' : 'rgba(16, 10, 6, 0.55)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Rich Cedar & Oak Plank Grain
  const woodBench = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 118, 78, 48, 26, 18, 12, 10, 14.3);
    const planks = 8;
    const ph = s / planks;
    for (let p = 0; p < planks; p++) {
      const py = p * ph;
      const g = ctx.createLinearGradient(0, py, 0, py + ph);
      g.addColorStop(0, 'rgba(255, 220, 185, 0.14)');
      g.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
      g.addColorStop(1, 'rgba(35, 18, 8, 0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(0, py, s, ph - 2);
      ctx.fillStyle = '#3b2414';
      ctx.fillRect(0, py + ph - 3, s, 3);
    }
  });

  // Smooth Botanical Leaf Vein Texture
  const leafPixel = createSmoothCanvas(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, '#15803d');
    g.addColorStop(0.5, '#22c55e');
    g.addColorStop(1, '#166534');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.48)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s / 2, s);
    ctx.lineTo(s / 2, 0);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let y = 32; y < s; y += 36) {
      ctx.beginPath();
      ctx.moveTo(s / 2, y);
      ctx.lineTo(s * 0.15, y - 28);
      ctx.moveTo(s / 2, y);
      ctx.lineTo(s * 0.85, y - 28);
      ctx.stroke();
    }
  });

  // Crisp Workstation Terminal Monitor
  const crtScreen = createSmoothCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#09101d';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(12, 12, s - 24, 28);
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(20, 22, 92, 8);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(20, 56, 94, 24);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(132, 56, 96, 24);
    ctx.fillStyle = '#60a5fa';
    for (let y = 98; y < 220; y += 22) {
      ctx.fillRect(20, y, 120 + ((y * 13) % 86), 9);
    }
  });

  // 512px Smooth GTA San Andreas Cracked Asphalt + Tire Tracks + Dusk Sheen
  const asphaltRoad = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 44, 46, 52, 22, 22, 24, 20, 3.1);

    // Subtle worn California tire paths
    const trackL = ctx.createLinearGradient(88, 0, 184, 0);
    trackL.addColorStop(0, 'rgba(14, 16, 20, 0)');
    trackL.addColorStop(0.5, 'rgba(14, 16, 20, 0.34)');
    trackL.addColorStop(1, 'rgba(14, 16, 20, 0)');
    ctx.fillStyle = trackL;
    ctx.fillRect(88, 0, 96, s);

    const trackR = ctx.createLinearGradient(328, 0, 424, 0);
    trackR.addColorStop(0, 'rgba(14, 16, 20, 0)');
    trackR.addColorStop(0.5, 'rgba(14, 16, 20, 0.34)');
    trackR.addColorStop(1, 'rgba(14, 16, 20, 0)');
    ctx.fillStyle = trackR;
    ctx.fillRect(328, 0, 96, s);

    // Weathered tar seams
    ctx.strokeStyle = 'rgba(12, 14, 18, 0.78)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 84);
    ctx.quadraticCurveTo(160, 124, 270, 92);
    ctx.quadraticCurveTo(370, 140, 460, 198);
    ctx.moveTo(310, 248);
    ctx.quadraticCurveTo(334, 345, 354, 430);
    ctx.stroke();

    // Soft dark damp patch
    const p1 = ctx.createRadialGradient(170, 195, 8, 170, 195, 76);
    p1.addColorStop(0, 'rgba(14, 18, 26, 0.56)');
    p1.addColorStop(1, 'rgba(14, 18, 26, 0)');
    ctx.fillStyle = p1;
    ctx.fillRect(80, 105, 180, 180);
  });
  asphaltRoad.repeat.set(14, 14);

  const cleanAsphaltRoad = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 48, 52, 60, 14, 14, 16, 22, 7.4);
    ctx.fillStyle = 'rgba(15, 19, 26, 0.22)';
    ctx.fillRect(102, 0, 68, s);
    ctx.fillRect(342, 0, 68, s);
  });
  cleanAsphaltRoad.repeat.set(14, 14);

  const asphaltNormal = heightToNormalTexture(
    512,
    1.85,
    (ctx, s) => {
      paintSmoothNoise(ctx, s, 128, 128, 128, 36, 36, 36, 24, 3.1);
      ctx.strokeStyle = '#383838';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(22, 84);
      ctx.quadraticCurveTo(160, 124, 270, 92);
      ctx.quadraticCurveTo(370, 140, 460, 198);
      ctx.stroke();
    },
    14,
    14
  );

  const asphaltRoughness = createSmoothCanvas(
    512,
    (ctx, s) => {
      paintSmoothNoise(ctx, s, 218, 218, 218, 34, 34, 34, 16, 5.2);
      const p1 = ctx.createRadialGradient(170, 195, 8, 170, 195, 76);
      p1.addColorStop(0, 'rgba(42, 42, 42, 1)');
      p1.addColorStop(0.65, 'rgba(84, 84, 84, 0.85)');
      p1.addColorStop(1, 'rgba(220, 220, 220, 0)');
      ctx.fillStyle = p1;
      ctx.fillRect(80, 105, 180, 180);
    },
    { dataMap: true }
  );
  asphaltRoughness.repeat.set(14, 14);

  // 512px Warm Sun-Bleached Los Santos Concrete Sidewalk Slabs
  const sidewalkTile = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 126, 122, 118, 20, 18, 16, 14, 6.2);
    const slabs = 2;
    const sw = s / slabs;
    for (let ry = 0; ry < slabs; ry++) {
      for (let rx = 0; rx < slabs; rx++) {
        const sx = rx * sw;
        const sy = ry * sw;
        ctx.strokeStyle = 'rgba(42, 40, 38, 0.65)';
        ctx.lineWidth = 5;
        ctx.strokeRect(sx + 2, sy + 2, sw - 4, sw - 4);
        ctx.strokeStyle = 'rgba(235, 224, 206, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 6, sy + 6, sw - 12, sw - 12);
      }
    }
  });
  sidewalkTile.repeat.set(14, 14);

  const sidewalkNormal = heightToNormalTexture(
    512,
    2.2,
    (ctx, s) => {
      paintSmoothNoise(ctx, s, 148, 148, 148, 18, 18, 18, 14, 6.2);
      ctx.strokeStyle = '#363636';
      ctx.lineWidth = 6;
      ctx.strokeRect(2, 2, s - 4, s - 4);
      ctx.beginPath();
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.stroke();
    },
    14,
    14
  );

  // Clean Renovated GTA SA Brick Masonry (real mortar lines + subtle warmth, NO flat painted stickers; 3D windows built on geometry!)
  const buildingBrick = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 182, 174, 164, 18, 16, 14, 10, 11.4);
    const rows = 16;
    const cols = 8;
    const bh = s / rows;
    const bw = s / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw / 2);
      for (let c = -1; c <= cols; c++) {
        const bx = c * bw + off;
        const by = r * bh;
        const v = (((r * 19 + c * 37) % 24) - 12);
        ctx.fillStyle = `rgb(${194 + v}, ${186 + v}, ${178 + v})`;
        ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
        ctx.fillStyle = 'rgba(255, 248, 238, 0.22)';
        ctx.fillRect(bx + 3, by + 3, bw - 6, 3);
      }
      ctx.fillStyle = 'rgba(132, 126, 120, 0.85)';
      ctx.fillRect(0, r * bh + bh - 3, s, 3);
    }
  });
  buildingBrick.repeat.set(2, 2);

  // Subtle ambient glow map (kept clean so 3D recessed window meshes provide crisp window panes!)
  const buildingWindowGlow = createSmoothCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#080808';
    ctx.fillRect(0, 0, s, s);
  });

  // Weathered Slum Brick (soot staining, cracks, mossy mortar, chipped stucco patches)
  const slumBrick = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 134, 114, 102, 32, 24, 22, 12, 21.8);
    const rows = 16;
    const cols = 8;
    const bh = s / rows;
    const bw = s / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw / 2);
      for (let c = -1; c <= cols; c++) {
        const bx = c * bw + off;
        const by = r * bh;
        const v = (((r * 23 + c * 41) % 30) - 15);
        ctx.fillStyle = `rgba(${146 + v}, ${124 + v}, ${112 + v}, 0.82)`;
        ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      }
      ctx.fillStyle = 'rgba(58, 49, 43, 0.88)';
      ctx.fillRect(0, r * bh + bh - 3, s, 3);
    }
    // Vertical weathering rain streaks
    const grime = ctx.createLinearGradient(0, 0, 0, s);
    grime.addColorStop(0, 'rgba(28, 22, 18, 0.42)');
    grime.addColorStop(0.55, 'rgba(30, 24, 20, 0.06)');
    grime.addColorStop(1, 'rgba(24, 18, 14, 0.52)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, 0, s, s);
  });
  slumBrick.repeat.set(2, 2);

  const slumWindowGlow = createSmoothCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, s, s);
  });

  const brickNormal = heightToNormalTexture(
    512,
    2.4,
    (ctx, s) => {
      paintSmoothNoise(ctx, s, 152, 152, 152, 20, 20, 20, 14, 11.4);
      const rows = 16;
      const cols = 8;
      const bh = s / rows;
      const bw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (bw / 2);
        for (let c = -1; c <= cols; c++) {
          const bx = c * bw + off;
          const by = r * bh;
          ctx.fillStyle = '#c8c8c8';
          ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
        }
        ctx.fillStyle = '#484848';
        ctx.fillRect(0, r * bh + bh - 3, s, 3);
      }
    },
    2,
    2
  );

  // Smooth Corrugated Industrial Metal & Rust Patina
  const slumTin = createSmoothCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#646c78';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 24) {
      const cg = ctx.createLinearGradient(x, 0, x + 24, 0);
      cg.addColorStop(0, '#444b54');
      cg.addColorStop(0.35, '#8c96a4');
      cg.addColorStop(0.7, '#4d545e');
      cg.addColorStop(1, '#32373e');
      ctx.fillStyle = cg;
      ctx.fillRect(x, 0, 24, s);
    }
    // Soft oxidized rust stains
    for (const [rx, ry, rr] of [
      [110, 140, 88],
      [340, 320, 110],
      [220, 42, 68],
    ]) {
      const rg = ctx.createRadialGradient(rx, ry, 6, rx, ry, rr);
      rg.addColorStop(0, 'rgba(138, 62, 22, 0.52)');
      rg.addColorStop(1, 'rgba(138, 62, 22, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rx - rr, ry - rr, rr * 2, rr * 2);
    }
  });
  slumTin.repeat.set(2, 2);

  const tinNormal = heightToNormalTexture(
    512,
    2.9,
    (ctx, s) => {
      for (let x = 0; x < s; x += 24) {
        const cg = ctx.createLinearGradient(x, 0, x + 24, 0);
        cg.addColorStop(0, '#505050');
        cg.addColorStop(0.4, '#e6e6e6');
        cg.addColorStop(0.8, '#555555');
        cg.addColorStop(1, '#2a2a2a');
        ctx.fillStyle = cg;
        ctx.fillRect(x, 0, 24, s);
      }
    },
    2,
    2
  );

  // Smooth Weathered Plywood Boarding
  const slumPlywood = createSmoothCanvas(256, (ctx, s) => {
    paintSmoothNoise(ctx, s, 128, 92, 54, 24, 18, 12, 8, 25.1);
    for (let y = 0; y < s; y += 42) {
      ctx.fillStyle = 'rgba(48, 30, 16, 0.55)';
      ctx.fillRect(0, y, s, 3);
    }
  });

  // Smooth Sunlit Los Santos Civic Limestone
  const civicLimestone = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 228, 222, 212, 14, 14, 14, 10, 31.2);
    for (let y = 0; y < s; y += 64) {
      ctx.fillStyle = 'rgba(148, 142, 134, 0.55)';
      ctx.fillRect(0, y + 61, s, 3);
      ctx.fillStyle = 'rgba(255, 252, 246, 0.32)';
      ctx.fillRect(0, y + 2, s, 3);
    }
    for (let x = 0; x < s; x += 128) {
      ctx.fillStyle = 'rgba(155, 148, 140, 0.42)';
      ctx.fillRect(x, 0, 2, s);
    }
  });
  civicLimestone.repeat.set(2, 2);

  // Smooth Asphalt Basketball Court
  const courtSurface = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 32, 72, 148, 14, 18, 26, 12, 33.9);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 7;
    ctx.strokeRect(20, 20, s - 40, s - 40);
    ctx.strokeRect(s / 2 - 84, 20, 168, 184);
    ctx.beginPath();
    ctx.arc(s / 2, 204, 84, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s / 2, 48, 192, 0.15, Math.PI - 0.15);
    ctx.stroke();
  });

  // Soft Radial Contact Shadow
  const contactShadow = createSmoothCanvas(
    128,
    (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.58)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    },
    { clamp: true }
  );

  // Warm California Sun-Baked Plaster Stucco (Grove Street / East Los Santos look)
  const stuccoWall = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 212, 194, 168, 24, 20, 18, 14, 41.3);
    const bottomWash = ctx.createLinearGradient(0, 0, 0, s);
    bottomWash.addColorStop(0, 'rgba(45, 32, 22, 0.18)');
    bottomWash.addColorStop(0.75, 'rgba(0,0,0,0)');
    bottomWash.addColorStop(1, 'rgba(52, 36, 24, 0.28)');
    ctx.fillStyle = bottomWash;
    ctx.fillRect(0, 0, s, s);
  });
  stuccoWall.repeat.set(2, 2);

  // Spanish Terracotta Barrel Roof Shingles + Normal Map
  const roofTile = createSmoothCanvas(512, (ctx, s) => {
    paintSmoothNoise(ctx, s, 168, 86, 52, 24, 14, 12, 12, 45.7);
    const rows = 8;
    const cols = 12;
    const rh = s / rows;
    const cw = s / cols;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const tg = ctx.createLinearGradient(x, y, x + cw, y);
        tg.addColorStop(0, 'rgba(72, 28, 14, 0.65)');
        tg.addColorStop(0.45, 'rgba(218, 118, 72, 0.45)');
        tg.addColorStop(1, 'rgba(58, 22, 10, 0.72)');
        ctx.fillStyle = tg;
        ctx.fillRect(x, y, cw, rh);
      }
      const rowShadow = ctx.createLinearGradient(0, y, 0, y + rh);
      rowShadow.addColorStop(0, 'rgba(255, 195, 145, 0.16)');
      rowShadow.addColorStop(0.8, 'rgba(0, 0, 0, 0)');
      rowShadow.addColorStop(1, 'rgba(28, 10, 5, 0.68)');
      ctx.fillStyle = rowShadow;
      ctx.fillRect(0, y, s, rh);
    }
  });
  roofTile.repeat.set(3, 2);

  const roofNormal = heightToNormalTexture(
    512,
    2.6,
    (ctx, s) => {
      const rows = 8;
      const cols = 12;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const y = r * rh;
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const tg = ctx.createLinearGradient(x, y, x + cw, y);
          tg.addColorStop(0, '#505050');
          tg.addColorStop(0.5, '#eaeaea');
          tg.addColorStop(1, '#444444');
          ctx.fillStyle = tg;
          ctx.fillRect(x, y, cw, rh);
        }
        ctx.fillStyle = 'rgba(30, 30, 30, 0.55)';
        ctx.fillRect(0, y + rh - 5, s, 5);
      }
    },
    3,
    2
  );

  // California Fan Palm Trunk Bark
  const palmBark = createSmoothCanvas(256, (ctx, s) => {
    paintSmoothNoise(ctx, s, 116, 86, 62, 24, 18, 14, 16, 51.4);
    for (let y = 0; y < s; y += 22) {
      ctx.fillStyle = 'rgba(54, 34, 22, 0.58)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s * 0.5, y + 10);
      ctx.lineTo(s, y);
      ctx.lineTo(s, y + 6);
      ctx.lineTo(s * 0.5, y + 16);
      ctx.lineTo(0, y + 6);
      ctx.closePath();
      ctx.fill();
    }
  });
  palmBark.repeat.set(2, 6);

  const palmBarkNormal = heightToNormalTexture(
    256,
    2.4,
    (ctx, s) => {
      ctx.fillStyle = '#9a9a9a';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 22) {
        ctx.fillStyle = '#3c3c3c';
        ctx.fillRect(0, y, s, 6);
      }
    },
    2,
    6
  );

  // Palm Frond Blade (smooth ribbed frond with natural warm-green highlights)
  const palmFrond = createSmoothCanvas(
    256,
    (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      // Central frond stem
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(s / 2 - 4, 0, 8, s);

      // Serrated radiating palm leaflets
      for (let y = 14; y < s - 10; y += 10) {
        const taper = Math.sin((y / s) * Math.PI);
        const span = 20 + taper * 98;
        const gL = ctx.createLinearGradient(s / 2, y, s / 2 - span, y - 16);
        gL.addColorStop(0, '#365314');
        gL.addColorStop(0.55, '#4d7c0f');
        gL.addColorStop(1, '#65a30d');
        ctx.fillStyle = gL;
        ctx.beginPath();
        ctx.moveTo(s / 2, y);
        ctx.lineTo(s / 2 - span, y - 18);
        ctx.lineTo(s / 2 - span * 0.88, y - 9);
        ctx.lineTo(s / 2, y + 6);
        ctx.closePath();
        ctx.fill();

        const gR = ctx.createLinearGradient(s / 2, y, s / 2 + span, y - 16);
        gR.addColorStop(0, '#365314');
        gR.addColorStop(0.55, '#4d7c0f');
        gR.addColorStop(1, '#65a30d');
        ctx.fillStyle = gR;
        ctx.beginPath();
        ctx.moveTo(s / 2, y);
        ctx.lineTo(s / 2 + span, y - 18);
        ctx.lineTo(s / 2 + span * 0.88, y - 9);
        ctx.lineTo(s / 2, y + 6);
        ctx.closePath();
        ctx.fill();
      }
    },
    { clamp: true }
  );

  // Crisp Diagonal Wire Chain-Link Fence Alpha Map
  const chainLinkAlpha = createSmoothCanvas(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      const step = 24;
      for (let i = -s; i < s * 2; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + s, s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(i + s, 0);
        ctx.lineTo(i, s);
        ctx.stroke();
      }
    },
    { dataMap: true }
  );
  chainLinkAlpha.repeat.set(4, 1);

  const all = [
    concreteFloor,
    cinderWall,
    mylarWall,
    terracottaPot,
    soilDry,
    soilWet,
    woodBench,
    leafPixel,
    crtScreen,
    asphaltRoad,
    cleanAsphaltRoad,
    asphaltNormal,
    asphaltRoughness,
    sidewalkTile,
    sidewalkNormal,
    buildingBrick,
    buildingWindowGlow,
    slumBrick,
    slumWindowGlow,
    brickNormal,
    slumTin,
    tinNormal,
    slumPlywood,
    civicLimestone,
    courtSurface,
    contactShadow,
    stuccoWall,
    roofTile,
    roofNormal,
    palmBark,
    palmBarkNormal,
    palmFrond,
    chainLinkAlpha,
  ];

  return {
    concreteFloor,
    cinderWall,
    mylarWall,
    terracottaPot,
    soilDry,
    soilWet,
    woodBench,
    leafPixel,
    crtScreen,
    asphaltRoad,
    cleanAsphaltRoad,
    asphaltNormal,
    asphaltRoughness,
    sidewalkTile,
    sidewalkNormal,
    buildingBrick,
    buildingWindowGlow,
    slumBrick,
    slumWindowGlow,
    brickNormal,
    slumTin,
    tinNormal,
    slumPlywood,
    civicLimestone,
    courtSurface,
    contactShadow,
    stuccoWall,
    roofTile,
    roofNormal,
    palmBark,
    palmBarkNormal,
    palmFrond,
    chainLinkAlpha,
    applyMaxAnisotropy: (maxAniso: number) => {
      const a = Math.max(1, Math.min(8, maxAniso));
      all.forEach((t) => {
        t.anisotropy = a;
        t.needsUpdate = true;
      });
    },
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
