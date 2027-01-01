import type { Product } from '../types/store';

export type DeskModelKind =
  | 'arc-lamp'
  | 'orb-lamp'
  | 'carafe'
  | 'valet-tray'
  | 'espresso-duo'
  | 'pen-rest'
  | 'canvas-tote'
  | 'woven-throw'
  | 'gallery-frame';

export type SurfaceTextureKind =
  | 'metal'
  | 'ceramic'
  | 'enamel'
  | 'matte'
  | 'stone'
  | 'textile';

export type LightingMoodId = 'daylight' | 'golden-hour' | 'evening';
export type CameraPresetId = 'perspective' | 'detail' | 'overhead' | 'profile';

export interface ObjectFinish {
  id: string;
  name: string;
  shortName: string;
  finishLabel: string;
  textureKind: SurfaceTextureKind;
  hex: string;
  swatch: string;
  accentHex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  secondaryHex?: string;
}

export interface DeskSurfacePreset {
  id: string;
  name: string;
  subtitle: string;
  kind: 'wood' | 'stone' | 'concrete' | 'matte';
  baseHex: string;
  grainHex: string;
  legHex: string;
  roughness: number;
  metalness: number;
  swatchGradient: string;
  matHex: string;
}

export interface LightingMood {
  id: LightingMoodId;
  name: string;
  subtitle: string;
  bgLight: string;
  bgDark: string;
  wallLight: string;
  wallDark: string;
  keyColor: string;
  keyIntensityLight: number;
  keyIntensityDark: number;
  keyPosition: [number, number, number];
  hemiSkyLight: string;
  hemiGroundLight: string;
  hemiIntensityLight: number;
  hemiSkyDark: string;
  hemiGroundDark: string;
  hemiIntensityDark: number;
  rimColor: string;
  rimIntensity: number;
  rimPosition: [number, number, number];
  envIntensityLight: number;
  envIntensityDark: number;
  exposureLight: number;
  exposureDark: number;
  lampPowerMultiplier: number;
  windowShadowOpacity: number;
}

