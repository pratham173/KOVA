export type ListingStatus =
  | 'draft'
  | 'pending_review'
  | 'changes_requested'
  | 'approved'
  | 'listed'
  | 'rejected';

export const LISTING_STATUS_ORDER: readonly ListingStatus[] = [
  'draft',
  'pending_review',
  'changes_requested',
  'approved',
  'listed',
  'rejected',
];

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  draft: 'Draft',
  pending_review: 'Pending Review',
  changes_requested: 'Changes Requested',
  approved: 'Approved',
  listed: 'Listed Live',
  rejected: 'Rejected',
};

export const DEFAULT_PLATFORM_FEE_PCT = 15;

export function isValidListingStatus(value: string): value is ListingStatus {
  return (LISTING_STATUS_ORDER as readonly string[]).includes(value);
}

export function canSupplierEditListing(status: string): boolean {
  return status === 'draft' || status === 'changes_requested' || status === 'approved' || status === 'listed';
}

export function canSupplierSubmitListing(status: string): boolean {
  return status === 'draft' || status === 'changes_requested';
}

export function canSupplierDeleteListing(status: string): boolean {
  return status === 'draft' || status === 'rejected';
}

export interface PricingMetrics {
  costMinor: number;
  retailMinor: number;
  platformFeePct: number;
  platformFeeMinor: number;
  netSupplierMarginMinor: number;
  marginPct: number;
  markupPct: number;
  isHealthyMargin: boolean;
}

export function calculatePricingMetrics(
  costMinor: number,
  retailMinor: number,
  platformFeePct = DEFAULT_PLATFORM_FEE_PCT
): PricingMetrics {
  const safeCost = Math.max(0, Math.round(Number.isFinite(costMinor) ? costMinor : 0));
  const safeRetail = Math.max(0, Math.round(Number.isFinite(retailMinor) ? retailMinor : 0));
  const safeFeePct = Math.min(90, Math.max(0, Number.isFinite(platformFeePct) ? platformFeePct : DEFAULT_PLATFORM_FEE_PCT));

  const platformFeeMinor = Math.round((safeRetail * safeFeePct) / 100);
  const netSupplierMarginMinor = safeRetail - platformFeeMinor - safeCost;
  const marginPct =
    safeRetail > 0 ? Math.round((netSupplierMarginMinor / safeRetail) * 1000) / 10 : 0;
  const markupPct =
    safeCost > 0 ? Math.round(((safeRetail - safeCost) / safeCost) * 1000) / 10 : 0;

  return {
    costMinor: safeCost,
    retailMinor: safeRetail,
    platformFeePct: safeFeePct,
    platformFeeMinor,
    netSupplierMarginMinor,
    marginPct,
    markupPct,
    isHealthyMargin: netSupplierMarginMinor > 0 && marginPct >= 10,
  };
}

export type AdminReviewAction = 'approve' | 'request_changes' | 'reject' | 'list_to_store';

export interface AdminReviewResolution {
  nextStatus: ListingStatus;
  shouldPublishToStore: boolean;
}

export function resolveAdminReviewAction(action: AdminReviewAction): AdminReviewResolution {
  switch (action) {
    case 'approve':
      return { nextStatus: 'approved', shouldPublishToStore: false };
    case 'list_to_store':
      return { nextStatus: 'listed', shouldPublishToStore: true };
    case 'request_changes':
      return { nextStatus: 'changes_requested', shouldPublishToStore: false };
    case 'reject':
      return { nextStatus: 'rejected', shouldPublishToStore: false };
  }
}

export interface SubmissionReadinessInput {
  name: string;
  sku: string;
  summary: string;
  costMinor: number;
  proposedPriceMinor: number;
  stock: number;
}

export function validateListingReadiness(input: SubmissionReadinessInput): string[] {
  const issues: string[] = [];
  if (input.name.trim().length < 2) {
    issues.push('Product name must be at least 2 characters.');
  }
  if (input.sku.trim().length < 2) {
    issues.push('SKU must be at least 2 characters.');
  }
  if (input.summary.trim().length < 4) {
    issues.push('Add a short product summary before submitting for review.');
  }
  if (!Number.isFinite(input.costMinor) || input.costMinor < 100) {
    issues.push('Wholesale unit cost must be at least ₹1.00.');
  }
  if (!Number.isFinite(input.proposedPriceMinor) || input.proposedPriceMinor < 100) {
    issues.push('Proposed retail price must be at least ₹1.00.');
  }
  if (input.proposedPriceMinor < input.costMinor) {
    issues.push('Proposed retail price cannot be lower than wholesale cost.');
  }
  if (!Number.isFinite(input.stock) || input.stock < 0) {
    issues.push('Stock quantity cannot be negative.');
  }
  return issues;
}

export function escapeCsvCell(raw: unknown): string {
  const str = String(raw ?? '');
  const trimmedStart = str.trimStart();
  // Neutralize spreadsheet formula injection vectors (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(trimmedStart) ? `'${str}` : str;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}
