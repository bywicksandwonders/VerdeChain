import * as THREE from 'three';
import { SignStyle } from '../types/game';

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
  terracottaBrownstone: THREE.CanvasTexture;
  terracottaWindowGlow: THREE.CanvasTexture;
  glazedStorefrontTile: THREE.CanvasTexture;
  storefrontWindowGlow: THREE.CanvasTexture;
  ribbedPrecastConcrete: THREE.CanvasTexture;
  precastWindowGlow: THREE.CanvasTexture;
  cladWarehouseMetal: THREE.CanvasTexture;
  paintedClapboard: THREE.CanvasTexture;
  slumBrick: THREE.CanvasTexture;
  slumWindowGlow: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  slumTin: THREE.CanvasTexture;
  tinNormal: THREE.CanvasTexture;
  slumPlywood: THREE.CanvasTexture;
  slumGraffitiBrick: THREE.CanvasTexture;
  slumGraffitiTin: THREE.CanvasTexture;
  slumGraffitiConcrete: THREE.CanvasTexture;
  slumGraffitiBrickVariants: THREE.CanvasTexture[];
  slumGraffitiTinVariants: THREE.CanvasTexture[];
  slumGraffitiConcreteVariants: THREE.CanvasTexture[];
  windowPaneBroken: THREE.CanvasTexture;
  civicLimestone: THREE.CanvasTexture;
  courtSurface: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  chainLinkFence: THREE.CanvasTexture;
  venueWoodFloor: THREE.CanvasTexture;
  venueTileFloor: THREE.CanvasTexture;
  windowPaneDay: THREE.CanvasTexture;
  windowPaneGlow: THREE.CanvasTexture;
  woodWainscot: THREE.CanvasTexture;
  interiorPlaster: THREE.CanvasTexture;
  terrazzoFloor: THREE.CanvasTexture;
  cofferedCeiling: THREE.CanvasTexture;
  forSaleSign: THREE.CanvasTexture;
  renovatedSign: THREE.CanvasTexture;
  softGlowHalo: THREE.CanvasTexture;
  uvCheckeredAwning: THREE.CanvasTexture;
  uvObsidianPanel: THREE.CanvasTexture;
  uvWindowGlow: THREE.CanvasTexture;
  createSignBoardTexture: (
    title: string,
    subtext?: string,
    bgHex?: string,
    fgHex?: string,
    accentHex?: string,
    style?: SignStyle
  ) => THREE.CanvasTexture;
  applyMaxAnisotropy: (anisotropy: number) => void;
  dispose: () => void;
}

const hash2D = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