export interface CameraPreset {
  id: CameraPresetId;
  name: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface DeskStudioProduct {
  id: number;
  slug: string;
  name: string;
  categoryName: string;
  categorySlug: string;
  summary: string;
  materials: string;
  dimensions: string;
  priceMinor: number;
  currency: string;
  image: string;
  stock: number;
  modelKind: DeskModelKind;
  recommendedFinishId: string;
}

export interface PlacedDeskItem {
  instanceId: string;
  slug: string;
  modelKind: DeskModelKind;
  finishId: string;
  x: number;
  z: number;
  rotationDeg: number;
  scale: number;
  lampOn: boolean;
  imageUrl?: string;
}

export const DESK_BOUNDS = {
  minX: -1.04,
  maxX: 1.04,
  minZ: -0.38,
  maxZ: 0.36,
  snapStep: 0.08,
} as const;

export const SCALE_BOUNDS = {
  min: 0.7,
  max: 1.35,
} as const;

export const MAX_PLACED_OBJECTS = 6;

export const OBJECT_FINISHES: ObjectFinish[] = [
  {
    id: 'chalk',
    name: 'Chalk Stone',
    shortName: 'Chalk',
    finishLabel: 'Powder-coated matte',
    textureKind: 'ceramic',
    hex: '#DDD6C8',
    swatch: '#E5DFD3',
    accentHex: '#282624',
    secondaryHex: '#46413B',
    metalness: 0.04,
    roughness: 0.62,
    clearcoat: 0.06,
    clearcoatRoughness: 0.52,
  },
  {
    id: 'obsidian',
    name: 'Matte Obsidian',
    shortName: 'Obsidian',
    finishLabel: 'Bead-blasted anodized',
    textureKind: 'metal',
    hex: '#242529',
    swatch: '#202024',
    accentHex: '#CAA66A',
    secondaryHex: '#353438',
    metalness: 0.56,
    roughness: 0.42,
    clearcoat: 0.08,
    clearcoatRoughness: 0.36,
  },
  {
    id: 'brass',
    name: 'Brushed Brass',
    shortName: 'Brass',
    finishLabel: 'Satin solid alloy',
    textureKind: 'metal',
    hex: '#C89F54',
    swatch: '#C8A35E',
    accentHex: '#262422',
    secondaryHex: '#36322C',
    metalness: 0.9,
    roughness: 0.25,
    clearcoat: 0.14,
    clearcoatRoughness: 0.22,
  },
  {
    id: 'cobalt',
    name: 'Cobalt Oxide',
    shortName: 'Cobalt',
    finishLabel: 'Architectural enamel',
    textureKind: 'enamel',
    hex: '#2448C4',
    swatch: '#3B66F5',
    accentHex: '#E3DDD2',
    secondaryHex: '#1B2D6B',
    metalness: 0.14,
    roughness: 0.28,
    clearcoat: 0.68,
    clearcoatRoughness: 0.18,
  },
  {
    id: 'sage',
    name: 'Mineral Sage',
    shortName: 'Sage',
    finishLabel: 'Soft mineral glaze',
    textureKind: 'ceramic',
    hex: '#697E67',
    swatch: '#7B8D78',
    accentHex: '#C9B493',
    secondaryHex: '#465445',
    metalness: 0.04,
    roughness: 0.58,
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
  },
  {
    id: 'terracotta',
    name: 'Terracotta Clay',
    shortName: 'Terracotta',
    finishLabel: 'Kiln-fired satin',
    textureKind: 'ceramic',
    hex: '#AE583E',
    swatch: '#BA684C',
    accentHex: '#322C27',
    secondaryHex: '#633728',
    metalness: 0.02,
    roughness: 0.68,
    clearcoat: 0.05,
    clearcoatRoughness: 0.58,
  },
  {
    id: 'titanium',
    name: 'Raw Titanium',
    shortName: 'Titanium',
    finishLabel: 'CNC milled satin',
    textureKind: 'metal',
    hex: '#8C9198',
    swatch: '#8E9298',
    accentHex: '#1D1D20',
    secondaryHex: '#4E5257',
    metalness: 0.88,
    roughness: 0.28,
    clearcoat: 0.1,
    clearcoatRoughness: 0.26,
  },
  {
    id: 'forest',
    name: 'Deep Cypress',
    shortName: 'Cypress',
    finishLabel: 'Velvet powder-coat',
    textureKind: 'enamel',
    hex: '#244133',
    swatch: '#2C4A3B',
    accentHex: '#C9A86C',
    secondaryHex: '#1A2D23',
    metalness: 0.14,
    roughness: 0.4,
    clearcoat: 0.34,
    clearcoatRoughness: 0.3,
  },
  {
    id: 'sand',
    name: 'Warm Limestone',
    shortName: 'Sand',
    finishLabel: 'Honed matte stone',
    textureKind: 'stone',
    hex: '#C4B39A',
    swatch: '#CFC2AD',
    accentHex: '#39332D',
    secondaryHex: '#827565',
    metalness: 0.02,
    roughness: 0.74,
    clearcoat: 0.02,
    clearcoatRoughness: 0.72,
  },
  {
    id: 'burgundy',
    name: 'Oxblood Lacquer',
    shortName: 'Oxblood',
    finishLabel: 'Hand-rubbed lacquer',
    textureKind: 'enamel',
    hex: '#642328',
    swatch: '#722E32',
    accentHex: '#CAA467',
    secondaryHex: '#361618',
    metalness: 0.12,
    roughness: 0.22,
    clearcoat: 0.78,
    clearcoatRoughness: 0.14,
  },
  {
    id: 'bronze',
    name: 'Aged Bronze',
    shortName: 'Bronze',
    finishLabel: 'Dark patinated metal',
    textureKind: 'metal',
    hex: '#634832',
    swatch: '#6B513A',
    accentHex: '#C8AD82',
    secondaryHex: '#382A1E',
    metalness: 0.8,
    roughness: 0.32,
    clearcoat: 0.12,
    clearcoatRoughness: 0.3,
  },
  {
    id: 'slate',
    name: 'Storm Slate',
    shortName: 'Slate',
    finishLabel: 'Matte steel enamel',
    textureKind: 'enamel',
    hex: '#3F4B5A',
    swatch: '#4A5564',
    accentHex: '#D8C6AC',
    secondaryHex: '#283038',
    metalness: 0.38,
    roughness: 0.42,
    clearcoat: 0.22,
    clearcoatRoughness: 0.32,
  },
];

export const DESK_SURFACES: DeskSurfacePreset[] = [
  {
    id: 'natural-oak',
    name: 'Natural Oak',
    subtitle: 'Soap-finished European oak',
    kind: 'wood',
    baseHex: '#B59369',
    grainHex: '#82613D',
    legHex: '#222120',
    roughness: 0.7,
    metalness: 0.02,
    swatchGradient: 'linear-gradient(135deg, #C7A880 0%, #8E6E49 100%)',
    matHex: '#544E46',
  },
  {
    id: 'smoked-walnut',
    name: 'Smoked Walnut',
    subtitle: 'Oiled American walnut',
    kind: 'wood',
    baseHex: '#5F4634',
    grainHex: '#36261A',
    legHex: '#1B1A19',
    roughness: 0.56,
    metalness: 0.03,
    swatchGradient: 'linear-gradient(135deg, #745843 0%, #3E2D21 100%)',
    matHex: '#2A2724',
  },
  {
    id: 'warm-travertine',
    name: 'Travertine',
    subtitle: 'Honed Roman stone slab',
    kind: 'stone',
    baseHex: '#DBD1C2',
    grainHex: '#BDB09C',
    legHex: '#35302B',
    roughness: 0.62,
    metalness: 0.02,
    swatchGradient: 'linear-gradient(135deg, #E7DFD3 0%, #C5B9A6 100%)',
    matHex: '#524C44',
  },
  {
    id: 'matte-charcoal',
    name: 'Charcoal Linoleum',
    subtitle: 'Tactile desktop matte',
    kind: 'matte',
    baseHex: '#28292D',
    grainHex: '#1E1F23',
    legHex: '#161618',
    roughness: 0.82,
    metalness: 0.05,
    swatchGradient: 'linear-gradient(135deg, #3A3B3F 0%, #1F2022 100%)',
    matHex: '#46433F',
  },
  {
    id: 'pale-birch',
    name: 'Pale Birch',
    subtitle: 'Architectural whitewashed ash',
    kind: 'wood',
    baseHex: '#DCD2C1',
    grainHex: '#C1B39B',
    legHex: '#55514B',
    roughness: 0.72,
    metalness: 0.01,
    swatchGradient: 'linear-gradient(135deg, #EAE3D7 0%, #CBC0AE 100%)',
    matHex: '#39393B',
  },
  {
    id: 'honed-concrete',
    name: 'Honed Concrete',
    subtitle: 'Cast mineral studio slab',
    kind: 'concrete',
    baseHex: '#A29E97',
    grainHex: '#7D7A74',
    legHex: '#222224',
    roughness: 0.74,
    metalness: 0.04,
    swatchGradient: 'linear-gradient(135deg, #B8B5AE 0%, #898680 100%)',
    matHex: '#2F3033',
  },
];

export const LIGHTING_MOODS: LightingMood[] = [
  {
    id: 'daylight',
    name: 'Daylight',
    subtitle: 'Soft north-window light',
    bgLight: '#CFC4B4',
    bgDark: '#131317',
    wallLight: '#C5B9A7',
    wallDark: '#1C1C22',
    keyColor: '#FFEBD0',
    keyIntensityLight: 2.25,
    keyIntensityDark: 2.1,
    keyPosition: [2.9, 2.7, 1.85],
    hemiSkyLight: '#EAE3D6',
    hemiGroundLight: '#5C4E3E',
    hemiIntensityLight: 0.4,
    hemiSkyDark: '#9CA8BA',
    hemiGroundDark: '#26211C',
    hemiIntensityDark: 0.34,
    rimColor: '#C9DCF9',
    rimIntensity: 0.92,
    rimPosition: [-2.6, 1.85, -1.5],
    envIntensityLight: 0.95,
    envIntensityDark: 0.85,
    exposureLight: 0.95,
    exposureDark: 0.98,
    lampPowerMultiplier: 0.72,
    windowShadowOpacity: 0.24,
  },
  {
    id: 'golden-hour',
    name: 'Golden Hour',
    subtitle: 'Low amber afternoon sun',
    bgLight: '#C5A987',
    bgDark: '#16100C',
    wallLight: '#B69977',
    wallDark: '#211811',
    keyColor: '#FFB35C',
    keyIntensityLight: 2.85,
    keyIntensityDark: 2.55,
    keyPosition: [3.4, 1.25, 1.55],
    hemiSkyLight: '#F2CEA0',
    hemiGroundLight: '#4C3623',
    hemiIntensityLight: 0.38,
    hemiSkyDark: '#B88759',
    hemiGroundDark: '#1E140E',
    hemiIntensityDark: 0.32,
    rimColor: '#7C9ED6',
    rimIntensity: 0.82,
    rimPosition: [-2.5, 1.55, -1.25],
    envIntensityLight: 0.84,
    envIntensityDark: 0.74,
    exposureLight: 0.95,
    exposureDark: 1.0,
    lampPowerMultiplier: 1.2,
    windowShadowOpacity: 0.36,
  },
  {
    id: 'evening',
    name: 'Evening',
    subtitle: 'Warm desk lamp ambiance',
    bgLight: '#191B22',
    bgDark: '#0B0C10',
    wallLight: '#16181E',
    wallDark: '#101218',
    keyColor: '#7D99CC',
    keyIntensityLight: 0.62,
    keyIntensityDark: 0.52,
    keyPosition: [-2.1, 2.4, 1.9],
    hemiSkyLight: '#4B5E7C',
    hemiGroundLight: '#1B1612',
    hemiIntensityLight: 0.26,
    hemiSkyDark: '#3E4F69',
    hemiGroundDark: '#14100C',
    hemiIntensityDark: 0.24,
    rimColor: '#FFC985',
    rimIntensity: 0.95,
    rimPosition: [2.2, 1.65, -1.05],
    envIntensityLight: 0.52,
    envIntensityDark: 0.44,
    exposureLight: 1.04,
    exposureDark: 1.0,
    lampPowerMultiplier: 2.05,
    windowShadowOpacity: 0.0,
  },
];

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'perspective',
    name: 'Perspective',
    position: [1.44, 0.84, 1.9],
    target: [0, 0.16, 0],
    fov: 32,
  },
  {
    id: 'detail',
    name: 'Detail',
    position: [0.8, 0.54, 1.24],
    target: [0, 0.14, 0],
    fov: 30,
  },
  {
    id: 'overhead',
    name: 'Overhead',
    position: [0.05, 1.96, 0.72],
    target: [0, 0.04, 0.05],
    fov: 34,
  },
  {
    id: 'profile',
    name: 'Profile',
    position: [1.92, 0.42, 0.18],
    target: [0, 0.16, 0],
    fov: 31,
  },
];

