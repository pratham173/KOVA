import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatCurrency } from '../../lib/commerce';
import type { Category, Product } from '../../types/store';

const INPUT =
  'w-full h-9 px-3 rounded-[3px] bg-white/85 dark:bg-white/[0.05] border border-[#171716]/15 dark:border-white/15 text-xs text-[#171716] dark:text-[#F3F1EC] placeholder:text-[#7B766C] dark:placeholder:text-[#8E8A81] focus:outline-none focus:border-[#3B66F5] transition-colors font-sans';

const BTN_PRIMARY =
  'bg-[#171716] dark:bg-[#F3F1EC] text-[#FAF9F6] dark:text-[#141413] hover:bg-[#3B66F5] dark:hover:bg-[#3B66F5] dark:hover:text-white transition-colors';

interface AdminCatalogSectionProps {
  mode: 'products' | 'categories';
  products: Product[];
  categories: Category[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function AdminCatalogSection({
  mode,
  products,
  categories,
  onRefresh,
  onNotify,
}: AdminCatalogSectionProps) {
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [savingProd, setSavingProd] = useState(false);
  const [prodError, setProdError] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState({
    id: null as number | null,
    name: '',
    sku: '',
    categoryId: '',
    summary: '',
    description: '',
    priceRupees: '0.00',
    stock: '0',
    materials: '',
    dimensions: '',
    imageUrl: '',
    isVisible: true,
    isFeatured: false,
  });

  const [catForm, setCatForm] = useState({
    id: null as number | null,
    name: '',
    description: '',
    sortOrder: '0',
  });
  const [savingCat, setSavingCat] = useState(false);

  const openNewProduct = () => {
    setProdError(null);
    setProdForm({
      id: null,
      name: '',
      sku: '',
      categoryId: categories[0] ? String(categories[0].id) : '',
      summary: '',
      description: '',
      priceRupees: '2500.00',
      stock: '10',
      materials: '',
      dimensions: '',
      imageUrl: '',
      isVisible: true,
      isFeatured: false,
    });
    setProdModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setProdError(null);
    setProdForm({
      id: p.id,
      name: p.name,
      sku: p.sku,
      categoryId: p.categoryId ? String(p.categoryId) : '',
      summary: p.summary,
      description: p.description,
      priceRupees: (p.priceMinor / 100).toFixed(2),
      stock: String(p.stock),
      materials: p.materials,
      dimensions: p.dimensions,
      imageUrl: p.images[0] || '',
      isVisible: p.isVisible,
      isFeatured: p.isFeatured,
    });
    setProdModalOpen(true);
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProdError(null);
    setSavingProd(true);
    try {
      const payload = {
        name: prodForm.name.trim(),
        sku: prodForm.sku.trim().toUpperCase(),
        categoryId: prodForm.categoryId ? Number(prodForm.categoryId) : null,
        summary: prodForm.summary.trim(),
        description: prodForm.description.trim(),
        priceMinor: Math.max(100, Math.round((Number(prodForm.priceRupees) || 0) * 100)),
        stock: Math.max(0, Math.round(Number(prodForm.stock) || 0)),
        materials: prodForm.materials.trim(),
        dimensions: prodForm.dimensions.trim(),
        images: prodForm.imageUrl.trim() ? [prodForm.imageUrl.trim()] : [],
        isVisible: prodForm.isVisible,
        isFeatured: prodForm.isFeatured,
      };
      if (prodForm.id) {
        await apiFetch(`/api/admin/products/${prodForm.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        onNotify('Product updated.', 'success');
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('Product created and live on storefront.', 'success');
      }
      setProdModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      const msg = err.message || 'Unable to save product.';
      setProdError(msg);
      onNotify(msg, 'error');
    } finally {
      setSavingProd(false);
    }
  };

  const toggleProductVisibility = async (p: Product) => {
    try {
      await apiFetch(`/api/admin/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isVisible: !p.isVisible }),
      });
      await onRefresh();
      onNotify(`${p.sku} ${!p.isVisible ? 'published' : 'hidden'}.`);
    } catch (err: any) {
      onNotify(err.message || 'Unable to toggle visibility.', 'error');
    }
  };

