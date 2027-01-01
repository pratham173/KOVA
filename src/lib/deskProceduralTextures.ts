import * as THREE from 'three';

export interface ProceduralTextureSet {
  map: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  dispose: () => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.max(0, Math.min(255, Math.round(a + (b - a) * t)));
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Custom architectural studio lighting environment with warm sunlit window softbox,
 * soft overhead silk scrim, cool rim strip, and dark negative-fill cards opposite.
 * Produces rich sculpted metallic reflections & lifelike ceramic highlights on every GPU/CPU.
 */
export function buildStudioEnvScene(): THREE.Scene {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x1f1d1a);

  // Subtle room floor/ceiling bounce
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(16, 12, 16),
    new THREE.MeshBasicMaterial({ color: 0x3b3630, side: THREE.BackSide })
  );
  s.add(room);

  // Warm key window softbox (right-front-high)
  const keyPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(6.5, 5.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.35, 1.98), side: THREE.DoubleSide })
  );
  keyPanel.position.set(5.5, 3.2, 4.2);
  keyPanel.lookAt(0, 0, 0);
  s.add(keyPanel);

  // Overhead silk diffuser panel
  const topPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.4, 1.32), side: THREE.DoubleSide })
  );
  topPanel.position.set(0, 5.8, 0.8);
  topPanel.rotation.x = Math.PI / 2;
  s.add(topPanel);

  // Cool architectural rim strip (left-back) for silhouette sparkle
  const rimPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 6.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.95, 2.3), side: THREE.DoubleSide })
  );
  rimPanel.position.set(-5.8, 2.1, -3.5);
  rimPanel.lookAt(0, 0, 0);
  s.add(rimPanel);

  // Dark negative fill card (left-front) so metals & glazes carve crisp depth
  const negFill = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 5.2),
    new THREE.MeshBasicMaterial({ color: 0x100f0e, side: THREE.DoubleSide })
  );
  negFill.position.set(-6.0, 1.4, 3.8);
  negFill.lookAt(0, 0, 0);
  s.add(negFill);

  // Warm wood desk bounce underneath
  const floorBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.62, 0.48, 0.34), side: THREE.DoubleSide })
  );
  floorBounce.position.set(0, -3.2, 0);
  floorBounce.rotation.x = -Math.PI / 2;
  s.add(floorBounce);

  return s;
}