export const DEFAULT_DESK_CATALOGUE: DeskStudioProduct[] = [
  {
    id: 1,
    slug: 'arc-desk-lamp',
    name: 'Arc Desk Lamp',
    categoryName: 'Lighting',
    categorySlug: 'lighting',
    summary: 'Spun-aluminum matte dome shade on a powder-coated steel column.',
    materials: 'Spun aluminum, powder-coated steel, braided linen cord',
    dimensions: 'Ø 28 cm × H 41 cm · 2.4 kg',
    priceMinor: 680000,
    currency: 'INR',
    image: '/src/assets/images/product_arc_lamp_1795282162126.jpg',
    stock: 14,
    modelKind: 'arc-lamp',
    recommendedFinishId: 'chalk',
  },
  {
    id: 5,
    slug: 'orb-ambient-table-lamp',
    name: 'Orb Ambient Table Lamp',
    categoryName: 'Lighting',
    categorySlug: 'lighting',
    summary: 'Mouth-blown frosted opal glass globe seated on raw cleft basalt.',
    materials: 'Mouth-blown opal glass, natural carved basalt stone',
    dimensions: 'Ø 18 cm × H 24 cm · 3.1 kg',
    priceMinor: 540000,
    currency: 'INR',
    image: '/src/assets/images/product_orb_lamp_1795282144335.jpg',
    stock: 9,
    modelKind: 'orb-lamp',
    recommendedFinishId: 'obsidian',
  },
  {
    id: 2,
    slug: 'fluted-stoneware-carafe',
    name: 'Fluted Stoneware Carafe',
    categoryName: 'Tableware',
    categorySlug: 'tableware',
    summary: 'Architectural ribbed porcelain vessel in satin mineral glaze.',
    materials: 'High-fired speckled stoneware clay, mineral glaze',
    dimensions: 'Ø 11.5 cm × H 25 cm · 1.1 L capacity',
    priceMinor: 295000,
    currency: 'INR',
    image: '/src/assets/images/product_stoneware_carafe_1795282144095.jpg',
    stock: 22,
    modelKind: 'carafe',
    recommendedFinishId: 'sand',
  },
  {
    id: 3,
    slug: 'monolith-valet-tray',
    name: 'Monolith Valet Tray',
    categoryName: 'Desk Objects',
    categorySlug: 'desk-objects',
    summary: 'CNC-milled solid 6061 aluminum organizer with cork foot.',
    materials: 'Bead-blasted anodized aluminum, Portuguese cork base',
    dimensions: '24 cm × 16 cm × 2.2 cm · 680 g',
    priceMinor: 240000,
    currency: 'INR',
    image: '/src/assets/images/product_monolith_tray_1795282143935.jpg',
    stock: 18,
    modelKind: 'valet-tray',
    recommendedFinishId: 'obsidian',
  },
  {
    id: 4,
    slug: 'stacking-espresso-duo',
    name: 'Stacking Espresso Duo',
    categoryName: 'Tableware',
    categorySlug: 'tableware',
    summary: 'Thick-walled speckled stoneware espresso cups with raw basalt foot.',
    materials: 'Dual-clay speckled stoneware, dishwasher safe',
    dimensions: 'Ø 6.8 cm × H 6.2 cm · 110 ml each',
    priceMinor: 185000,
    currency: 'INR',
    image: '/src/assets/images/product_espresso_duo_1795282144243.jpg',
    stock: 30,
    modelKind: 'espresso-duo',
    recommendedFinishId: 'chalk',
  },
  {
    id: 7,
    slug: 'weighted-brass-pen-rest',
    name: 'Weighted Brass Pen & Rest',
    categoryName: 'Desk Objects',
    categorySlug: 'desk-objects',
    summary: 'Precision-turned solid brass rollerball with angled stone plinth.',
    materials: 'Uncoated solid brass, honed dark limestone stand',
    dimensions: 'Pen 13.8 cm · Stand 7.5 × 5 × 5.2 cm',
    priceMinor: 365000,
    currency: 'INR',
    image: '/src/assets/images/product_brass_pen_1795282144045.jpg',
    stock: 11,
    modelKind: 'pen-rest',
    recommendedFinishId: 'brass',
  },
  {
    id: 6,
    slug: 'studio-heavy-canvas-tote',
    name: 'Studio Heavy Canvas Tote',
    categoryName: 'Carry & Soft',
    categorySlug: 'carry-soft',
    summary: 'Structured 18oz unbleached cotton duck carryall with charcoal webbing.',
    materials: '18oz cotton duck, 38mm heavy webbing, brass rivets',
    dimensions: '42 cm × 34 cm × 16 cm · 22 L volume',
    priceMinor: 320000,
    currency: 'INR',
    image: '/src/assets/images/product_canvas_tote_1795282144104.jpg',
    stock: 16,
    modelKind: 'canvas-tote',
    recommendedFinishId: 'chalk',
  },
  {
    id: 8,
    slug: 'woven-ribbed-throw',
    name: 'Woven Ribbed Throw',
    categoryName: 'Carry & Soft',
    categorySlug: 'carry-soft',
    summary: 'Heavyweight cotton-merino ribbed blanket with charcoal grid lines.',
    materials: '70% organic cotton, 30% extrafine merino wool',
    dimensions: '140 cm × 190 cm · 1.35 kg',
    priceMinor: 490000,
    currency: 'INR',
    image: '/src/assets/images/product_woven_throw_1795282143744.jpg',
    stock: 7,
    modelKind: 'woven-throw',
    recommendedFinishId: 'sand',
  },
];