  const deleteProduct = async (id: number) => {
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      onNotify('Product deleted.');
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'Unable to delete product.', 'error');
    }
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      const payload = {
        name: catForm.name.trim(),
        description: catForm.description.trim(),
        sortOrder: Math.max(0, Math.round(Number(catForm.sortOrder) || 0)),
      };
      if (catForm.id) {
        await apiFetch(`/api/admin/categories/${catForm.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        onNotify('Category updated.', 'success');
      } else {
        await apiFetch('/api/admin/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('Category created.', 'success');
      }
      setCatForm({ id: null, name: '', description: '', sortOrder: '0' });
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'Unable to save category.', 'error');
    } finally {
      setSavingCat(false);
    }
  };

  const deleteCategory = async (id: number) => {
    try {
      await apiFetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
      onNotify('Category removed.');
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'Unable to delete category.', 'error');
    }
  };

  if (mode === 'categories') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5">
        <div className="rounded-sm glass-surface overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.035] dark:bg-white/[0.035] text-[10px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                <th className="py-2.5 px-4 font-medium">Order</th>
                <th className="py-2.5 px-3 font-medium">Name / Slug</th>
                <th className="py-2.5 px-3 font-medium text-right">Products</th>
                <th className="py-2.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
              {categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-[#171716]/[0.03] dark:hover:bg-white/[0.03]">
                  <td className="py-3 px-4 font-mono tabular-nums text-[#6B675E] dark:text-[#9A968E]">
                    {cat.sortOrder}
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-medium text-[#171716] dark:text-[#F3F1EC]">{cat.name}</p>
                    <p className="font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                      {cat.slug}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                    {cat.productCount}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        setCatForm({
                          id: cat.id,
                          name: cat.name,
                          description: cat.description,
                          sortOrder: String(cat.sortOrder),
                        })
                      }
                      className="h-7 px-2.5 mr-1.5 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-[11px] text-[#5C5851] dark:text-[#A4A097] hover:text-[#171716] dark:hover:text-[#F3F1EC] hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCategory(cat.id)}
                      aria-label={`Delete ${cat.name}`}
                      className="h-7 w-7 rounded-[3px] border border-[#171716]/15 dark:border-white/15 inline-flex items-center justify-center text-[#6B675E] dark:text-[#9A968E] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={saveCategory}
          className="rounded-sm glass-surface p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-display font-semibold tracking-tight text-[#171716] dark:text-[#F3F1EC]">
              {catForm.id ? 'Edit Category' : 'New Category'}
            </h3>
            {catForm.id && (
              <button
                type="button"
                onClick={() => setCatForm({ id: null, name: '', description: '', sortOrder: '0' })}
                className="text-[11px] text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC] cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
          <div>
            <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">Name</label>
            <input
              type="text"
              required
              value={catForm.name}
              onChange={(e) => setCatForm((c) => ({ ...c, name: e.target.value }))}
              className={INPUT}
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={catForm.description}
              onChange={(e) => setCatForm((c) => ({ ...c, description: e.target.value }))}
              className="w-full px-3 py-2 rounded-[3px] bg-white/85 dark:bg-white/[0.05] border border-[#171716]/15 dark:border-white/15 text-xs text-[#171716] dark:text-[#F3F1EC] focus:outline-none focus:border-[#3B66F5] transition-colors"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
              Sort Order
            </label>
            <input
              type="number"
              min="0"
              value={catForm.sortOrder}
              onChange={(e) => setCatForm((c) => ({ ...c, sortOrder: e.target.value }))}
              className={`${INPUT} font-mono tabular-nums`}
            />
          </div>
          <button
            type="submit"
            disabled={savingCat}
            className={`w-full h-9 rounded-[3px] text-xs font-semibold cursor-pointer disabled:opacity-50 ${BTN_PRIMARY}`}
          >
            {savingCat ? 'Saving…' : catForm.id ? 'Update Category' : 'Create Category'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-mono text-[#6B675E] dark:text-[#9A968E]">
          {products.length} catalogue SKUs
        </p>
        <button
          type="button"
          onClick={openNewProduct}
          className={`h-8 px-3 rounded-[3px] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${BTN_PRIMARY}`}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Product</span>
        </button>
      </div>

      <div className="rounded-sm glass-surface overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.035] dark:bg-white/[0.035] text-[10px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
              <th className="py-2.5 px-4 font-medium">Product / SKU</th>
              <th className="py-2.5 px-3 font-medium">Category</th>
              <th className="py-2.5 px-3 font-medium text-right">Price</th>
              <th className="py-2.5 px-3 font-medium text-right">Stock</th>
              <th className="py-2.5 px-3 font-medium">Visibility</th>
              <th className="py-2.5 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-[#171716]/[0.03] dark:hover:bg-white/[0.03]">
                <td className="py-3 px-4">
                  <p className="font-medium text-[#171716] dark:text-[#F3F1EC]">{p.name}</p>
                  <p className="font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                    {p.sku}
                    {p.isFeatured ? ' · Featured' : ''}
                  </p>
                </td>
                <td className="py-3 px-3 text-[#5C5851] dark:text-[#A4A097]">
                  {p.categoryName || '—'}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                  {formatCurrency(p.priceMinor)}
                </td>
                <td
                  className={`py-3 px-3 text-right font-mono tabular-nums ${
                    p.stock <= 5
                      ? 'text-[#DC2626] dark:text-[#F87171]'
                      : 'text-[#5C5851] dark:text-[#A4A097]'
                  }`}
                >
                  {p.stock}
                </td>
                <td className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => toggleProductVisibility(p)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#171716] dark:text-[#F3F1EC] cursor-pointer hover:underline"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        p.isVisible ? 'bg-[#22C55E]' : 'bg-[#6B675E]'
                      }`}
                    />
                    <span>{p.isVisible ? 'LIVE' : 'HIDDEN'}</span>
                  </button>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openEditProduct(p)}
                    className="h-7 px-2.5 mr-1.5 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-[11px] text-[#5C5851] dark:text-[#A4A097] inline-flex items-center gap-1 hover:text-[#171716] dark:hover:text-[#F3F1EC] hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProduct(p.id)}
                    aria-label={`Delete ${p.sku}`}
                    className="h-7 w-7 rounded-[3px] border border-[#171716]/15 dark:border-white/15 inline-flex items-center justify-center text-[#6B675E] dark:text-[#9A968E] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {prodModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 dark:bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={saveProduct}
            className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-sm bg-[#F7F5F0]/96 dark:bg-[#17171A]/96 backdrop-blur-xl border border-[#171716]/12 dark:border-white/15 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#171716] dark:text-[#F3F1EC]">
                {prodForm.id ? 'Edit Storefront SKU' : 'Create Storefront SKU'}
              </h3>
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                className="text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
              {prodError && (
                <div className="rounded-[3px] border border-[#DC2626]/30 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                  {prodError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
                    Name
                  </label>
                  <input
                    required
                    value={prodForm.name}
                    onChange={(e) => setProdForm((f) => ({ ...f, name: e.target.value }))}
                    className={INPUT}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
                    SKU
                  </label>
                  <input
                    required
                    value={prodForm.sku}
                    onChange={(e) => setProdForm((f) => ({ ...f, sku: e.target.value }))}
                    className={`${INPUT} font-mono uppercase`}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
                    Category
                  </label>
                  <select
                    value={prodForm.categoryId}
                    onChange={(e) => setProdForm((f) => ({ ...f, categoryId: e.target.value }))}
                    className={INPUT}
                  >
                    <option value="">None</option>
                    {categories.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={prodForm.priceRupees}
                    onChange={(e) => setProdForm((f) => ({ ...f, priceRupees: e.target.value }))}
                    className={`${INPUT} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
                    Stock
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={prodForm.stock}
                    onChange={(e) => setProdForm((f) => ({ ...f, stock: e.target.value }))}
                    className={`${INPUT} font-mono tabular-nums`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Summary
                </label>
                <input
                  required
                  value={prodForm.summary}
                  onChange={(e) => setProdForm((f) => ({ ...f, summary: e.target.value }))}
                  className={INPUT}
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={prodForm.description}
                  onChange={(e) => setProdForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-[3px] bg-white/85 dark:bg-white/[0.05] border border-[#171716]/15 dark:border-white/15 text-xs text-[#171716] dark:text-[#F3F1EC] focus:outline-none focus:border-[#3B66F5] transition-colors"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Image URL
                </label>
                <input
                  value={prodForm.imageUrl}
                  onChange={(e) => setProdForm((f) => ({ ...f, imageUrl: e.target.value }))}
                  className={INPUT}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
                    Materials
                  </label>
                  <input
                    value={prodForm.materials}
                    onChange={(e) => setProdForm((f) => ({ ...f, materials: e.target.value }))}
                    className={INPUT}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#5C5851] dark:text-[#A4A097] mb-1">
                    Dimensions
                  </label>
                  <input
                    value={prodForm.dimensions}
                    onChange={(e) => setProdForm((f) => ({ ...f, dimensions: e.target.value }))}
                    className={INPUT}
                  />
                </div>
              </div>
              <div className="flex items-center gap-6 pt-1 text-xs text-[#5C5851] dark:text-[#A4A097]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.isVisible}
                    onChange={(e) => setProdForm((f) => ({ ...f, isVisible: e.target.checked }))}
                  />
                  <span>Visible on Storefront</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.isFeatured}
                    onChange={(e) => setProdForm((f) => ({ ...f, isFeatured: e.target.checked }))}
                  />
                  <span>Featured</span>
                </label>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.03] dark:bg-white/[0.03] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                className="h-8 px-3 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-xs text-[#5C5851] dark:text-[#A4A097] hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProd}
                className={`h-8 px-4 rounded-[3px] text-xs font-semibold cursor-pointer disabled:opacity-50 ${BTN_PRIMARY}`}
              >
                {savingProd ? 'Saving…' : 'Save SKU'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
