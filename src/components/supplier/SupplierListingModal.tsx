import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { formatCurrency } from '../../lib/commerce';
import { calculatePricingMetrics } from '../../lib/supplierWorkflow';
import type { Category, SupplierProduct } from '../../types/store';

interface SupplierListingModalProps {
  listing: SupplierProduct | null;
  categories: Pick<Category, 'id' | 'name' | 'slug'>[];
  saving: boolean;
  onClose: () => void;
  onSave: (payload: {
    id?: number;
    name: string;
    sku: string;
    categoryId: number | null;
    summary: string;
    description: string;
    costMinor: number;
    proposedPriceMinor: number;
    stock: number;
    moq: number;
    leadTimeDays: number;
    materials: string;
    dimensions: string;
    images: string[];
    submitNow: boolean;
  }) => Promise<void>;
}

const INPUT_CLASS =
  'w-full h-10 px-3 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/15 dark:border-white/15 text-sm text-[#171716] dark:text-[#F3F1EC] placeholder:text-[#7B766C] dark:placeholder:text-[#8E8A81] focus:outline-none focus:border-[#3B66F5] transition-colors';

export function SupplierListingModal({
  listing,
  categories,
  saving,
  onClose,
  onSave,
}: SupplierListingModalProps) {
  const isEditing = Boolean(listing);
  const isLiveOrApproved = listing?.status === 'approved' || listing?.status === 'listed';

  const [name, setName] = useState(listing?.name || '');
  const [sku, setSku] = useState(listing?.sku || '');
  const [categoryId, setCategoryId] = useState<string>(
    listing?.categoryId ? String(listing.categoryId) : ''
  );
  const [summary, setSummary] = useState(listing?.summary || '');
  const [description, setDescription] = useState(listing?.description || '');
  const [costRupees, setCostRupees] = useState(
    listing ? String((listing.costMinor / 100).toFixed(2)) : '1500.00'
  );
  const [proposedRupees, setProposedRupees] = useState(
    listing ? String((listing.proposedPriceMinor / 100).toFixed(2)) : '3200.00'
  );
  const [stock, setStock] = useState(String(listing?.stock ?? 20));
  const [moq, setMoq] = useState(String(listing?.moq ?? 5));
  const [leadTimeDays, setLeadTimeDays] = useState(String(listing?.leadTimeDays ?? 7));
  const [materials, setMaterials] = useState(listing?.materials || '');
  const [dimensions, setDimensions] = useState(listing?.dimensions || '');
  const [imageUrl, setImageUrl] = useState(listing?.images?.[0] || '');
  const [formError, setFormError] = useState<string | null>(null);

  const costMinor = Math.round((Number(costRupees) || 0) * 100);
  const proposedPriceMinor = Math.round((Number(proposedRupees) || 0) * 100);
  const metrics = useMemo(
    () => calculatePricingMetrics(costMinor, proposedPriceMinor, 15),
    [costMinor, proposedPriceMinor]
  );

  const handleAction = async (submitNow: boolean) => {
    setFormError(null);
    if (name.trim().length < 2) {
      setFormError('Product name must be at least 2 characters.');
      return;
    }
    if (sku.trim().length < 2) {
      setFormError('SKU must be at least 2 characters.');
      return;
    }
    if (costMinor < 100 || proposedPriceMinor < 100) {
      setFormError('Both unit cost and retail price must be at least ₹1.00.');
      return;
    }
    if (proposedPriceMinor < costMinor) {
      setFormError('Proposed retail price cannot be lower than wholesale cost.');
      return;
    }
    if (submitNow && summary.trim().length < 4) {
      setFormError('Please add a short summary before submitting for review.');
      return;
    }

    try {
      await onSave({
        id: listing?.id,
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        categoryId: categoryId ? Number(categoryId) : null,
        summary: summary.trim(),
        description: description.trim(),
        costMinor,
        proposedPriceMinor,
        stock: Math.max(0, Math.round(Number(stock) || 0)),
        moq: Math.max(1, Math.round(Number(moq) || 1)),
        leadTimeDays: Math.max(1, Math.round(Number(leadTimeDays) || 7)),
        materials: materials.trim(),
        dimensions: dimensions.trim(),
        images: imageUrl.trim() ? [imageUrl.trim()] : [],
        submitNow,
      });
    } catch (err: any) {
      setFormError(err.message || 'Unable to save listing.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-listing-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-sm bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/15 dark:border-white/15 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
              {isEditing ? `Editing ${listing?.sku}` : 'New Catalogue Submission'}
            </p>
            <h2
              id="supplier-listing-modal-title"
              className="font-display text-xl font-bold text-[#171716] dark:text-[#F3F1EC]"
            >
              {isEditing ? 'Update Product & Pricing' : 'Add Product to List'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-[3px] flex items-center justify-center text-[#5C5851] dark:text-[#A4A097] hover:bg-[#171716]/8 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {listing?.adminNote && (
            <div className="px-4 py-3 rounded-[3px] bg-[#FEF3C7] dark:bg-[#78350F]/30 border border-[#D97706]/30 text-xs text-[#92400E] dark:text-[#FCD34D]">
              <p className="font-semibold mb-0.5">Merchandising Feedback</p>
              <p>{listing.adminNote}</p>
            </div>
          )}

          {isLiveOrApproved && (
            <div className="px-4 py-2.5 rounded-[3px] bg-[#3B66F5]/10 border border-[#3B66F5]/25 text-xs text-[#1E3A8A] dark:text-[#BFDBFE]">
              Updating stock applies immediately to the live storefront. Changing wholesale cost or
              proposed retail price will route the SKU back to Pending Review.
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-[3px] bg-[#FEE2E2] dark:bg-[#7F1D1D]/35 border border-[#EF4444]/30 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                Product Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Turned Stone Table Lamp"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                Supplier SKU
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SUP-LMP-04"
                className={`${INPUT_CLASS} font-mono uppercase`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Select category…</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                Primary Image URL (Optional)
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
              Short Summary
            </label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="One-line overview for buyers and storefront card"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
              Detailed Specification
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Finish, craftsmanship details, packaging, and care instructions"
              className="w-full px-3 py-2.5 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/15 dark:border-white/15 text-sm text-[#171716] dark:text-[#F3F1EC] focus:outline-none focus:border-[#3B66F5]"
            />
          </div>

          {/* Pricing & Live Margin Preview */}
          <div className="p-4 rounded-[3px] bg-[#E6E1D8]/55 dark:bg-[#111114] border border-[#171716]/10 dark:border-white/10 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Wholesale Unit Cost (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={costRupees}
                  onChange={(e) => setCostRupees(e.target.value)}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Proposed Retail Price (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={proposedRupees}
                  onChange={(e) => setProposedRupees(e.target.value)}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#171716]/10 dark:border-white/10 text-xs">
              <div>
                <p className="text-[#6B675E] dark:text-[#9A968E]">Platform Fee (15%)</p>
                <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                  {formatCurrency(metrics.platformFeeMinor)}
                </p>
              </div>
              <div>
                <p className="text-[#6B675E] dark:text-[#9A968E]">Net Spread</p>
                <p
                  className={`mt-0.5 font-mono font-semibold tabular-nums ${
                    metrics.netSupplierMarginMinor < 0
                      ? 'text-[#DC2626] dark:text-[#F87171]'
                      : 'text-[#171716] dark:text-[#F3F1EC]'
                  }`}
                >
                  {formatCurrency(metrics.netSupplierMarginMinor)}
                </p>
              </div>
              <div>
                <p className="text-[#6B675E] dark:text-[#9A968E]">Margin %</p>
                <p
                  className={`mt-0.5 font-mono font-semibold tabular-nums ${
                    metrics.isHealthyMargin
                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                      : 'text-[#B45309] dark:text-[#FBBF24]'
                  }`}
                >
                  {metrics.marginPct.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-[#6B675E] dark:text-[#9A968E]">Markup %</p>
                <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                  {metrics.markupPct.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                Ready Stock
              </label>
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                MOQ
              </label>
              <input
                type="number"
                min="1"
                value={moq}
                onChange={(e) => setMoq(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                Lead Time (Days)
              </label>
              <input
                type="number"
                min="1"
                value={leadTimeDays}
                onChange={(e) => setLeadTimeDays(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                Materials
              </label>
              <input
                type="text"
                value={materials}
                onChange={(e) => setMaterials(e.target.value)}
                placeholder="e.g. Carved basalt, opal glass"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                Dimensions
              </label>
              <input
                type="text"
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                placeholder="e.g. Ø 18 cm × H 24 cm"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#171716]/10 dark:border-white/10 bg-[#ECE8E0] dark:bg-[#141417] flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-xs font-medium text-[#171716] dark:text-[#F3F1EC] hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
          >
            Cancel
          </button>
          {!isLiveOrApproved && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleAction(false)}
              className="h-9 px-4 rounded-[3px] border border-[#171716]/25 dark:border-white/25 bg-white dark:bg-[#1E1E22] text-xs font-semibold text-[#171716] dark:text-[#F3F1EC] hover:bg-[#F7F5F0] cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Draft'}
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            data-testid="supplier-modal-submit-review"
            onClick={() => handleAction(!isLiveOrApproved)}
            className="h-9 px-4 rounded-[3px] bg-[#3B66F5] hover:bg-[#2A53DC] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving
              ? 'Submitting…'
              : isLiveOrApproved
              ? 'Save Updates'
              : 'Submit for Listing Review'}
          </button>
        </div>
      </div>
    </div>
  );
}