const SIGNATURE_MODEL_BY_SLUG: Record<string, DeskModelKind> = {
  'arc-desk-lamp': 'arc-lamp',
  'orb-ambient-table-lamp': 'orb-lamp',
  'fluted-stoneware-carafe': 'carafe',
  'monolith-valet-tray': 'valet-tray',
  'stacking-espresso-duo': 'espresso-duo',
  'weighted-brass-pen-rest': 'pen-rest',
  'studio-heavy-canvas-tote': 'canvas-tote',
  'woven-ribbed-throw': 'woven-throw',
};

/**
 * Suggests the closest sculpted procedural 3D form for any product (used by the Photo/3D toggle).
 */
export function resolveSculptedModelKind(input: {
  slug?: string | null;
  name?: string | null;
  categorySlug?: string | null;
  categoryName?: string | null;
}): DeskModelKind {
  const slug = (input.slug || '').toLowerCase();
  if (SIGNATURE_MODEL_BY_SLUG[slug]) return SIGNATURE_MODEL_BY_SLUG[slug];

  const name = (input.name || '').toLowerCase();
  const cat = `${input.categorySlug || ''} ${input.categoryName || ''}`.toLowerCase();
  const haystack = `${slug} ${name}`.replace(/[-_]/g, ' ');

  if (/\b(orb|globe|opal)\b/.test(haystack)) return 'orb-lamp';
  if (/\b(arc|lamp|lantern|sconce)\b/.test(haystack) || /\blighting\b/.test(cat)) return 'arc-lamp';
  if (/\b(carafe|vase|pitcher|bottle|vessel)\b/.test(haystack)) return 'carafe';
  if (/\b(espresso|cup|mug|tumbler)\b/.test(haystack)) return 'espresso-duo';
  if (/\b(pen|stylus|pencil|rest)\b/.test(haystack)) return 'pen-rest';
  if (/\b(tote|bag|carryall|satchel)\b/.test(haystack)) return 'canvas-tote';
  if (/\b(throw|blanket|textile|woven|cushion|scarf)\b/.test(haystack)) return 'woven-throw';
  if (/\b(tray|valet|catchall|organizer|dish)\b/.test(haystack) || /\bdesk\b/.test(cat)) {
    return 'valet-tray';
  }
  if (/\btableware\b/.test(cat)) return 'carafe';
  return 'gallery-frame';
}