export function createWoodTextures(
  baseHex: string,
  grainHex: string,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4
): ProceduralTextureSet {
  const w = 512;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const [br, bg, bb] = hexToRgb(baseHex);
  const [gr, gg, gb] = hexToRgb(grainHex);
  const rand = seededRand(4129);

  if (cCtx && bCtx && rCtx) {
    const cImg = cCtx.createImageData(w, h);
    const bImg = bCtx.createImageData(w, h);
    const rImg = rCtx.createImageData(w, h);

    const plankCount = 5;
    const plankH = h / plankCount;
    const plankShift = Array.from({ length: plankCount }, () => (rand() - 0.5) * 28);
    const plankTone = Array.from({ length: plankCount }, () => (rand() - 0.5) * 0.14);

    for (let y = 0; y < h; y++) {
      const plankIdx = Math.min(plankCount - 1, Math.floor(y / plankH));
      const localY = y % plankH;
      const isSeam = localY < 1.8;
      const shift = plankShift[plankIdx];
      const tone = plankTone[plankIdx];

      for (let x = 0; x < w; x++) {
        const cathedral =
          Math.sin((y + shift) * 0.19 + Math.sin(x * 0.015 + plankIdx * 1.9) * 3.8) * 0.5 + 0.5;
        const fine = Math.sin((y + shift * 2) * 1.3 + x * 0.04) * 0.5 + 0.5;
        const micro = (rand() - 0.5) * 0.08;
        let t = cathedral * 0.58 + fine * 0.24 + micro + tone;
        t = Math.max(0, Math.min(1, t));
        if (isSeam) t = Math.min(1, t + 0.55);

        const idx = (y * w + x) * 4;
        cImg.data[idx] = lerpChannel(br, gr, t * 0.78);
        cImg.data[idx + 1] = lerpChannel(bg, gg, t * 0.78);
        cImg.data[idx + 2] = lerpChannel(bb, gb, t * 0.78);
        cImg.data[idx + 3] = 255;

        const bv = Math.round(isSeam ? 52 : 132 + (0.5 - t) * 92);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;

        // Open wood pores are slightly rougher; dense heartwood slightly satin
        const rv = Math.round(isSeam ? 235 : 155 + t * 58);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;
      }
    }
    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    // Subtle pore flecks along grain
    cCtx.globalAlpha = 0.12;
    cCtx.fillStyle = grainHex;
    for (let i = 0; i < 900; i++) {
      const px = rand() * w;
      const py = rand() * h;
      cCtx.fillRect(px, py, 8 + rand() * 38, 1);
    }
    cCtx.globalAlpha = 1;
  }

  const map = configureTexture(colorCanvas, true, repeatX, repeatY, maxAnisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, repeatX, repeatY, maxAnisotropy);
  const roughnessMap = configureTexture(roughCanvas, false, repeatX, repeatY, maxAnisotropy);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createStoneTextures(
  baseHex: string,
  veinHex: string,
  kind: 'stone' | 'concrete' | 'matte',
  maxAnisotropy = 4
): ProceduralTextureSet {
  const w = 512;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = seededRand(kind === 'stone' ? 9181 : kind === 'concrete' ? 2773 : 5507);

  if (cCtx && bCtx && rCtx) {
    cCtx.fillStyle = baseHex;
    cCtx.fillRect(0, 0, w, h);
    bCtx.fillStyle = '#848484';
    bCtx.fillRect(0, 0, w, h);
    rCtx.fillStyle = kind === 'matte' ? '#D6D6D6' : '#B4B4B4';
    rCtx.fillRect(0, 0, w, h);

    if (kind === 'stone') {
      for (let i = 0; i < 95; i++) {
        const y = rand() * h;
        const height = 2 + rand() * 16;
        cCtx.globalAlpha = 0.08 + rand() * 0.16;
        cCtx.fillStyle = rand() > 0.35 ? veinHex : '#F5EFE5';
        cCtx.fillRect(0, y, w, height);
        rCtx.globalAlpha = 0.18;
        rCtx.fillStyle = rand() > 0.5 ? '#A2A2A2' : '#D0D0D0';
        rCtx.fillRect(0, y, w, height);
      }
      cCtx.globalAlpha = 0.18;
      cCtx.strokeStyle = veinHex;
      for (let v = 0; v < 26; v++) {
        let vy = rand() * h;
        cCtx.lineWidth = 0.6 + rand() * 1.6;
        cCtx.beginPath();
        cCtx.moveTo(0, vy);
        for (let x = 24; x <= w; x += 24) {
          vy += (rand() - 0.5) * 7;
          cCtx.lineTo(x, vy);
        }
        cCtx.stroke();
      }
      for (let p = 0; p < 700; p++) {
        const px = rand() * w;
        const py = rand() * h;
        const rw = 1 + rand() * 5;
        const rh = 0.8 + rand() * 1.8;
        cCtx.globalAlpha = 0.2;
        cCtx.fillStyle = veinHex;
        cCtx.fillRect(px, py, rw, rh);
        bCtx.globalAlpha = 0.45;
        bCtx.fillStyle = '#383838';
        bCtx.fillRect(px, py, rw, rh);
      }
    } else if (kind === 'concrete') {
      for (let i = 0; i < 280; i++) {
        const cx = rand() * w;
        const cy = rand() * h;
        const r = 12 + rand() * 58;
        const g = cCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, rand() > 0.5 ? veinHex : '#D4D0C8');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        cCtx.globalAlpha = 0.1 + rand() * 0.1;
        cCtx.fillStyle = g;
        cCtx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      for (let i = 0; i < 2000; i++) {
        const px = rand() * w;
        const py = rand() * h;
        const s = 1 + rand() * 1.8;
        cCtx.globalAlpha = 0.18;
        cCtx.fillStyle = rand() > 0.5 ? '#585550' : '#ECE8E0';
        cCtx.fillRect(px, py, s, s);
        bCtx.globalAlpha = 0.24;
        bCtx.fillStyle = rand() > 0.5 ? '#484848' : '#B4B4B4';
        bCtx.fillRect(px, py, s, s);
      }
    } else {
      for (let i = 0; i < 2400; i++) {
        const px = rand() * w;
        const py = rand() * h;
        cCtx.globalAlpha = 0.22;
        cCtx.fillStyle = rand() > 0.5 ? veinHex : '#45464B';
        cCtx.fillRect(px, py, 1.3, 1.3);
        bCtx.globalAlpha = 0.16;
        bCtx.fillStyle = rand() > 0.5 ? '#666666' : '#A2A2A2';
        bCtx.fillRect(px, py, 1.2, 1.2);
      }
    }
    cCtx.globalAlpha = 1;
    bCtx.globalAlpha = 1;
    rCtx.globalAlpha = 1;
  }

  const map = configureTexture(colorCanvas, true, 1, 1, maxAnisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, 1, 1, maxAnisotropy);
  const roughnessMap = configureTexture(roughCanvas, false, 1, 1, maxAnisotropy);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createBrushedMetalTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = seededRand(8821);

  if (bCtx && rCtx) {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#707070';
    rCtx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y++) {
      const shade = 112 + Math.floor(rand() * 34);
      const rVal = 84 + Math.floor(rand() * 68);
      bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      bCtx.fillRect(0, y, size, 1);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(0, y, size, 1);
    }
    // Delicate broken lathe scratches
    bCtx.globalAlpha = 0.25;
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      bCtx.fillStyle = rand() > 0.5 ? '#A6A6A6' : '#585858';
      bCtx.fillRect(x, y, 16 + rand() * 52, 0.8);
    }
    bCtx.globalAlpha = 1;
  }

  const map = configureTexture(bumpCanvas, false, 2, 2, maxAnisotropy);
  const bumpMap = map;
  const roughnessMap = configureTexture(roughCanvas, false, 2, 2, maxAnisotropy);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createCeramicGlazeTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = seededRand(3119);

  if (bCtx && rCtx) {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#A0A0A0';
    rCtx.fillRect(0, 0, size, size);

    // Subtle wheel-thrown horizontal ribs
    for (let y = 0; y < size; y++) {
      const wave = Math.sin(y * 0.42) * 10 + Math.sin(y * 1.15) * 4;
      const bv = Math.max(0, Math.min(255, Math.round(128 + wave)));
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, size, 1);
      const rv = Math.max(0, Math.min(255, Math.round(158 + wave * 1.2)));
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(0, y, size, 1);
    }

    // Iron kiln speckles
    for (let i = 0; i < 1600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 0.5 + rand() * 1.1;
      bCtx.globalAlpha = 0.35;
      bCtx.fillStyle = rand() > 0.4 ? '#4F4F4F' : '#A4A4A4';
      bCtx.beginPath();
      bCtx.arc(x, y, rad, 0, Math.PI * 2);
      bCtx.fill();

      rCtx.globalAlpha = 0.42;
      rCtx.fillStyle = rand() > 0.3 ? '#D6D6D6' : '#707070';
      rCtx.beginPath();
      rCtx.arc(x, y, rad, 0, Math.PI * 2);
      rCtx.fill();
    }
    bCtx.globalAlpha = 1;
    rCtx.globalAlpha = 1;
  }

  const bumpMap = configureTexture(bumpCanvas, false, 2, 2, maxAnisotropy);
  const roughnessMap = configureTexture(roughCanvas, false, 2, 2, maxAnisotropy);
  return {
    map: bumpMap,
    bumpMap,
    roughnessMap,
    dispose: () => {
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createCanvasWeaveTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (bCtx) {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      bCtx.fillStyle = y % 8 === 0 ? '#9D9D9D' : '#656565';
      bCtx.fillRect(0, y, size, 2);
    }
    for (let x = 0; x < size; x += 4) {
      bCtx.globalAlpha = 0.5;
      bCtx.fillStyle = x % 8 === 0 ? '#686868' : '#A4A4A4';
      bCtx.fillRect(x, 0, 2, size);
    }
    bCtx.globalAlpha = 1;
  }

  const bumpMap = configureTexture(bumpCanvas, false, 4, 4, maxAnisotropy);
  return {
    map: bumpMap,
    bumpMap,
    dispose: () => bumpMap.dispose(),
  };
}

