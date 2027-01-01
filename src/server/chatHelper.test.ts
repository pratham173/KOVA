import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCatalogContext,
  buildInteractionInput,
  buildStudioSystemInstruction,
  extractRecommendedProducts,
  formatMinorInr,
  sanitizeChatError,
  type ChatCatalogCategory,
  type ChatCatalogProduct,
} from './chatHelper';

const SAMPLE_CATEGORIES: ChatCatalogCategory[] = [
  { id: 1, name: 'Lighting', slug: 'lighting', description: 'Architectural lamps' },
  { id: 2, name: 'Desk Objects', slug: 'desk-objects', description: 'Workspace tools' },
];

const SAMPLE_PRODUCTS: ChatCatalogProduct[] = [
  {
    id: 1,
    categoryId: 1,
    categoryName: 'Lighting',
    categorySlug: 'lighting',
    name: 'Arc Desk Lamp',
    slug: 'arc-desk-lamp',
    sku: 'KV-LGT-01',
    summary: 'Spun-aluminum matte dome shade.',
    description: 'Task lamp for calm desks.',
    priceMinor: 640000,
    currency: 'INR',
    stock: 12,
    images: ['/assets/lamp.jpg'],
    materials: 'Aluminum, powder-coated steel',
    dimensions: '38 × 18 cm',
    isFeatured: true,
  },
  {
    id: 2,
    categoryId: 2,
    categoryName: 'Desk Objects',
    categorySlug: 'desk-objects',
    name: 'Monolith Valet Tray',
    slug: 'monolith-valet-tray',
    sku: 'KV-DSK-02',
    summary: 'Carved travertine catch-all tray.',
    description: 'Keeps keys and pens tidy.',
    priceMinor: 245050,
    currency: 'INR',
    stock: 0,
    images: ['/assets/tray.jpg'],
    materials: 'Honed travertine',
    dimensions: '22 × 12 cm',
    isFeatured: false,
  },
];

test('formatMinorInr formats whole and fractional paise amounts cleanly', () => {
  assert.equal(formatMinorInr(640000), '₹6,400');
  assert.equal(formatMinorInr(245050), '₹2,450.50');
});

test('buildCatalogContext includes products, prices, materials, and out-of-stock status', () => {
  const ctx = buildCatalogContext(SAMPLE_PRODUCTS, SAMPLE_CATEGORIES);
  assert.match(ctx, /Lighting \(slug: lighting\)/);
  assert.match(ctx, /Arc Desk Lamp \[Featured\]/);
  assert.match(ctx, /₹6,400/);
  assert.match(ctx, /12 in stock/);
  assert.match(ctx, /Monolith Valet Tray/);
  assert.match(ctx, /Out of stock/);
});

test('buildStudioSystemInstruction forbids disclosing admin routes and embeds catalogue', () => {
  const prompt = buildStudioSystemInstruction(
    buildCatalogContext(SAMPLE_PRODUCTS, SAMPLE_CATEGORIES)
  );
  assert.match(prompt, /NEVER mention, hint at, or disclose any admin portal URL/i);
  assert.match(prompt, /Supplier Portal/);
  assert.match(prompt, /Arc Desk Lamp/);
  assert.match(prompt, /desk setup/i);
});

test('buildInteractionInput caps history to last 12 turns and maps roles accurately', () => {
  const history = Array.from({ length: 16 }, (_, idx) => ({
    role: idx % 2 === 0 ? ('user' as const) : ('assistant' as const),
    content: `Turn ${idx}`,
  }));
  const steps = buildInteractionInput(history, 'Latest question');
  assert.equal(steps.length, 13);
  assert.equal(steps[0].type, 'user_input');
  assert.equal(steps[0].content[0].text, 'Turn 4');
  assert.equal(steps[1].type, 'model_output');
  assert.equal(steps[1].content[0].text, 'Turn 5');
  assert.equal(steps[12].type, 'user_input');
  assert.equal(steps[12].content[0].text, 'Latest question');
});

test('extractRecommendedProducts orders matches by mention position and deduplicates', () => {
  const reply =
    'Pair the Monolith Valet Tray with our Arc Desk Lamp (slug arc-desk-lamp) for a clean desk.';
  const cards = extractRecommendedProducts(reply, SAMPLE_PRODUCTS);
  assert.equal(cards.length, 2);
  assert.equal(cards[0].slug, 'monolith-valet-tray');
  assert.equal(cards[1].slug, 'arc-desk-lamp');
  assert.equal(cards[1].image, '/assets/lamp.jpg');
});

test('sanitizeChatError maps auth and quota errors to helpful responses without leaking raw traces', () => {
  const authErr = sanitizeChatError({ status: 403, message: 'PERMISSION_DENIED secret leak' });
  assert.equal(authErr.status, 503);
  assert.doesNotMatch(authErr.message, /secret leak/);

  const quotaErr = sanitizeChatError({ status: 429, message: 'RESOURCE_EXHAUSTED' });
  assert.equal(quotaErr.status, 429);

  const genericErr = sanitizeChatError(new Error('network blip'));
  assert.equal(genericErr.status, 502);
});