/**
 * Signature KOVA items open as bespoke sculpted 3D models.
 * Custom/supplier items (like external wooden/stone lamps or prints) open in the
 * museum-grade easel frame displaying their REAL product photo so nothing looks mismatched.
 */
export function resolveDeskModelKind(input: {
  slug?: string | null;
  name?: string | null;
  categorySlug?: string | null;
  categoryName?: string | null;
}): DeskModelKind {
  const slug = (input.slug || '').toLowerCase();
  if (SIGNATURE_MODEL_BY_SLUG[slug]) return SIGNATURE_MODEL_BY_SLUG[slug];
  return 'gallery-frame';
}

export function findRecommendedFinishId(kind: DeskModelKind): string {
  switch (kind) {
    case 'arc-lamp':
      return 'chalk';
    case 'orb-lamp':
      return 'obsidian';
    case 'carafe':
      return 'sand';
    case 'valet-tray':
      return 'obsidian';
    case 'espresso-duo':
      return 'chalk';
    case 'pen-rest':
      return 'brass';
    case 'canvas-tote':
      return 'chalk';
    case 'woven-throw':
      return 'sand';
    case 'gallery-frame':
      return 'obsidian';
  }
}

export function isLampModel(kind: DeskModelKind): boolean {
  return kind === 'arc-lamp' || kind === 'orb-lamp';
}