export function createRibbedKnitTextures(
  baseHex = '#DFD6C7',
  stripeHex = '#292826',
  maxAnisotropy = 4
): ProceduralTextureSet {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    cCtx.fillStyle = baseHex;
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Architectural fisherman vertical ribs
    for (let x = 0; x < size; x += 8) {
      const grad = bCtx.createLinearGradient(x, 0, x + 8, 0);
      grad.addColorStop(0, '#4C4C4C');
      grad.addColorStop(0.5, '#C8C8C8');
      grad.addColorStop(1, '#4C4C4C');
      bCtx.fillStyle = grad;
      bCtx.fillRect(x, 0, 8, size);

      cCtx.globalAlpha = 0.08;
      cCtx.fillStyle = '#000000';
      cCtx.fillRect(x, 0, 2, size);
      cCtx.globalAlpha = 0.08;
      cCtx.fillStyle = '#FFFFFF';
      cCtx.fillRect(x + 3, 0, 2, size);
    }
    // Delicate yarn stitch horizontal wave
    cCtx.globalAlpha = 0.08;
    bCtx.globalAlpha = 0.25;
    for (let y = 0; y < size; y += 6) {
      bCtx.fillStyle = y % 12 === 0 ? '#9E9E9E' : '#646464';
      bCtx.fillRect(0, y, size, 2);
      cCtx.fillStyle = '#000000';
      cCtx.fillRect(0, y, size, 1);
    }

    // Signature KOVA architectural grid stripe lines
    cCtx.globalAlpha = 0.85;
    cCtx.fillStyle = stripeHex;
    for (const sx of [96, 256, 416]) {
      cCtx.fillRect(sx, 0, 10, size);
    }
    for (const sy of [128, 360]) {
      cCtx.fillRect(0, sy, size, 8);
    }
    cCtx.globalAlpha = 1;
    bCtx.globalAlpha = 1;
  }

  const map = configureTexture(colorCanvas, true, 1, 1, maxAnisotropy);
  const bumpMap = configureTexture(bumpCanvas, false, 1, 1, maxAnisotropy);
  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

