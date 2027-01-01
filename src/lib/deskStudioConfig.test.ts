import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_PRESETS,
  DEFAULT_DESK_CATALOGUE,
  DESK_BOUNDS,
  DESK_SURFACES,
  LIGHTING_MOODS,
  OBJECT_FINISHES,
  SCALE_BOUNDS,
  clampPlacement,
  clampRotationDeg,
  clampScale,
  findOpenDeskSlot,
  findRecommendedFinishId,
  formatCoordCm,
  getDeskSurfaceById,
  getFinishById,
  isLampModel,
  mapProductsToDeskCatalogue,
  resolveDeskModelKind,
  resolveSculptedModelKind,
} from './deskStudioConfig.ts';
import type { Product } from '../types/store';

test('object finishes offer 12 unique curated swatches with valid hex colors', () => {
  assert.equal(OBJECT_FINISHES.length, 12);
  const ids = new Set(OBJECT_FINISHES.map((f) => f.id));
  assert.equal(ids.size, 12);
  for (const finish of OBJECT_FINISHES) {
    assert.match(finish.hex, /^#[0-9A-Fa-f]{6}$/);
    assert.match(finish.accentHex, /^#[0-9A-Fa-f]{6}$/);
    assert.ok(finish.roughness >= 0 && finish.roughness <= 1);
    assert.ok(finish.metalness >= 0 && finish.metalness <= 1);
  }
});

test('desk surfaces, lighting moods, and camera presets have distinct IDs', () => {
  assert.equal(DESK_SURFACES.length, 6);
  assert.equal(new Set(DESK_SURFACES.map((d) => d.id)).size, 6);
  assert.equal(LIGHTING_MOODS.length, 3);
  assert.equal(new Set(LIGHTING_MOODS.map((m) => m.id)).size, 3);
  assert.equal(CAMERA_PRESETS.length, 4);
  assert.equal(new Set(CAMERA_PRESETS.map((c) => c.id)).size, 4);
});

test('every KOVA product AND custom supplier product resolves to a valid 3D model', () => {
  assert.equal(resolveDeskModelKind({ slug: 'arc-desk-lamp', categorySlug: 'lighting' }), 'arc-lamp');
  assert.equal(resolveDeskModelKind({ slug: 'orb-ambient-table-lamp', categorySlug: 'lighting' }), 'orb-lamp');
  assert.equal(resolveDeskModelKind({ slug: 'fluted-stoneware-carafe', categorySlug: 'tableware' }), 'carafe');
  assert.equal(resolveDeskModelKind({ slug: 'monolith-valet-tray', categorySlug: 'desk-objects' }), 'valet-tray');
  assert.equal(resolveDeskModelKind({ slug: 'stacking-espresso-duo', categorySlug: 'tableware' }), 'espresso-duo');
  assert.equal(resolveDeskModelKind({ slug: 'weighted-brass-pen-rest', categorySlug: 'desk-objects' }), 'pen-rest');
  assert.equal(resolveDeskModelKind({ slug: 'studio-heavy-canvas-tote', categorySlug: 'carry-soft' }), 'canvas-tote');
  assert.equal(resolveDeskModelKind({ slug: 'woven-ribbed-throw', categorySlug: 'carry-soft' }), 'woven-throw');
  // Unknown custom supplier items (even custom lamps) open in the real-photo easel frame
  assert.equal(resolveDeskModelKind({ slug: 'limited-print-01', name: 'Archival Print', categorySlug: 'art' }), 'gallery-frame');
  assert.equal(resolveDeskModelKind({ slug: 'wooden-lamp', name: 'Wooden Lamp', categorySlug: 'lighting' }), 'gallery-frame');
  // Fallback sculpted shape helper still identifies category for the manual Photo/3D toggle
  assert.equal(resolveSculptedModelKind({ slug: 'wooden-lamp', name: 'Wooden Lamp', categorySlug: 'lighting' }), 'arc-lamp');
  assert.equal(resolveSculptedModelKind({ slug: 'limited-print-01', name: 'Archival Print', categorySlug: 'art' }), 'gallery-frame');
});

test('DEFAULT_DESK_CATALOGUE includes all 8 KOVA store items', () => {
  assert.equal(DEFAULT_DESK_CATALOGUE.length, 8);
  for (const item of DEFAULT_DESK_CATALOGUE) {
    assert.equal(item.recommendedFinishId, findRecommendedFinishId(item.modelKind));
  }
});

test('free placement clamping, snapping, scale clamping, and open-slot selection work cleanly', () => {
  const clamped = clampPlacement(5, -5, false);
  assert.equal(clamped.x, DESK_BOUNDS.maxX);
  assert.equal(clamped.z, DESK_BOUNDS.minZ);

  const snapped = clampPlacement(0.11, -0.05, true);
  assert.equal(snapped.x, 0.08);
  assert.equal(snapped.z, -0.08);

  assert.equal(clampScale(0.2), SCALE_BOUNDS.min);
  assert.equal(clampScale(3.0), SCALE_BOUNDS.max);
  assert.equal(clampScale(1.12), 1.12);

  assert.equal(clampRotationDeg(-260), -180);
  assert.equal(clampRotationDeg(260), 180);
  assert.equal(clampRotationDeg(Number.NaN), 0);

  const first = findOpenDeskSlot([]);
  assert.deepEqual(first, { x: 0, z: 0 });
  const second = findOpenDeskSlot([first]);
  assert.ok(Math.hypot(second.x - first.x, second.z - first.z) >= 0.26);

  assert.equal(formatCoordCm(0.24), '+24 cm');
  assert.equal(formatCoordCm(-0.18), '-18 cm');
  assert.equal(formatCoordCm(0), '0 cm');
});

test('lamp detection and fallback lookups work reliably', () => {
  assert.equal(isLampModel('arc-lamp'), true);
  assert.equal(isLampModel('orb-lamp'), true);
  assert.equal(isLampModel('canvas-tote'), false);
  assert.equal(isLampModel('woven-throw'), false);
  assert.equal(isLampModel('gallery-frame'), false);
  assert.equal(getFinishById('does-not-exist').id, OBJECT_FINISHES[0].id);
  assert.equal(getDeskSurfaceById('missing').id, DESK_SURFACES[0].id);
});

test('mapProductsToDeskCatalogue includes ALL visible products (including custom art)', () => {
  const custom: Product[] = [
    {
      id: 42,
      categoryId: 9,
      categoryName: 'Editions',
      categorySlug: 'editions',
      name: 'Studio Ceramic Print',
      slug: 'studio-ceramic-print',
      sku: 'KV-ED-01',
      summary: 'Archival edition',
      description: '',
      priceMinor: 420000,
      currency: 'INR',
      stock: 4,
      images: ['/src/assets/images/hero_kova_collection_1795282144091.jpg'],
      materials: 'Cotton rag paper',
      dimensions: '30 × 40 cm',
      isVisible: true,
      isFeatured: false,
    },
  ];
  const mapped = mapProductsToDeskCatalogue(custom);
  assert.equal(mapped.length, 1);
  assert.equal(mapped[0].modelKind, 'gallery-frame');
  assert.equal(mapped[0].image, custom[0].images[0]);
});