export function clampPlacement(
  x: number,
  z: number,
  snapToGrid = false
): { x: number; z: number } {
  const safeX = Number.isFinite(x) ? x : 0;
  const safeZ = Number.isFinite(z) ? z : 0;
  const step = DESK_BOUNDS.snapStep;
  const sx = snapToGrid ? Math.round(safeX / step) * step : safeX;
  const sz = snapToGrid ? Math.round(safeZ / step) * step : safeZ;
  return {
    x: Number(Math.max(DESK_BOUNDS.minX, Math.min(DESK_BOUNDS.maxX, sx)).toFixed(3)),
    z: Number(Math.max(DESK_BOUNDS.minZ, Math.min(DESK_BOUNDS.maxZ, sz)).toFixed(3)),
  };
}

export function clampRotationDeg(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-180, Math.min(180, Math.round(value)));
}

export function clampScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Number(Math.max(SCALE_BOUNDS.min, Math.min(SCALE_BOUNDS.max, value)).toFixed(2));
}

export function findOpenDeskSlot(existing: Array<{ x: number; z: number }>): {
  x: number;
  z: number;
} {
  const candidates: Array<{ x: number; z: number }> = [
    { x: 0, z: 0 },
    { x: 0.38, z: 0.05 },
    { x: -0.26, z: 0.2 },
    { x: 0.44, z: -0.18 },
    { x: -0.34, z: -0.16 },
    { x: 0.24, z: 0.24 },
    { x: 0.62, z: 0.16 },
    { x: -0.1, z: -0.24 },
  ];
  for (const c of candidates) {
    const tooClose = existing.some(
      (item) => Math.hypot(item.x - c.x, item.z - c.z) < 0.28
    );
    if (!tooClose) return c;
  }
  const offset = (existing.length % 5) * 0.12 - 0.24;
  return clampPlacement(offset, 0.12);
}