export function createCorkTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRand(6121);
  if (ctx) {
    ctx.fillStyle = '#9E7B56';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 950; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 2 + rand() * 8;
      const h = 2 + rand() * 6;
      ctx.fillStyle = rand() > 0.5 ? '#B6946D' : '#6E5035';
      ctx.globalAlpha = 0.45 + rand() * 0.4;
      ctx.fillRect(x, y, w, h);
    }
    ctx.globalAlpha = 1;
  }
  return configureTexture(canvas, true, 2, 2, maxAnisotropy);
}

export function createLeatherTexture(baseHex = '#2B241F', maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRand(1949);
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 2400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = rand() > 0.5 ? '#FFFFFF' : '#000000';
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + rand() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  return configureTexture(canvas, true, 2, 2, maxAnisotropy);
}

export function createWatchFaceTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const grad = ctx.createRadialGradient(cx, cy - 18, 8, cx, cy, 128);
    grad.addColorStop(0, '#2B2E36');
    grad.addColorStop(1, '#121318');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle brushed brass hour indices
    ctx.strokeStyle = '#C9A86A';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const inner = i % 3 === 0 ? 84 : 96;
      ctx.lineWidth = i % 3 === 0 ? 4.5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112);
      ctx.stroke();
    }

    // Minimalist hour + minute hands at 10:10
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#EFE9DD';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - 46, cy - 30);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 58, cy - 42);
    ctx.stroke();

    ctx.fillStyle = '#C9A86A';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBookCoverTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  inkHex: string
): THREE.CanvasTexture {
  const w = 512;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle linen weave
    ctx.globalAlpha = 0.05;
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? '#FFFFFF' : '#000000';
      ctx.fillRect(0, y, w, 1);
    }
    ctx.globalAlpha = 1;

    // Minimalist border rule & embossed monograph typography
    ctx.strokeStyle = inkHex;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 46, w - 84, h - 92);

    ctx.globalAlpha = 0.92;
    ctx.fillStyle = inkHex;
    ctx.font = '600 44px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, 68, 128);

    ctx.globalAlpha = 0.65;
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(subtitle, 68, 166);

    // Minimalist architectural disc emblem
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.6, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPlasterWallTexture(baseHex: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rand = seededRand(7717);

  if (ctx) {
    // Rich soft studio radial gradient so wall breathes instead of looking flat
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    const vignette = ctx.createRadialGradient(w * 0.56, h * 0.42, 60, w * 0.5, h * 0.5, w * 0.64);
    vignette.addColorStop(0, 'rgba(255,250,242,0.16)');
    vignette.addColorStop(0.6, 'rgba(0,0,0,0.0)');
    vignette.addColorStop(1, 'rgba(22,18,14,0.20)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);

    // Tactile limewash clouds
    for (let i = 0; i < 240; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const r = 28 + rand() * 110;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(255,252,246,0.06)' : 'rgba(28,22,16,0.055)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  }

  return configureTexture(canvas, true, 1, 1, maxAnisotropy);
}

/**
 * Soft architectural sunlit window mullion gobo texture overlaid subtly across the back wall.
 */
export function createWindowShadowTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.filter = 'blur(18px)';
    ctx.translate(w * 0.24, h * 0.08);
    ctx.transform(1, 0.09, -0.32, 1, 0, 0);

    // Two soft golden diagonal light shafts through window panes
    ctx.fillStyle = 'rgba(255, 244, 224, 0.95)';
    ctx.fillRect(60, 0, 220, 380);
    ctx.fillRect(320, 0, 220, 380);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createLinenTexture(baseHex: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 0.09;
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? '#FFFFFF' : '#000000';
      ctx.fillRect(0, y, size, 1);
    }
    for (let x = 0; x < size; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? '#000000' : '#FFFFFF';
      ctx.fillRect(x, 0, 1, size);
    }
    ctx.globalAlpha = 1;
  }

  return configureTexture(canvas, true, 4, 3, maxAnisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const g = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.05,
      size / 2,
      size / 2,
      size * 0.48
    );
    g.addColorStop(0, 'rgba(14, 11, 8, 0.62)');
    g.addColorStop(0.38, 'rgba(14, 11, 8, 0.34)');
    g.addColorStop(0.72, 'rgba(14, 11, 8, 0.10)');
    g.addColorStop(1, 'rgba(14, 11, 8, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createLampPoolTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.49);
    g.addColorStop(0, 'rgba(255, 224, 168, 0.68)');
    g.addColorStop(0.42, 'rgba(255, 206, 134, 0.28)');
    g.addColorStop(0.78, 'rgba(255, 196, 112, 0.06)');
    g.addColorStop(1, 'rgba(255, 196, 112, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSelectionRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    ctx.strokeStyle = 'rgba(59, 102, 245, 0.9)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, 112, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle cardinal ticks
    ctx.setLineDash([]);
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 100, cy + Math.sin(a) * 100);
      ctx.lineTo(cx + Math.cos(a) * 124, cy + Math.sin(a) * 124);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFramedPlaceholderTexture(label: string): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#EAE4DA';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#171716';
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#171716';
    ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label.slice(0, 28), w / 2, h / 2 + 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
