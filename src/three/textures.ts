import * as THREE from 'three';

function createPs2Canvas(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  options?: { smooth?: boolean; clamp?: boolean; dataMap?: boolean }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const smooth = options?.smooth ?? true;
  ctx.imageSmoothingEnabled = smooth;
  draw(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options?.dataMap ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  tex.minFilter = smooth ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
  tex.wrapS = options?.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = options?.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale heightfield canvas into a tangent-space RGB normal map.
 * Essential for crisp PS2/early-PS3 relief lighting under angled GTA dusk sunlight.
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
  chainLinkFence: THREE.CanvasTexture;
  venueWoodFloor: THREE.CanvasTexture;
  venueTileFloor: THREE.CanvasTexture;
  createSignBoardTexture: (
    title: string,
    subtext?: string,
    bgHex?: string,
    fgHex?: string,
    accentHex?: string
  ) => THREE.CanvasTexture;
  applyMaxAnisotropy: (anisotropy: number) => void;
  dispose: () => void;
}

export function createPS1TexturePack(): PS1TexturePack {
  const concreteFloor = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#252b34';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      for (let x = 0; x < s; x += 4) {
        const n = ((x * 19 + y * 37 + ((x ^ y) * 7)) % 23) - 11;
        const v = 39 + n;
        ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 9})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }
    ctx.fillStyle = 'rgba(12, 15, 20, 0.45)';
    ctx.beginPath();
    ctx.arc(92, 150, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#171b22';
    ctx.fillRect(0, 0, s, 4);
    ctx.fillRect(0, 0, 4, s);
    ctx.fillRect(s / 2, 0, 2, s);
    ctx.fillRect(0, s / 2, s, 2);
    ctx.fillStyle = '#363d49';
    ctx.fillRect(4, 4, s - 4, 2);
    ctx.fillRect(4, 4, 2, s - 4);
  });
  concreteFloor.repeat.set(6, 6);

  const cinderWall = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#313742';
    ctx.fillRect(0, 0, s, s);
    const rows = 8;
    const cols = 4;
    const h = s / rows;
    const w = s / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (w / 2);
      for (let c = -1; c <= cols; c++) {
        const bx = c * w + offset;
        const by = r * h;
        const shade = 48 + ((r * 11 + c * 17) % 16);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 9})`;
        ctx.fillRect(bx + 2, by + 2, w - 4, h - 4);
        ctx.fillStyle = `rgb(${shade + 10}, ${shade + 14}, ${shade + 18})`;
        ctx.fillRect(bx + 3, by + 3, w - 6, 3);
        ctx.fillStyle = '#1b1f26';
        ctx.fillRect(bx, by, w, 2);
        ctx.fillRect(bx, by, 2, h);
      }
    }
  });
  cinderWall.repeat.set(4, 2);

  const mylarWall = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      for (let x = 0; x < s; x += 16) {
        const diag = ((x + y) / 16) % 2 === 0;
        ctx.fillStyle = diag ? '#cbd5e1' : '#718096';
        ctx.fillRect(x, y, 16, 16);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(x + 2, y + 2, 5, 5);
        ctx.fillStyle = 'rgba(30,41,59,0.28)';
        ctx.fillRect(x + 11, y + 11, 5, 5);
      }
    }
  });
  mylarWall.repeat.set(5, 2);

  const terracottaPot = createPs2Canvas(128, (ctx, s) => {
    ctx.fillStyle = '#9a4a2b';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? '#853d21' : '#b25937';
      ctx.fillRect(0, y, s, 2);
    }
    ctx.fillStyle = '#6e3018';
    ctx.fillRect(0, 0, s, 10);
    ctx.fillStyle = '#c96f49';
    ctx.fillRect(0, 10, s, 4);
  });

  const soilDry = createPs2Canvas(128, (ctx, s) => {
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 480; i++) {
      const x = (i * 29) % s;
      const y = (i * 47) % s;
      ctx.fillStyle = i % 5 === 0 ? '#8b7355' : i % 3 === 0 ? '#5c4330' : '#322216';
      ctx.fillRect(x, y, 3, 3);
    }
  });

  const soilWet = createPs2Canvas(128, (ctx, s) => {
    ctx.fillStyle = '#22150d';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 480; i++) {
      const x = (i * 29) % s;
      const y = (i * 47) % s;
      ctx.fillStyle = i % 6 === 0 ? '#443222' : i % 3 === 0 ? '#301e13' : '#140c06';
      ctx.fillRect(x, y, 3, 3);
    }
  });

  const woodBench = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#6b472b';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? '#5c3c24' : '#785132';
      ctx.fillRect(0, y, s, 14);
      ctx.fillStyle = '#8b6140';
      ctx.fillRect(0, y + 3, s, 3);
      ctx.fillStyle = '#3b2414';
      ctx.fillRect(0, y + 14, s, 2);
    }
    ctx.fillStyle = '#3b2414';
    ctx.fillRect(48, 24, 12, 6);
    ctx.fillRect(160, 88, 14, 6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(10, 6, 3, 3);
    ctx.fillRect(10, 22, 3, 3);
  });

  const leafPixel = createPs2Canvas(128, (ctx, s) => {
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 360; i++) {
      const x = (i * 19) % s;
      const y = (i * 37) % s;
      ctx.fillStyle = i % 2 === 0 ? '#22c55e' : '#15803d';
      ctx.fillRect(x, y, 4, 4);
    }
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(s / 2 - 2, 0, 4, s);
  });

  const crtScreen = createPs2Canvas(256, (ctx, s) => {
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
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    for (let y = 0; y < s; y += 6) {
      ctx.fillRect(0, y, s, 2);
    }
  });

  // GTA SA Dusk Cracked Asphalt + Damp Tire Tracks & Puddles
  const asphaltRoad = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#181b22';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      for (let x = 0; x < s; x += 4) {
        const n = ((x * 23 + y * 41 + ((x * y) % 19)) % 21) - 10;
        const v = 28 + n;
        ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }
    // Worn tire-track darkening
    ctx.fillStyle = 'rgba(8, 10, 14, 0.35)';
    ctx.fillRect(48, 0, 36, s);
    ctx.fillRect(164, 0, 36, s);

    // Damp evening rain puddles (darker specular patches)
    const p1 = ctx.createRadialGradient(84, 96, 4, 84, 96, 42);
    p1.addColorStop(0, 'rgba(10, 14, 24, 0.72)');
    p1.addColorStop(1, 'rgba(10, 14, 24, 0)');
    ctx.fillStyle = p1;
    ctx.fillRect(36, 48, 96, 96);

    const p2 = ctx.createRadialGradient(184, 194, 4, 184, 194, 34);
    p2.addColorStop(0, 'rgba(12, 16, 26, 0.68)');
    p2.addColorStop(1, 'rgba(12, 16, 26, 0)');
    ctx.fillStyle = p2;
    ctx.fillRect(140, 150, 90, 90);

    // Tar crack seams
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 40);
    ctx.lineTo(85, 62);
    ctx.lineTo(134, 48);
    ctx.lineTo(220, 96);
    ctx.moveTo(160, 120);
    ctx.lineTo(175, 210);
    ctx.stroke();
  });
  asphaltRoad.repeat.set(16, 16);

  const cleanAsphaltRoad = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#1b222e';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      for (let x = 0; x < s; x += 4) {
        const n = ((x * 17 + y * 31) % 10) - 5;
        const v = 30 + n;
        ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }
    ctx.fillStyle = 'rgba(10, 14, 22, 0.25)';
    ctx.fillRect(52, 0, 32, s);
    ctx.fillRect(168, 0, 32, s);
  });
  cleanAsphaltRoad.repeat.set(16, 16);

  const asphaltNormal = heightToNormalTexture(
    256,
    2.2,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 4) {
        for (let x = 0; x < s; x += 4) {
          const n = ((x * 19 + y * 37) % 34) - 17;
          const v = 128 + n;
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 4, 4);
        }
      }
      ctx.strokeStyle = '#303030';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, 40);
      ctx.lineTo(85, 62);
      ctx.lineTo(134, 48);
      ctx.lineTo(220, 96);
      ctx.stroke();
    },
    16,
    16
  );

  // Roughness map: coarse dry asphalt ~232, glossy dusk puddles ~35!
  const asphaltRoughness = createPs2Canvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = 'rgb(230, 230, 230)';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 8) {
        for (let x = 0; x < s; x += 8) {
          const v = 212 + ((x * 7 + y * 13) % 32);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 8, 8);
        }
      }
      const p1 = ctx.createRadialGradient(84, 96, 6, 84, 96, 44);
      p1.addColorStop(0, 'rgba(32, 32, 32, 1)');
      p1.addColorStop(0.65, 'rgba(65, 65, 65, 0.9)');
      p1.addColorStop(1, 'rgba(225, 225, 225, 0)');
      ctx.fillStyle = p1;
      ctx.fillRect(34, 46, 100, 100);

      const p2 = ctx.createRadialGradient(184, 194, 5, 184, 194, 36);
      p2.addColorStop(0, 'rgba(36, 36, 36, 1)');
      p2.addColorStop(0.7, 'rgba(72, 72, 72, 0.85)');
      p2.addColorStop(1, 'rgba(225, 225, 225, 0)');
      ctx.fillStyle = p2;
      ctx.fillRect(140, 150, 90, 90);
    },
    { dataMap: true }
  );
  asphaltRoughness.repeat.set(16, 16);

  const sidewalkTile = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#4a5261';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      for (let x = 0; x < s; x += 4) {
        const n = ((x * 13 + y * 29) % 15) - 7;
        ctx.fillStyle = `rgb(${74 + n}, ${80 + n}, ${92 + n})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }
    ctx.fillStyle = 'rgba(20, 23, 29, 0.52)';
    ctx.fillRect(0, 0, s, 4);
    ctx.fillRect(0, 0, 4, s);
    ctx.fillRect(0, s / 2, s, 3);
    ctx.fillRect(s / 2, 0, 3, s);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.fillRect(4, 4, s / 2 - 4, 2);
  });
  sidewalkTile.repeat.set(14, 14);

  const sidewalkNormal = heightToNormalTexture(
    256,
    2.4,
    (ctx, s) => {
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(0, 0, s, 5);
      ctx.fillRect(0, 0, 5, s);
      ctx.fillRect(0, s / 2, s, 4);
      ctx.fillRect(s / 2, 0, 4, s);
    },
    14,
    14
  );

  const buildingBrick = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#d6dde6';
    ctx.fillRect(0, 0, s, s);
    for (let by = 0; by < s; by += 12) {
      for (let bx = 0; bx < s; bx += 28) {
        const off = ((by / 12) % 2) * 14;
        const v = 202 + ((bx * 3 + by * 7) % 18) - 9;
        ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 9})`;
        ctx.fillRect((bx + off) % s, by, 26, 10);
      }
      ctx.fillStyle = '#a3aebc';
      ctx.fillRect(0, by + 10, s, 2);
    }
    for (let y = 14; y < s; y += 64) {
      for (let x = 14; x < s; x += 64) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x, y, 34, 42);
        const lit = ((x + y) / 64) % 2 === 0;
        ctx.fillStyle = lit ? '#fbbf24' : '#0f172a';
        ctx.fillRect(x + 4, y + 4, 26, 34);
        ctx.fillStyle = '#475569';
        ctx.fillRect(x + 15, y + 4, 3, 34);
        ctx.fillRect(x + 4, y + 19, 26, 3);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x - 2, y + 42, 38, 4);
      }
    }
  });
  buildingBrick.repeat.set(2, 2);

  // Warm dusk emissive glow map matching buildingBrick window layout
  const buildingWindowGlow = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, s, s);
    for (let y = 14; y < s; y += 64) {
      for (let x = 14; x < s; x += 64) {
        const idx = Math.round((x - 14) / 64) + Math.round((y - 14) / 64) * 4;
        if (idx % 3 === 1) continue;
        ctx.fillStyle = idx % 5 === 0 ? '#7dd3fc' : '#f59e0b';
        ctx.fillRect(x + 5, y + 5, 24, 32);
        ctx.fillStyle = '#000000';
        ctx.fillRect(x + 15, y + 4, 3, 34);
        ctx.fillRect(x + 4, y + 19, 26, 3);
      }
    }
  });
  buildingWindowGlow.repeat.set(2, 2);

  // Gritty Slum Brick: soot streaks, cracks, boarded-up windows & graffiti smears
  const slumBrick = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#9e8e82';
    ctx.fillRect(0, 0, s, s);
    for (let by = 0; by < s; by += 12) {
      for (let bx = 0; bx < s; bx += 28) {
        const off = ((by / 12) % 2) * 14;
        const v = 138 + ((bx * 3 + by * 7) % 24) - 12;
        ctx.fillStyle = `rgb(${v}, ${v - 12}, ${v - 20})`;
        ctx.fillRect((bx + off) % s, by, 26, 10);
      }
      ctx.fillStyle = '#574e47';
      ctx.fillRect(0, by + 10, s, 2);
    }
    const grime = ctx.createLinearGradient(0, 0, 0, s);
    grime.addColorStop(0, 'rgba(20, 18, 16, 0.48)');
    grime.addColorStop(0.55, 'rgba(30, 26, 22, 0.1)');
    grime.addColorStop(1, 'rgba(18, 15, 13, 0.58)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, 0, s, s);

    for (let y = 18; y < s; y += 64) {
      for (let x = 18; x < s; x += 64) {
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(x, y, 32, 40);
        if ((x + y) % 128 === 0) {
          ctx.fillStyle = '#785533';
          ctx.fillRect(x + 2, y + 6, 28, 8);
          ctx.fillRect(x + 2, y + 20, 28, 8);
          ctx.fillStyle = '#4a321c';
          ctx.fillRect(x + 2, y + 14, 28, 2);
        } else {
          ctx.fillStyle = (x / 64 + y / 64) % 4 === 0 ? '#92400e' : '#0f172a';
          ctx.fillRect(x + 3, y + 3, 26, 34);
        }
        ctx.fillStyle = '#44403c';
        ctx.fillRect(x - 2, y + 40, 36, 4);
      }
    }
    ctx.fillStyle = 'rgba(234, 88, 12, 0.38)';
    ctx.fillRect(24, 212, 46, 12);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.fillRect(142, 206, 52, 10);
  });
  slumBrick.repeat.set(2, 2);

  // Sparse glowing slum windows at dusk (some boarded, a couple lit amber/TV-blue)
  const slumWindowGlow = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, s, s);
    for (let y = 18; y < s; y += 64) {
      for (let x = 18; x < s; x += 64) {
        if ((x + y) % 128 === 0) continue;
        if ((Math.round(x / 64) + Math.round(y / 64)) % 3 === 0) {
          ctx.fillStyle = '#b45309';
          ctx.fillRect(x + 4, y + 4, 24, 32);
        }
      }
    }
  });
  slumWindowGlow.repeat.set(2, 2);

  const brickNormal = heightToNormalTexture(
    256,
    2.8,
    (ctx, s) => {
      ctx.fillStyle = '#9a9a9a';
      ctx.fillRect(0, 0, s, s);
      for (let by = 0; by < s; by += 12) {
        for (let bx = 0; bx < s; bx += 28) {
          const off = ((by / 12) % 2) * 14;
          const v = 152 + ((bx * 5 + by * 9) % 22);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect((bx + off) % s, by, 26, 10);
        }
        ctx.fillStyle = '#3c3c3c';
        ctx.fillRect(0, by + 10, s, 2);
      }
      for (let y = 14; y < s; y += 64) {
        for (let x = 14; x < s; x += 64) {
          ctx.fillStyle = '#202020';
          ctx.fillRect(x, y, 34, 42);
          ctx.fillStyle = '#d4d4d4';
          ctx.fillRect(x - 2, y + 42, 38, 4);
        }
      }
    },
    2,
    2
  );

  // Rusted corrugated slum tin + normal map
  const slumTin = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#525861';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 12) {
      ctx.fillStyle = '#68707c';
      ctx.fillRect(x, 0, 5, s);
      ctx.fillStyle = '#363b42';
      ctx.fillRect(x + 5, 0, 5, s);
      ctx.fillStyle = '#25292e';
      ctx.fillRect(x + 10, 0, 2, s);
    }
    ctx.fillStyle = 'rgba(146, 64, 14, 0.42)';
    ctx.fillRect(20, 48, 66, 42);
    ctx.fillRect(148, 160, 74, 52);
    ctx.fillRect(88, 12, 44, 28);
  });
  slumTin.repeat.set(2, 2);

  const tinNormal = heightToNormalTexture(
    256,
    3.4,
    (ctx, s) => {
      for (let x = 0; x < s; x += 12) {
        ctx.fillStyle = '#dcdcdc';
        ctx.fillRect(x, 0, 5, s);
        ctx.fillStyle = '#585858';
        ctx.fillRect(x + 5, 0, 5, s);
        ctx.fillStyle = '#222222';
        ctx.fillRect(x + 10, 0, 2, s);
      }
    },
    2,
    2
  );

  const slumPlywood = createPs2Canvas(128, (ctx, s) => {
    ctx.fillStyle = '#7c5832';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 22) {
      ctx.fillStyle = y % 44 === 0 ? '#694927' : '#8a643c';
      ctx.fillRect(0, y, s, 20);
      ctx.fillStyle = '#3d2814';
      ctx.fillRect(0, y + 20, s, 2);
    }
  });

  // Clean modern PS2 Civic Limestone & Curtain Glass
  const civicLimestone = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#f1f5f9' : '#e2e8f0';
      ctx.fillRect(0, y, s, 30);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, y + 30, s, 2);
    }
    for (let y = 16; y < s; y += 64) {
      for (let x = 16; x < s; x += 64) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x, y, 36, 40);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(x + 3, y + 3, 30, 34);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x + 5, y + 5, 10, 30);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x - 2, y + 40, 40, 3);
      }
    }
  });
  civicLimestone.repeat.set(2, 2);

  const courtSurface = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#1e40af';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, s - 20, s - 20);
    ctx.strokeRect(s / 2 - 42, 10, 84, 92);
    ctx.beginPath();
    ctx.arc(s / 2, 102, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s / 2, 24, 96, 0.15, Math.PI - 0.15);
    ctx.stroke();
  });

  const contactShadow = createPs2Canvas(
    64,
    (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.55)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    },
    { smooth: true, clamp: true }
  );

  const chainLinkFence = createPs2Canvas(128, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.78)';
    ctx.lineWidth = 3;
    const step = 16;
    for (let x = -s; x < s * 2; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + s, s);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, s);
      ctx.lineTo(x + s, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1;
    for (let x = -s; x < s * 2; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + 1, 0);
      ctx.lineTo(x + s + 1, s);
      ctx.stroke();
    }
  });
  chainLinkFence.repeat.set(8, 1);

  const venueWoodFloor = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(0, 0, s, s);
    const plankH = 24;
    for (let y = 0; y < s; y += plankH) {
      for (let x = 0; x < s; x += 64) {
        const off = ((y / plankH) % 2) * 32;
        const n = ((x * 7 + y * 13) % 18) - 9;
        ctx.fillStyle = `rgb(${94 + n}, ${61 + Math.floor(n * 0.7)}, ${36 + Math.floor(n * 0.5)})`;
        ctx.fillRect((x + off) % s, y + 1, 62, plankH - 2);
      }
      ctx.fillStyle = '#2d1c10';
      ctx.fillRect(0, y, s, 2);
    }
  });
  venueWoodFloor.repeat.set(4, 4);

  const venueTileFloor = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, s, s);
    const tile = 32;
    for (let y = 0; y < s; y += tile) {
      for (let x = 0; x < s; x += tile) {
        const alt = ((x / tile + y / tile) % 2) === 0;
        ctx.fillStyle = alt ? '#475569' : '#94a3b8';
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      }
    }
  });
  venueTileFloor.repeat.set(4, 4);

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
    chainLinkFence,
    venueWoodFloor,
    venueTileFloor,
  ];

  const signCache = new Map<string, THREE.CanvasTexture>();
  const createSignBoardTexture = (
    title: string,
    subtext = '',
    bgHex = '#0f172a',
    fgHex = '#f8fafc',
    accentHex = '#38bdf8'
  ): THREE.CanvasTexture => {
    const key = `${title}|${subtext}|${bgHex}|${fgHex}|${accentHex}`;
    const cached = signCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 160);

    // Inner metallic border + top accent bar
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = accentHex;
    ctx.fillRect(14, 14, 484, 10);

    // Subtle scanline texture for crisp OG feel
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    for (let y = 26; y < 150; y += 6) {
      ctx.fillRect(12, y, 488, 2);
    }

    ctx.fillStyle = fgHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const cleanTitle = title.toUpperCase();
    const fontSize = cleanTitle.length > 18 ? 34 : cleanTitle.length > 13 ? 40 : 46;
    ctx.font = `900 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(cleanTitle, 256, subtext ? 68 : 84, 464);

    if (subtext) {
      ctx.fillStyle = accentHex;
      ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(subtext.toUpperCase(), 256, 118, 460);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    signCache.set(key, tex);
    return tex;
  };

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
    chainLinkFence,
    venueWoodFloor,
    venueTileFloor,
    createSignBoardTexture,
    applyMaxAnisotropy: (maxAniso: number) => {
      const a = Math.max(1, Math.min(8, maxAniso));
      all.forEach((t) => {
        t.anisotropy = a;
        t.needsUpdate = true;
      });
      signCache.forEach((t) => {
        t.anisotropy = a;
        t.needsUpdate = true;
      });
    },
    dispose: () => {
      all.forEach((t) => t.dispose());
      signCache.forEach((t) => t.dispose());
      signCache.clear();
    },
  };
}