export function createPS1TexturePack(): PS1TexturePack {
  const concreteFloor = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#2b323d';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      for (let x = 0; x < s; x += 2) {
        const n = Math.round((hash2D(x >> 1, y >> 1) - 0.5) * 14);
        const wave = Math.round(Math.sin((x / s) * Math.PI * 2) * Math.cos((y / s) * Math.PI * 2) * 3);
        const v = 45 + n + wave;
        ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 9})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Clean expansion slab joints (half & edge)
    ctx.fillStyle = 'rgba(14, 18, 24, 0.55)';
    ctx.fillRect(0, 0, s, 3);
    ctx.fillRect(0, 0, 3, s);
    ctx.fillRect(0, s / 2, s, 2);
    ctx.fillRect(s / 2, 0, 2, s);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.fillRect(3, 3, s - 3, 1);
    ctx.fillRect(3, 3, 1, s - 3);
  });
  concreteFloor.repeat.set(4, 4);

  const cinderWall = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#363d49';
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
        const n = Math.round((hash2D(c + 10, r + 20) - 0.5) * 12);
        const shade = 62 + n;
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 9})`;
        ctx.fillRect(bx + 2, by + 2, w - 4, h - 4);
        ctx.fillStyle = `rgb(${shade + 8}, ${shade + 11}, ${shade + 15})`;
        ctx.fillRect(bx + 2, by + 2, w - 4, 2);
        ctx.fillStyle = '#202630';
        ctx.fillRect(bx, by, w, 2);
        ctx.fillRect(bx, by, 2, h);
      }
    }
  });
  cinderWall.repeat.set(3, 2);

  const mylarWall = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#9aa8ba';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      for (let x = 0; x < s; x += 16) {
        const diag = ((x + y) / 16) % 2 === 0;
        ctx.fillStyle = diag ? '#cbd5e1' : '#808fa3';
        ctx.fillRect(x, y, 16, 16);
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fillRect(x + 2, y + 2, 5, 5);
        ctx.fillStyle = 'rgba(30,41,59,0.18)';
        ctx.fillRect(x + 11, y + 11, 4, 4);
      }
    }
    ctx.fillStyle = 'rgba(71, 85, 105, 0.35)';
    ctx.fillRect(0, 0, s, 2);
    ctx.fillRect(0, s / 2, s, 2);
  });
  mylarWall.repeat.set(4, 2);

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

  // Seamless Isotropic Matte Charcoal Asphalt (ZERO directional stripes, ZERO circular puddles)
  const asphaltRoad = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#20242c';
    ctx.fillRect(0, 0, s, s);
    const cell = 2;
    const grid = s / cell;
    for (let gy = 0; gy < grid; gy++) {
      const wy = (gy / grid) * Math.PI * 2;
      for (let gx = 0; gx < grid; gx++) {
        const wx = (gx / grid) * Math.PI * 2;
        const macro = (Math.sin(wx) * Math.cos(wy) + Math.sin(wx * 2 + 1.1) * Math.sin(wy * 2 + 0.7)) * 2.2;
        const r1 = hash2D(gx, gy);
        const speck = r1 > 0.93 ? 9 : r1 < 0.08 ? -7 : (r1 - 0.5) * 9;
        const v = Math.max(18, Math.min(58, Math.round(33 + macro + speck)));
        ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
      }
    }
  });
  asphaltRoad.repeat.set(20, 20);

  // Freshly Paved Matte Dark Asphalt (after Repaved Roads upgrade)
  const cleanAsphaltRoad = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#181c24';
    ctx.fillRect(0, 0, s, s);
    const cell = 2;
    const grid = s / cell;
    for (let gy = 0; gy < grid; gy++) {
      const wy = (gy / grid) * Math.PI * 2;
      for (let gx = 0; gx < grid; gx++) {
        const wx = (gx / grid) * Math.PI * 2;
        const macro = Math.sin(wx + wy) * 1.4;
        const r1 = hash2D(gx + 512, gy + 512);
        const speck = r1 > 0.94 ? 6 : (r1 - 0.5) * 6;
        const v = Math.max(14, Math.min(44, Math.round(25 + macro + speck)));
        ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 7})`;
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
      }
    }
  });
  cleanAsphaltRoad.repeat.set(20, 20);

  // Subtle fine-grain asphalt normal map (no crack seams, gentle aggregate relief)
  const asphaltNormal = heightToNormalTexture(
    256,
    0.72,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      const cell = 2;
      const grid = s / cell;
      for (let gy = 0; gy < grid; gy++) {
        for (let gx = 0; gx < grid; gx++) {
          const n = Math.round((hash2D(gx + 900, gy + 900) - 0.5) * 38);
          const v = 128 + n;
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(gx * cell, gy * cell, cell, cell);
        }
      }
    },
    20,
    20
  );

  // Uniform matte asphalt roughness map (no glossy specular puddle spots)
  const asphaltRoughness = createPs2Canvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = 'rgb(234, 234, 234)';
      ctx.fillRect(0, 0, s, s);
      const cell = 4;
      const grid = s / cell;
      for (let gy = 0; gy < grid; gy++) {
        for (let gx = 0; gx < grid; gx++) {
          const v = 224 + Math.round(hash2D(gx + 1400, gy + 1400) * 20);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(gx * cell, gy * cell, cell, cell);
        }
      }
    },
    { dataMap: true }
  );
  asphaltRoughness.repeat.set(20, 20);

  const sidewalkTile = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#535c6b';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      for (let x = 0; x < s; x += 4) {
        const n = Math.round((hash2D((x >> 2) + 40, (y >> 2) + 40) - 0.5) * 12);
        ctx.fillStyle = `rgb(${84 + n}, ${91 + n}, ${103 + n})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }
    ctx.fillStyle = 'rgba(20, 23, 29, 0.48)';
    ctx.fillRect(0, 0, s, 4);
    ctx.fillRect(0, 0, 4, s);
    ctx.fillRect(0, s / 2, s, 3);
    ctx.fillRect(s / 2, 0, 3, s);
    ctx.fillStyle = 'rgba(186, 198, 214, 0.2)';
    ctx.fillRect(4, 4, s / 2 - 4, 2);
  });
  sidewalkTile.repeat.set(14, 14);

  const sidewalkNormal = heightToNormalTexture(
    256,
    1.8,
    (ctx, s) => {
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#383838';
      ctx.fillRect(0, 0, s, 4);
      ctx.fillRect(0, 0, 4, s);
      ctx.fillRect(0, s / 2, s, 3);
      ctx.fillRect(s / 2, 0, 3, s);
    },
    14,
    14
  );

  // Material-Only Running-Bond Brick (tintable by wallMat.color; NO baked 2D windows)
  const buildingBrick = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#b9c2ce';
    ctx.fillRect(0, 0, s, s);
    const rowH = 16;
    const colW = 32;
    const rows = s / rowH;
    const cols = s / colW;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (colW / 2);
      for (let c = -1; c <= cols; c++) {
        const bx = c * colW + off;
        const by = r * rowH;
        const n = Math.round((hash2D(((c + cols) % cols) + 10, r + 10) - 0.5) * 26);
        const v = 214 + n;
        ctx.fillStyle = `rgb(${v}, ${v - 2}, ${v - 5})`;
        ctx.fillRect(bx + 1, by + 1, colW - 2, rowH - 3);
        ctx.fillStyle = `rgb(${Math.min(250, v + 8)}, ${Math.min(248, v + 6)}, ${Math.min(245, v + 3)})`;
        ctx.fillRect(bx + 2, by + 2, colW - 4, 2);
      }
      ctx.fillStyle = '#8b95a5';
      ctx.fillRect(0, r * rowH + rowH - 2, s, 2);
    }
  });
  buildingBrick.repeat.set(2, 2);

  // Distant Skyline Emissive Window Map (used solely on outer horizon backdrop towers)
  const buildingWindowGlow = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, s, s);
    for (let y = 14; y < s; y += 32) {
      for (let x = 10; x < s; x += 28) {
        const idx = Math.round(x / 28) + Math.round(y / 32) * 9;
        if (hash2D(idx, 17) < 0.48) continue;
        ctx.fillStyle = idx % 5 === 0 ? '#7dd3fc' : '#f59e0b';
        ctx.fillRect(x, y, 14, 18);
      }
    }
  });
  buildingWindowGlow.repeat.set(2, 3);

  // Carved Brownstone Ashlar Masonry (material-only, no baked windows)
  const terracottaBrownstone = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#9a7a6d';
    ctx.fillRect(0, 0, s, s);
    const rowH = 32;
    const colW = 64;
    for (let r = 0; r < s / rowH; r++) {
      const off = (r % 2) * (colW / 2);
      for (let c = -1; c <= s / colW; c++) {
        const bx = c * colW + off;
        const by = r * rowH;
        const n = Math.round((hash2D(((c + 4) % 4) + 50, r + 50) - 0.5) * 18);
        const v = 210 + n;
        ctx.fillStyle = `rgb(${v}, ${v - 16}, ${v - 24})`;
        ctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);
        ctx.fillStyle = `rgb(${Math.min(255, v + 10)}, ${v - 8}, ${v - 16})`;
        ctx.fillRect(bx + 2, by + 2, colW - 4, 3);
      }
      ctx.fillStyle = '#6e5850';
      ctx.fillRect(0, r * rowH + rowH - 2, s, 2);
    }
  });
  terracottaBrownstone.repeat.set(2, 2);

  const terracottaWindowGlow = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, s, s);
  });

  // Glazed Ceramic Storefront Tile (material-only, no baked windows)
  const glazedStorefrontTile = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, s, s);
    const rowH = 16;
    const colW = 32;
    for (let r = 0; r < s / rowH; r++) {
      const off = (r % 2) * (colW / 2);
      for (let c = -1; c <= s / colW; c++) {
        const bx = c * colW + off;
        const by = r * rowH;
        const n = Math.round((hash2D(((c + 8) % 8) + 80, r + 80) - 0.5) * 14);
        const v = 228 + n;
        ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
        ctx.fillRect(bx + 1, by + 1, colW - 2, rowH - 2);
      }
    }
  });
  glazedStorefrontTile.repeat.set(2, 2);

  const storefrontWindowGlow = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, s, s);
  });

  // Ribbed Precast Architectural Concrete Panels (material-only, no baked windows)
  const ribbedPrecastConcrete = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#aeb9c7';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 32) {
      ctx.fillStyle = '#d4dde8';
      ctx.fillRect(x, 0, 22, s);
      ctx.fillStyle = '#9aa7b8';
      ctx.fillRect(x + 22, 0, 7, s);
      ctx.fillStyle = '#6c798a';
      ctx.fillRect(x + 29, 0, 3, s);
    }
    for (let y = 0; y < s; y += 64) {
      ctx.fillStyle = '#6c798a';
      ctx.fillRect(0, y, s, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, y + 3, s, 2);
    }
  });
  ribbedPrecastConcrete.repeat.set(2, 2);

  const precastWindowGlow = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, s, s);
  });

  // Clean Ribbed Architectural Metal Cladding (material-only, no baked windows)
  const cladWarehouseMetal = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#8b99ab';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) {
      ctx.fillStyle = '#b4c0cf';
      ctx.fillRect(x, 0, 8, s);
      ctx.fillStyle = '#758496';
      ctx.fillRect(x + 8, 0, 6, s);
      ctx.fillStyle = '#4f5d6e';
      ctx.fillRect(x + 14, 0, 2, s);
    }
    ctx.fillStyle = '#536275';
    ctx.fillRect(0, 126, s, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(0, 130, s, 2);
  });
  cladWarehouseMetal.repeat.set(2, 2);

  // Horizontal Beveled Painted Clapboard Siding (material-only, no baked windows)
  const paintedClapboard = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#dce4ed';
    ctx.fillRect(0, 0, s, s);
    const boardH = 16;
    for (let y = 0; y < s; y += boardH) {
      const grad = ctx.createLinearGradient(0, y, 0, y + boardH - 2);
      grad.addColorStop(0, '#eef3f8');
      grad.addColorStop(1, '#cfd9e6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, s, boardH - 2);
      ctx.fillStyle = '#8897aa';
      ctx.fillRect(0, y + boardH - 2, s, 2);
    }
  });
  paintedClapboard.repeat.set(2, 2);

  // Weathered Old City Brick (subtle patina only — NO blocky graffiti smears, NO baked windows)
  const slumBrick = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#8d8078';
    ctx.fillRect(0, 0, s, s);
    const rowH = 16;
    const colW = 32;
    const rows = s / rowH;
    const cols = s / colW;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (colW / 2);
      for (let c = -1; c <= cols; c++) {
        const bx = c * colW + off;
        const by = r * rowH;
        const n = Math.round((hash2D(((c + cols) % cols) + 120, r + 120) - 0.5) * 30);
        const v = 186 + n;
        ctx.fillStyle = `rgb(${v}, ${v - 10}, ${v - 18})`;
        ctx.fillRect(bx + 1, by + 1, colW - 2, rowH - 3);
      }
      ctx.fillStyle = '#5e554e';
      ctx.fillRect(0, r * rowH + rowH - 2, s, 2);
    }
    const grime = ctx.createLinearGradient(0, 0, 0, s);
    grime.addColorStop(0, 'rgba(20, 18, 16, 0.18)');
    grime.addColorStop(0.5, 'rgba(20, 18, 16, 0.03)');
    grime.addColorStop(1, 'rgba(18, 15, 13, 0.22)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, 0, s, s);
  });
  slumBrick.repeat.set(2, 2);

  const slumWindowGlow = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, s, s);
  });

  // Brick normal map matching running-bond masonry courses (no baked windows!)
  const brickNormal = heightToNormalTexture(
    256,
    2.1,
    (ctx, s) => {
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, s, s);
      const rowH = 16;
      const colW = 32;
      const rows = s / rowH;
      const cols = s / colW;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (colW / 2);
        for (let c = -1; c <= cols; c++) {
          const bx = c * colW + off;
          const by = r * rowH;
          const v = 164 + Math.round((hash2D(((c + cols) % cols) + 210, r + 210) - 0.5) * 24);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(bx + 1, by + 1, colW - 2, rowH - 3);
        }
        ctx.fillStyle = '#484848';
        ctx.fillRect(0, r * rowH + rowH - 2, s, 2);
      }
    },
    2,
    2
  );

  // Subtle weathered corrugated sheet metal (no jarring rust blocks)
  const slumTin = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#6c7480';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 12) {
      ctx.fillStyle = '#8b95a3';
      ctx.fillRect(x, 0, 5, s);
      ctx.fillStyle = '#5c6470';
      ctx.fillRect(x + 5, 0, 5, s);
      ctx.fillStyle = '#3e444e';
      ctx.fillRect(x + 10, 0, 2, s);
    }
    for (let y = 0; y < s; y += 64) {
      ctx.fillStyle = 'rgba(120, 74, 42, 0.14)';
      ctx.fillRect(0, y, s, 6);
    }
  });
  slumTin.repeat.set(2, 2);

  const tinNormal = heightToNormalTexture(
    256,
    2.6,
    (ctx, s) => {
      for (let x = 0; x < s; x += 12) {
        ctx.fillStyle = '#d4d4d4';
        ctx.fillRect(x, 0, 5, s);
        ctx.fillStyle = '#686868';
        ctx.fillRect(x + 5, 0, 5, s);
        ctx.fillStyle = '#2c2c2c';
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
    ctx.fillStyle = 'rgba(20, 14, 8, 0.35)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect((i * 23) % s, (i * 19) % s, 4, 4);
    }
  });

  // Helper to paint gritty grime streaks + 6 distinct street-art/graffiti styles onto Lv.0 neglected walls
  const paintDecayAndGraffiti = (
    ctx: CanvasRenderingContext2D,
    s: number,
    variantIdx: number,
    materialSeed: number
  ) => {
    const seed = variantIdx * 17 + materialSeed * 31;
    // Water-damage drips & soot stains
    for (let i = 0; i < 14; i++) {
      const gx = Math.floor(hash2D(i + seed, 41) * s);
      const gw = 4 + Math.floor(hash2D(i + seed, 43) * 14);
      const gh = 26 + Math.floor(hash2D(i + seed, 47) * 92);
      const gGrad = ctx.createLinearGradient(0, 0, 0, gh);
      gGrad.addColorStop(0, 'rgba(12, 12, 14, 0.36)');
      gGrad.addColorStop(1, 'rgba(12, 12, 14, 0)');
      ctx.fillStyle = gGrad;
      ctx.fillRect(gx, 0, gw, gh);
    }
    // Lower damp moss / street splash
    const bottomWash = ctx.createLinearGradient(0, s * 0.62, 0, s);
    bottomWash.addColorStop(0, 'rgba(18, 22, 16, 0)');
    bottomWash.addColorStop(1, 'rgba(18, 20, 16, 0.44)');
    ctx.fillStyle = bottomWash;
    ctx.fillRect(0, s * 0.62, s, s * 0.38);

    // Cracks
    ctx.strokeStyle = 'rgba(15, 15, 18, 0.56)';
    ctx.lineWidth = 2;
    for (let c = 0; c < 4; c++) {
      let cx = 20 + Math.floor(hash2D(c + seed, 83) * (s - 40));
      let cy = 20 + Math.floor(hash2D(c + seed, 89) * (s - 60));
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let seg = 0; seg < 4; seg++) {
        cx += (hash2D(c * 7 + seg, seed) - 0.5) * 28;
        cy += 12 + hash2D(c * 11 + seg, seed) * 16;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    const style = ((variantIdx % 6) + 6) % 6;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (style === 0) {
      // Crimson/pink spray throw-up + stencil crown
      ctx.translate(s * 0.5, s * 0.56);
      ctx.rotate(-0.07);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(-64, 14);
      ctx.bezierCurveTo(-36, -24, -12, 24, 14, -14);
      ctx.bezierCurveTo(32, -28, 44, 18, 66, -6);
      ctx.stroke();
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 6.5;
      ctx.stroke();
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // 3-point crown above tag
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-22, -28);
      ctx.lineTo(-26, -46);
      ctx.lineTo(-8, -36);
      ctx.lineTo(2, -52);
      ctx.lineTo(12, -36);
      ctx.lineTo(28, -46);
      ctx.lineTo(24, -28);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#e11d48';
      for (const d of [-46, -10, 22, 50]) {
        ctx.fillRect(d, 10, 2.5, 14 + (Math.abs(d) % 13));
      }
    } else if (style === 1) {
      // Cyan & cobalt jagged wildstyle lettering + diagonal slash
      ctx.translate(s * 0.48, s * 0.52);
      ctx.rotate(0.06);
      const drawStroke = (color: string, width: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        // Sharp angular 'V C' + arrow
        ctx.moveTo(-62, -22);
        ctx.lineTo(-42, 22);
        ctx.lineTo(-22, -22);
        ctx.moveTo(22, -18);
        ctx.lineTo(-8, -18);
        ctx.lineTo(-10, 18);
        ctx.lineTo(22, 18);
        ctx.moveTo(32, 4);
        ctx.lineTo(68, -16);
        ctx.lineTo(54, -20);
        ctx.moveTo(68, -16);
        ctx.lineTo(60, -2);
        ctx.stroke();
      };
      drawStroke('rgba(0,0,0,0.55)', 10);
      drawStroke('#0284c7', 6);
      drawStroke('#67e8f9', 2);
    } else if (style === 2) {
      // Lime & acid-yellow bubble throw-up shapes + paint splatters
      ctx.translate(s * 0.52, s * 0.58);
      for (const [bx, by, rx, ry, rot] of [
        [-40, 0, 22, 28, -0.1],
        [-2, -4, 24, 30, 0.05],
        [38, 2, 22, 26, 0.12],
      ]) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(rot);
        ctx.fillStyle = '#65a30d';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#bef264';
        ctx.beginPath();
        ctx.ellipse(-5, -8, rx * 0.35, ry * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#facc15';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(-60 + i * 17, 26 + ((i * 7) % 14), 3, 8 + (i % 9));
      }
    } else if (style === 3) {
      // Wheatpaste tattered poster + crossed-out purple tag + buff-paint roller patch
      ctx.fillStyle = 'rgba(100, 92, 82, 0.55)';
      ctx.fillRect(26, 48, 92, 68);
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(142, 92, 54, 72);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(148, 102, 42, 22);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(148, 130, 32, 10);
      ctx.fillRect(148, 146, 38, 6);
      // Purple scrawl over buff patch
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(32, 104);
      ctx.lineTo(54, 62);
      ctx.lineTo(74, 100);
      ctx.lineTo(96, 60);
      ctx.lineTo(118, 96);
      ctx.stroke();
    } else if (style === 4) {
      // Gritty amber stencil emblem + minimal drip tag (clean contrast on brick/tin)
      ctx.translate(s * 0.38, s * 0.46);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.78)';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-16, -6, 32, 12);
      ctx.fillRect(-6, -16, 12, 32);
      // Quick black marker scribble corner
      ctx.strokeStyle = 'rgba(24, 24, 27, 0.78)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(42, 32);
      ctx.quadraticCurveTo(68, 8, 94, 34);
      ctx.quadraticCurveTo(106, 44, 120, 22);
      ctx.stroke();
    } else {
      // Teal & magenta double-strike underline tag in lower third
      ctx.translate(s * 0.5, s * 0.68);
      ctx.rotate(0.05);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-70, 0);
      ctx.lineTo(-44, -24);
      ctx.lineTo(-22, 6);
      ctx.lineTo(4, -26);
      ctx.lineTo(28, 4);
      ctx.lineTo(58, -18);
      ctx.stroke();
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-74, 14);
      ctx.quadraticCurveTo(0, 4, 68, 16);
      ctx.stroke();
    }
    ctx.restore();
  };

  const GRAFFITI_VARIANTS = 6;
  const slumGraffitiBrickVariants: THREE.CanvasTexture[] = [];
  const slumGraffitiTinVariants: THREE.CanvasTexture[] = [];
  const slumGraffitiConcreteVariants: THREE.CanvasTexture[] = [];

  for (let v = 0; v < GRAFFITI_VARIANTS; v++) {
    const brickTex = createPs2Canvas(256, (ctx, s) => {
      ctx.fillStyle = '#73655d';
      ctx.fillRect(0, 0, s, s);
      const rowH = 16;
      const colW = 32;
      const rows = s / rowH;
      const cols = s / colW;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (colW / 2);
        for (let c = -1; c <= cols; c++) {
          const bx = c * colW + off;
          const by = r * rowH;
          const n = Math.round((hash2D(((c + cols) % cols) + 140 + v * 7, r + 140) - 0.5) * 42);
          const tone = 166 + n;
          ctx.fillStyle = `rgb(${tone}, ${tone - 14}, ${tone - 22})`;
          ctx.fillRect(bx + 1, by + 1, colW - 2, rowH - 3);
        }
        ctx.fillStyle = '#473e38';
        ctx.fillRect(0, r * rowH + rowH - 2, s, 2);
      }
      paintDecayAndGraffiti(ctx, s, v, 1);
    });
    brickTex.repeat.set(2, 2);
    slumGraffitiBrickVariants.push(brickTex);

    const tinTex = createPs2Canvas(256, (ctx, s) => {
      ctx.fillStyle = '#5c626c';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 12) {
        ctx.fillStyle = '#7b838f';
        ctx.fillRect(x, 0, 5, s);
        ctx.fillStyle = '#4f5661';
        ctx.fillRect(x + 5, 0, 5, s);
        ctx.fillStyle = '#333840';
        ctx.fillRect(x + 10, 0, 2, s);
      }
      for (let i = 0; i < 9; i++) {
        const rx = hash2D(i + v * 5, 501) * s;
        const ry = hash2D(i + v * 5, 509) * s;
        const rw = 18 + hash2D(i + v * 3, 521) * 34;
        const rh = 12 + hash2D(i + v * 3, 541) * 28;
        ctx.fillStyle = 'rgba(124, 58, 24, 0.34)';
        ctx.fillRect(rx, ry, rw, rh);
      }
      paintDecayAndGraffiti(ctx, s, (v + 2) % GRAFFITI_VARIANTS, 2);
    });
    tinTex.repeat.set(2, 2);
    slumGraffitiTinVariants.push(tinTex);

    const concreteTex = createPs2Canvas(256, (ctx, s) => {
      ctx.fillStyle = '#8b939e';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 32) {
        ctx.fillStyle = '#aeb6c2';
        ctx.fillRect(x, 0, 22, s);
        ctx.fillStyle = '#7e8794';
        ctx.fillRect(x + 22, 0, 7, s);
        ctx.fillStyle = '#525a66';
        ctx.fillRect(x + 29, 0, 3, s);
      }
      for (let y = 0; y < s; y += 64) {
        ctx.fillStyle = '#474f59';
        ctx.fillRect(0, y, s, 3);
      }
      paintDecayAndGraffiti(ctx, s, (v + 4) % GRAFFITI_VARIANTS, 3);
    });
    concreteTex.repeat.set(2, 2);
    slumGraffitiConcreteVariants.push(concreteTex);
  }

  const slumGraffitiBrick = slumGraffitiBrickVariants[0];
  const slumGraffitiTin = slumGraffitiTinVariants[0];
  const slumGraffitiConcrete = slumGraffitiConcreteVariants[0];

  // Clean Ashlar Civic Limestone (material-only, no baked windows)
  const civicLimestone = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#dce3ec';
    ctx.fillRect(0, 0, s, s);
    const rowH = 32;
    const colW = 64;
    for (let r = 0; r < s / rowH; r++) {
      const off = (r % 2) * (colW / 2);
      for (let c = -1; c <= s / colW; c++) {
        const bx = c * colW + off;
        const by = r * rowH;
        const n = Math.round((hash2D(((c + 4) % 4) + 310, r + 310) - 0.5) * 12);
        const v = 232 + n;
        ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 4})`;
        ctx.fillRect(bx + 1, by + 1, colW - 2, rowH - 2);
      }
      ctx.fillStyle = '#bcc7d6';
      ctx.fillRect(0, r * rowH + rowH - 2, s, 2);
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

  // Real 3D Window Glass Pane (sash mullions + blinds/curtain reflection, non-repeating clamp)
  const windowPaneDay = createPs2Canvas(
    128,
    (ctx, s) => {
      const glassGrad = ctx.createLinearGradient(0, 0, 0, s);
      glassGrad.addColorStop(0, '#162235');
      glassGrad.addColorStop(0.55, '#253852');
      glassGrad.addColorStop(1, '#182436');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(0, 0, s, s);

      // Subtle upper venetian blind slats
      ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
      for (let y = 10; y < 50; y += 6) {
        ctx.fillRect(8, y, s - 16, 3);
      }
      // Subtle diagonal sky specular reflection
      ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.beginPath();
      ctx.moveTo(14, 10);
      ctx.lineTo(44, 10);
      ctx.lineTo(20, s - 12);
      ctx.lineTo(8, s - 12);
      ctx.closePath();
      ctx.fill();

      // Sash divider bars
      ctx.fillStyle = '#334155';
      ctx.fillRect(s / 2 - 3, 0, 6, s);
      ctx.fillRect(0, s / 2 - 3, s, 6);
    },
    { clamp: true }
  );

  // Cracked, soot-darkened glass for unrenovated Lv.0 buildings
  const windowPaneBroken = createPs2Canvas(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#090d14';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.5)';
      ctx.fillRect(6, 6, s - 12, s - 12);
      // Black hole / missing shard quadrant
      ctx.fillStyle = '#030508';
      ctx.beginPath();
      ctx.moveTo(s * 0.5, s * 0.45);
      ctx.lineTo(s * 0.88, s * 0.14);
      ctx.lineTo(s * 0.92, s * 0.65);
      ctx.lineTo(s * 0.56, s * 0.78);
      ctx.closePath();
      ctx.fill();
      // Jagged glass crack lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.lineWidth = 2;
      const center = [s * 0.52, s * 0.46];
      for (const [ex, ey] of [
        [10, 12],
        [s - 10, 16],
        [18, s - 14],
        [s - 14, s - 10],
        [s * 0.5, 8],
      ]) {
        ctx.beginPath();
        ctx.moveTo(center[0], center[1]);
        ctx.lineTo((center[0] + ex) * 0.5 + 4, (center[1] + ey) * 0.5 - 3);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      // Damaged sash bar
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(s / 2 - 3, 0, 6, s);
      ctx.fillRect(0, s / 2 - 3, s, 6);
    },
    { clamp: true }
  );

  // Real 3D Window Dusk/Night Warm Emissive Map
  const windowPaneGlow = createPs2Canvas(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, s, s);
      const glow = ctx.createLinearGradient(0, 12, 0, s - 8);
      glow.addColorStop(0, '#78350f');
      glow.addColorStop(0.45, '#f59e0b');
      glow.addColorStop(1, '#fde68a');
      ctx.fillStyle = glow;
      ctx.fillRect(6, 6, s - 12, s - 12);
      // Blinds shadow stripes across upper half
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      for (let y = 10; y < 50; y += 6) {
        ctx.fillRect(6, y, s - 12, 2);
      }
      // Dark sash cross
      ctx.fillStyle = '#000000';
      ctx.fillRect(s / 2 - 4, 0, 8, s);
      ctx.fillRect(0, s / 2 - 4, s, 8);
    },
    { clamp: true }
  );

  // Interior Beadboard / Paneled Wood Wainscoting
  const woodWainscot = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#573a24';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 32) {
      ctx.fillStyle = '#6b4930';
      ctx.fillRect(x + 2, 8, 28, s - 16);
      ctx.fillStyle = '#422a19';
      ctx.fillRect(x, 0, 2, s);
      ctx.fillStyle = '#825b3d';
      ctx.fillRect(x + 4, 10, 24, 3);
    }
    ctx.fillStyle = '#3b2414';
    ctx.fillRect(0, 0, s, 8);
    ctx.fillRect(0, s - 10, s, 10);
  });
  woodWainscot.repeat.set(4, 1);

  // Subtle Matte Interior Plaster Wall (tintable by venue.wallColor)
  const interiorPlaster = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#eef2f6';
    ctx.fillRect(0, 0, s, s);
    const cell = 4;
    const grid = s / cell;
    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        const n = Math.round((hash2D(gx + 600, gy + 600) - 0.5) * 10);
        const v = 236 + n;
        ctx.fillStyle = `rgb(${v}, ${v + 1}, ${v + 3})`;
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
      }
    }
  });
  interiorPlaster.repeat.set(3, 2);

  // Speckled Terrazzo Stone Floor
  const terrazzoFloor = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#d4dae2';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      const x = Math.floor(hash2D(i, 711) * s);
      const y = Math.floor(hash2D(i, 919) * s);
      const sz = 2 + (i % 4);
      ctx.fillStyle =
        i % 4 === 0 ? '#94a3b8' : i % 4 === 1 ? '#64748b' : i % 4 === 2 ? '#e2e8f0' : '#475569';
      ctx.fillRect(x, y, sz, sz);
    }
    ctx.fillStyle = 'rgba(100, 116, 139, 0.45)';
    ctx.fillRect(0, 0, s, 2);
    ctx.fillRect(0, 0, 2, s);
    ctx.fillRect(0, s / 2, s, 2);
    ctx.fillRect(s / 2, 0, 2, s);
  });
  terrazzoFloor.repeat.set(4, 4);

  // Architectural Coffered / Acoustic Ceiling Tile Grid
  const cofferedCeiling = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#cfd8e3';
    ctx.fillRect(0, 0, s, s);
    const tile = 64;
    for (let y = 0; y < s; y += tile) {
      for (let x = 0; x < s; x += tile) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x + 3, y + 3, tile - 6, tile - 6);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x + 6, y + 6, tile - 12, tile - 12);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x, y, tile, 2);
        ctx.fillRect(x, y, 2, tile);
      }
    }
  });
  cofferedCeiling.repeat.set(3, 3);

  // Classic 90s Real Estate FOR SALE Yard/Post Sign (replaces blank boards outside abandoned buildings)
  const forSaleSign = createPs2Canvas(
    256,
    (ctx, s) => {
      // Weathered cream/white painted signboard
      ctx.fillStyle = '#ede8dc';
      ctx.fillRect(0, 0, s, s);
      // Outer red realtor frame
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 10;
      ctx.strokeRect(6, 6, s - 12, s - 12);
      // Bold red upper header band
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(14, 16, s - 28, 102);
      ctx.fillStyle = '#fef2f2';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 54px sans-serif';
      ctx.fillText('FOR', s / 2, 46);
      ctx.font = '900 58px sans-serif';
      ctx.fillText('SALE', s / 2, 94);
      // Lower white broker strip
      ctx.fillStyle = '#1e293b';
      ctx.font = '800 24px ui-monospace, monospace';
      ctx.fillText('VACANT PARCEL', s / 2, 154);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(28, 178, s - 56, 4);
      ctx.fillStyle = '#334155';
      ctx.font = '700 20px ui-monospace, monospace';
      ctx.fillText('OAK REALTY · [E]', s / 2, 212);
      // Corner bolt rivets & slight weathering grime
      ctx.fillStyle = '#475569';
      for (const [rx, ry] of [
        [20, 22],
        [s - 20, 22],
        [20, s - 22],
        [s - 20, s - 22],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(40, 30, 20, 0.14)';
      ctx.fillRect(0, s - 32, s, 32);
    },
    { clamp: true }
  );

  // Restored / Active Property Plaque after Renovation
  const renovatedSign = createPs2Canvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#0f1c18';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, s - 16, s - 16);
      ctx.fillStyle = '#065f46';
      ctx.fillRect(16, 18, s - 32, 74);
      ctx.fillStyle = '#ecfdf5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 36px ui-monospace, monospace';
      ctx.fillText('RESTORED', s / 2, 56);
      ctx.fillStyle = '#fde68a';
      ctx.font = '800 24px ui-monospace, monospace';
      ctx.fillText('OAK & 4TH BLOCK', s / 2, 144);
      ctx.fillStyle = '#34d399';
      ctx.font = '700 20px ui-monospace, monospace';
      ctx.fillText('INSPECT · [E]', s / 2, 200);
    },
    { clamp: true }
  );

  // Subtle Radial Proximity Floor Halo (replaces harsh solid ground rings)
  const softGlowHalo = createPs2Canvas(
    256,
    (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      const cx = s / 2;
      const g = ctx.createRadialGradient(cx, cx, s * 0.04, cx, cx, s * 0.48);
      g.addColorStop(0.0, 'rgba(255,255,255,0.16)');
      g.addColorStop(0.42, 'rgba(255,255,255,0.28)');
      g.addColorStop(0.7, 'rgba(255,255,255,0.68)');
      g.addColorStop(0.84, 'rgba(255,255,255,0.34)');
      g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    },
    { clamp: true }
  );

  // Weathered Striped Awning / Canopy (faded burgundy & dusty tan canvas)
  const uvCheckeredAwning = createPs2Canvas(256, (ctx, s) => {
    const cols = 8;
    const rows = 4;
    const cw = s / cols;
    const ch = s / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isDark = c % 2 === 0;
        ctx.fillStyle = isDark ? '#5b2824' : '#c6b499';
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
    ctx.fillStyle = 'rgba(20, 15, 12, 0.22)';
    for (let y = 0; y < s; y += 16) {
      ctx.fillRect(0, y, s, 2);
    }
    ctx.fillStyle = '#3f2e24';
    ctx.fillRect(0, 0, s, 6);
    ctx.fillRect(0, s - 6, s, 6);
  });
  uvCheckeredAwning.repeat.set(2, 1);

  // Soot-Stained Weathered Concrete / Slate Slab Panel
  const uvObsidianPanel = createPs2Canvas(256, (ctx, s) => {
    ctx.fillStyle = '#2d2f31';
    ctx.fillRect(0, 0, s, s);
    const panelW = 64;
    const panelH = 64;
    for (let y = 0; y < s; y += panelH) {
      for (let x = 0; x < s; x += panelW) {
        const shade = Math.round((hash2D(x >> 5, y >> 5) - 0.5) * 14);
        ctx.fillStyle = `rgb(${48 + shade}, ${49 + shade}, ${50 + shade})`;
        ctx.fillRect(x + 2, y + 2, panelW - 4, panelH - 4);
        ctx.fillStyle = '#1b1d1f';
        ctx.fillRect(x, y, panelW, 2);
        ctx.fillRect(x, y, 2, panelH);
      }
    }
    ctx.fillStyle = 'rgba(18, 16, 14, 0.16)';
    for (let i = 0; i < 40; i++) {
      const gx = hash2D(i, 11) * s;
      const gy = hash2D(i, 23) * s;
      ctx.fillRect(gx, gy, 10, 18);
    }
  });
  uvObsidianPanel.repeat.set(2, 2);

  // Warm Dusty Tungsten Window Pane
  const uvWindowGlow = createPs2Canvas(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#2b2623';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(8, 8, s - 16, s - 16);
      const grad = ctx.createRadialGradient(s / 2, s / 2, 6, s / 2, s / 2, s * 0.52);
      grad.addColorStop(0, 'rgba(254, 243, 199, 0.96)');
      grad.addColorStop(0.82, 'rgba(245, 208, 128, 0.88)');
      grad.addColorStop(1, 'rgba(120, 102, 78, 0.85)');
      ctx.fillStyle = grad;
      ctx.fillRect(8, 8, s - 16, s - 16);
    },
    { clamp: true }
  );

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
    terracottaBrownstone,
    terracottaWindowGlow,
    glazedStorefrontTile,
    storefrontWindowGlow,
    ribbedPrecastConcrete,
    precastWindowGlow,
    cladWarehouseMetal,
    paintedClapboard,
    slumBrick,
    slumWindowGlow,
    brickNormal,
    slumTin,
    tinNormal,
    slumPlywood,
    ...slumGraffitiBrickVariants,
    ...slumGraffitiTinVariants,
    ...slumGraffitiConcreteVariants,
    windowPaneBroken,
    civicLimestone,
    courtSurface,
    contactShadow,
    chainLinkFence,
    venueWoodFloor,
    venueTileFloor,
    windowPaneDay,
    windowPaneGlow,
    woodWainscot,
    interiorPlaster,
    terrazzoFloor,
    cofferedCeiling,
    forSaleSign,
    renovatedSign,
    softGlowHalo,
    uvCheckeredAwning,
    uvObsidianPanel,
    uvWindowGlow,
  ];

  const signCache = new Map<string, THREE.CanvasTexture>();
  const createSignBoardTexture = (
    title: string,
    subtext = '',
    bgHex = '#0f172a',
    fgHex = '#f8fafc',
    accentHex = '#38bdf8',
    style: SignStyle = 'metal'
  ): THREE.CanvasTexture => {
    const key = `${title}|${subtext}|${bgHex}|${fgHex}|${accentHex}|${style}`;
    const cached = signCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d')!;
    const cleanTitle = title.toUpperCase();
    const cleanSub = subtext.toUpperCase();

    if (style === 'wood') {
      // Stained cedar planks & carved cream lettering
      ctx.fillStyle = bgHex || '#2f2017';
      ctx.fillRect(0, 0, 512, 160);
      for (let y = 0; y < 160; y += 32) {
        ctx.fillStyle = (y / 32) % 2 === 0 ? 'rgba(255,215,170,0.05)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(0, y, 512, 32);
        ctx.fillStyle = 'rgba(15,8,4,0.38)';
        ctx.fillRect(0, y, 512, 2);
      }
      ctx.strokeStyle = '#9a6b3b';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 496, 144);
      ctx.strokeStyle = '#4a3121';
      ctx.lineWidth = 3;
      ctx.strokeRect(15, 15, 482, 130);

      ctx.fillStyle = fgHex || '#f6ead9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = cleanTitle.length > 22 ? 28 : cleanTitle.length > 16 ? 33 : 40;
      ctx.font = `800 ${fontSize}px Georgia, serif`;
      ctx.fillText(cleanTitle, 256, cleanSub ? 66 : 82, 458);
      if (cleanSub) {
        ctx.fillStyle = '#d6b488';
        ctx.font = '700 18px ui-monospace, monospace';
        ctx.fillText(cleanSub, 256, 114, 446);
      }
    } else if (style === 'brass') {
      // Brushed bronze plaque with gilded double border & corner rivets
      ctx.fillStyle = bgHex || '#1e1913';
      ctx.fillRect(0, 0, 512, 160);
      const grad = ctx.createLinearGradient(0, 0, 512, 160);
      grad.addColorStop(0, 'rgba(255,220,140,0.08)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0.02)');
      grad.addColorStop(1, 'rgba(255,210,120,0.07)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 160);

      ctx.strokeStyle = '#d4a34c';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, 492, 140);
      ctx.strokeStyle = '#8c6626';
      ctx.lineWidth = 2;
      ctx.strokeRect(19, 19, 474, 122);

      ctx.fillStyle = '#d4a34c';
      for (const [rx, ry] of [
        [24, 24],
        [488, 24],
        [24, 136],
        [488, 136],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = fgHex || '#fef3c7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = cleanTitle.length > 22 ? 28 : cleanTitle.length > 16 ? 33 : 40;
      ctx.font = `900 ${fontSize}px Georgia, serif`;
      ctx.fillText(cleanTitle, 256, cleanSub ? 64 : 82, 454);
      if (cleanSub) {
        ctx.fillStyle = '#d4a34c';
        ctx.fillRect(92, 92, 328, 2);
        ctx.fillStyle = '#e7cf96';
        ctx.font = '700 18px ui-monospace, monospace';
        ctx.fillText(cleanSub, 256, 118, 444);
      }
    } else if (style === 'clinic') {
      // Crisp porcelain white/slate medical plaque with green/teal cross emblem
      ctx.fillStyle = '#f3f7f6';
      ctx.fillRect(0, 0, 512, 160);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, 500, 148);
      ctx.fillStyle = '#059669';
      ctx.fillRect(10, 10, 492, 10);

      // Left medical cross badge
      ctx.fillStyle = '#065f46';
      ctx.fillRect(26, 44, 68, 68);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(52, 54, 16, 48);
      ctx.fillRect(36, 70, 48, 16);

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const fontSize = cleanTitle.length > 20 ? 27 : cleanTitle.length > 14 ? 32 : 38;
      ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(cleanTitle, 112, cleanSub ? 66 : 82, 376);
      if (cleanSub) {
        ctx.fillStyle = '#047857';
        ctx.font = '800 18px ui-monospace, monospace';
        ctx.fillText(cleanSub, 112, 110, 376);
      }
    } else if (style === 'awning') {
      // Neighborhood shop painted fascia with clean top stripe band
      ctx.fillStyle = bgHex || '#2b1912';
      ctx.fillRect(0, 0, 512, 160);
      const stripeW = 32;
      for (let x = 0; x < 512; x += stripeW) {
        ctx.fillStyle = (x / stripeW) % 2 === 0 ? '#f5efe6' : accentHex || '#b45309';
        ctx.fillRect(x, 0, stripeW, 24);
      }
      ctx.strokeStyle = '#e7d7c1';
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 28, 496, 124);

      ctx.fillStyle = fgHex || '#fef3c7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = cleanTitle.length > 22 ? 28 : cleanTitle.length > 15 ? 34 : 40;
      ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(cleanTitle, 256, cleanSub ? 76 : 92, 464);
      if (cleanSub) {
        ctx.fillStyle = '#e7d7c1';
        ctx.font = '700 18px ui-monospace, monospace';
        ctx.fillText(cleanSub, 256, 122, 456);
      }
    } else if (style === 'uv_neon') {
      // Aged iron street plaque fallback (legacy uv_neon style converted to gritty riveted steel)
      ctx.fillStyle = '#1d2228';
      ctx.fillRect(0, 0, 512, 160);
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 496, 144);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(14, 14, 484, 5);
      ctx.fillRect(14, 141, 484, 5);

      ctx.fillStyle = fgHex || '#f5efe6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = cleanTitle.length > 22 ? 28 : cleanTitle.length > 15 ? 34 : 42;
      ctx.font = `900 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(cleanTitle, 256, cleanSub ? 66 : 82, 462);
      if (cleanSub) {
        ctx.fillStyle = '#d6d3d1';
        ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(cleanSub, 256, 114, 456);
      }
    } else {
      // 'metal': Industrial steel plate with rivets, subtle brushed sheen & clean sans
      ctx.fillStyle = bgHex || '#1b2432';
      ctx.fillRect(0, 0, 512, 160);
      const sheen = ctx.createLinearGradient(0, 0, 512, 160);
      sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, 512, 160);

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 496, 144);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(14, 14, 484, 6);
      for (const [rx, ry] of [
        [22, 26],
        [490, 26],
        [22, 138],
        [490, 138],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = fgHex || '#f1f5f9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = cleanTitle.length > 22 ? 27 : cleanTitle.length > 15 ? 33 : 40;
      ctx.font = `900 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(cleanTitle, 256, cleanSub ? 66 : 82, 460);
      if (cleanSub) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(cleanSub, 256, 114, 452);
      }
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
    terracottaBrownstone,
    terracottaWindowGlow,
    glazedStorefrontTile,
    storefrontWindowGlow,
    ribbedPrecastConcrete,
    precastWindowGlow,
    cladWarehouseMetal,
    paintedClapboard,
    slumBrick,
    slumWindowGlow,
    brickNormal,
    slumTin,
    tinNormal,
    slumPlywood,
    slumGraffitiBrick,
    slumGraffitiTin,
    slumGraffitiConcrete,
    slumGraffitiBrickVariants,
    slumGraffitiTinVariants,
    slumGraffitiConcreteVariants,
    windowPaneBroken,
    civicLimestone,
    courtSurface,
    contactShadow,
    chainLinkFence,
    venueWoodFloor,
    venueTileFloor,
    windowPaneDay,
    windowPaneGlow,
    woodWainscot,
    interiorPlaster,
    terrazzoFloor,
    cofferedCeiling,
    forSaleSign,
    renovatedSign,
    softGlowHalo,
    uvCheckeredAwning,
    uvObsidianPanel,
    uvWindowGlow,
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