export function mapProductsToDeskCatalogue(products: Product[]): DeskStudioProduct[] {
  const mapped: DeskStudioProduct[] = [];
  for (const p of products) {
    if (!p.isVisible) continue;
    const modelKind = resolveDeskModelKind(p);
    mapped.push({
      id: p.id,
      slug: p.slug,
      name: p.name,
      categoryName: p.categoryName || 'Studio Object',
      categorySlug: p.categorySlug || '',
      summary: p.summary || '',
      materials: p.materials || '',
      dimensions: p.dimensions || '',
      priceMinor: p.priceMinor,
      currency: p.currency || 'INR',
      image: p.images?.[0] || '',
      stock: p.stock,
      modelKind,
      recommendedFinishId: findRecommendedFinishId(modelKind),
    });
  }
  return mapped.length > 0 ? mapped : DEFAULT_DESK_CATALOGUE;
}

export function getFinishById(id: string): ObjectFinish {
  return OBJECT_FINISHES.find((f) => f.id === id) || OBJECT_FINISHES[0];
}

export function getDeskSurfaceById(id: string): DeskSurfacePreset {
  return DESK_SURFACES.find((d) => d.id === id) || DESK_SURFACES[0];
}

export function getLightingMoodById(id: LightingMoodId): LightingMood {
  return LIGHTING_MOODS.find((m) => m.id === id) || LIGHTING_MOODS[0];
}

export function getCameraPresetById(id: CameraPresetId): CameraPreset {
  return CAMERA_PRESETS.find((c) => c.id === id) || CAMERA_PRESETS[0];
}

export function formatCoordCm(meters: number): string {
  const cm = Math.round(meters * 100);
  return `${cm > 0 ? '+' : ''}${cm} cm`;
}
