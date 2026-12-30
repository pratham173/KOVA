import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCsvDocument,
  calculatePricingMetrics,
  canSupplierDeleteListing,
  canSupplierEditListing,
  canSupplierSubmitListing,
  escapeCsvCell,
  isValidListingStatus,
  resolveAdminReviewAction,
  validateListingReadiness,
} from './supplierWorkflow.ts';

test('calculatePricingMetrics computes platform fee, net margin, and markup accurately', () => {
  // Cost ₹2,000, Retail ₹4,000, 15% platform fee = ₹600 -> net margin ₹1,400 (35%)
  const metrics = calculatePricingMetrics(200000, 400000, 15);
  assert.equal(metrics.platformFeeMinor, 60000);
  assert.equal(metrics.netSupplierMarginMinor, 140000);
  assert.equal(metrics.marginPct, 35);
  assert.equal(metrics.markupPct, 100);
  assert.equal(metrics.isHealthyMargin, true);
});

test('calculatePricingMetrics flags thin or negative margins safely', () => {
  const thin = calculatePricingMetrics(330000, 400000, 15);
  assert.equal(thin.platformFeeMinor, 60000);
  assert.equal(thin.netSupplierMarginMinor, 10000);
  assert.equal(thin.marginPct, 2.5);
  assert.equal(thin.isHealthyMargin, false);

  const zeroRetail = calculatePricingMetrics(100000, 0, 15);
  assert.equal(zeroRetail.marginPct, 0);
  assert.equal(zeroRetail.isHealthyMargin, false);
});

test('supplier workflow guards allow expected edit, submit, and delete actions', () => {
  assert.equal(canSupplierSubmitListing('draft'), true);
  assert.equal(canSupplierSubmitListing('changes_requested'), true);
  assert.equal(canSupplierSubmitListing('pending_review'), false);
  assert.equal(canSupplierSubmitListing('listed'), false);

  assert.equal(canSupplierDeleteListing('draft'), true);
  assert.equal(canSupplierDeleteListing('rejected'), true);
  assert.equal(canSupplierDeleteListing('pending_review'), false);
  assert.equal(canSupplierDeleteListing('listed'), false);

  assert.equal(canSupplierEditListing('draft'), true);
  assert.equal(canSupplierEditListing('changes_requested'), true);
  assert.equal(canSupplierEditListing('rejected'), false);
  assert.equal(canSupplierEditListing('pending_review'), false);
});

test('resolveAdminReviewAction maps every decision cleanly', () => {
  assert.deepEqual(resolveAdminReviewAction('approve'), {
    nextStatus: 'approved',
    shouldPublishToStore: false,
  });
  assert.deepEqual(resolveAdminReviewAction('list_to_store'), {
    nextStatus: 'listed',
    shouldPublishToStore: true,
  });
  assert.deepEqual(resolveAdminReviewAction('request_changes'), {
    nextStatus: 'changes_requested',
    shouldPublishToStore: false,
  });
  assert.deepEqual(resolveAdminReviewAction('reject'), {
    nextStatus: 'rejected',
    shouldPublishToStore: false,
  });
});

test('isValidListingStatus accepts only known pipeline states', () => {
  assert.equal(isValidListingStatus('pending_review'), true);
  assert.equal(isValidListingStatus('listed'), true);
  assert.equal(isValidListingStatus('published_unknown'), false);
});

test('validateListingReadiness catches missing details and inverted pricing', () => {
  const issues = validateListingReadiness({
    name: 'A',
    sku: 'X',
    summary: 'Hi',
    costMinor: 500000,
    proposedPriceMinor: 300000,
    stock: -2,
  });
  assert.equal(issues.length, 5);

  const ok = validateListingReadiness({
    name: 'Fluted Lamp',
    sku: 'SUP-LMP-01',
    summary: 'Brushed steel bedside lamp with linen shade.',
    costMinor: 180000,
    proposedPriceMinor: 390000,
    stock: 25,
  });
  assert.deepEqual(ok, []);
});

test('escapeCsvCell and buildCsvDocument neutralize formula injection and quote safely', () => {
  assert.equal(escapeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(escapeCsvCell('+123'), '"\'+123"');
  assert.equal(escapeCsvCell('Brass, Solid'), '"Brass, Solid"');
  const csv = buildCsvDocument(['SKU', 'Name'], [['KV-1', 'Arc Lamp']]);
  assert.equal(csv, '"SKU","Name"\r\n"KV-1","Arc Lamp"');
});
