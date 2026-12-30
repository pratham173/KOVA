import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  ClipboardList,
  Download,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Plus,
  Search,
  Send,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { formatCurrency } from '../lib/commerce';
import {
  LISTING_STATUS_LABELS,
  buildCsvDocument,
  calculatePricingMetrics,
  canSupplierDeleteListing,
  canSupplierEditListing,
  canSupplierSubmitListing,
  type ListingStatus,
} from '../lib/supplierWorkflow';
import { KovaStepMark } from './Navbar';
import { SupplierListingModal } from './supplier/SupplierListingModal';
import type {
  Category,
  SupplierDemandRow,
  SupplierOverviewStats,
  SupplierProduct,
  SupplierProfile,
} from '../types/store';

type SupplierTab = 'overview' | 'listings' | 'pricing' | 'demand' | 'profile';

const STATUS_DOT_CLASS: Record<string, string> = {
  draft: 'bg-[#8E8A81]',
  pending_review: 'bg-[#D97706]',
  changes_requested: 'bg-[#EA580C]',
  approved: 'bg-[#2563EB]',
  listed: 'bg-[#16A34A]',
  rejected: 'bg-[#DC2626]',
};

const NAV_ITEMS: { id: SupplierTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'listings', label: 'Products to List', icon: ClipboardList },
  { id: 'pricing', label: 'Pricing & Margins', icon: IndianRupee },
  { id: 'demand', label: 'Demand & Stock', icon: Package },
  { id: 'profile', label: 'Studio Profile', icon: Building2 },
];

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SupplierPortalView() {
  const { user, authReady, navigate, theme, toggleTheme, logout, showToast } = useStore();

  const [tab, setTab] = useState<SupplierTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profile, setProfile] = useState<SupplierProfile | null>(null);
  const [stats, setStats] = useState<SupplierOverviewStats | null>(null);
  const [products, setProducts] = useState<SupplierProduct[]>([]);
  const [categories, setCategories] = useState<Pick<Category, 'id' | 'name' | 'slug'>[]>([]);
  const [demandRows, setDemandRows] = useState<SupplierDemandRow[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [marginFilter, setMarginFilter] = useState<'all' | 'healthy' | 'thin'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<SupplierProduct | null>(null);
  const [savingListing, setSavingListing] = useState(false);

  const [profileDraft, setProfileDraft] = useState({
    companyName: '',
    contactName: '',
    phone: '',
    gstNumber: '',
    warehouseCity: '',
    payoutNote: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const previousStatusRef = useRef<Map<number, string> | null>(null);

  const loadWorkspace = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = Boolean(opts?.silent);
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const [overviewRes, profileRes, productsRes, categoriesRes, ordersRes] = await Promise.all([
          apiFetch<{ stats: SupplierOverviewStats }>('/api/supplier/overview'),
          apiFetch<{ supplier: SupplierProfile }>('/api/supplier/profile'),
          apiFetch<{ products: SupplierProduct[] }>('/api/supplier/products'),
          apiFetch<{ categories: Pick<Category, 'id' | 'name' | 'slug'>[] }>(
            '/api/supplier/categories'
          ),
          apiFetch<{ rows: SupplierDemandRow[] }>('/api/supplier/orders'),
        ]);
        setStats(overviewRes.stats);
        setProfile(profileRes.supplier);
        if (!silent) {
          setProfileDraft({
            companyName: profileRes.supplier.companyName || '',
            contactName: profileRes.supplier.contactName || '',
            phone: profileRes.supplier.phone || '',
            gstNumber: profileRes.supplier.gstNumber || '',
            warehouseCity: profileRes.supplier.warehouseCity || '',
            payoutNote: profileRes.supplier.payoutNote || '',
          });
        }

        // Notify supplier immediately when an admin approves/lists/reviews a product
        const prevMap = previousStatusRef.current;
        if (prevMap) {
          for (const item of productsRes.products) {
            const prevStatus = prevMap.get(item.id);
            if (prevStatus && prevStatus !== item.status) {
              if (item.status === 'listed') {
                showToast(`${item.sku} has been approved and listed live!`, 'success');
              } else if (item.status === 'approved') {
                showToast(`${item.sku} has been approved.`, 'success');
              } else if (item.status === 'changes_requested') {
                showToast(`${item.sku} needs revisions — check feedback note.`, 'error');
              } else if (item.status === 'rejected') {
                showToast(`${item.sku} was rejected by merchandising.`, 'error');
              }
            }
          }
        }
        previousStatusRef.current = new Map(
          productsRes.products.map((item) => [item.id, item.status])
        );

        setProducts(productsRes.products);
        setCategories(categoriesRes.categories);
        setDemandRows(ordersRes.rows);
      } catch (err: any) {
        if (!silent) {
          setError(err.message || 'Unable to load supplier workspace.');
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!authReady) return;
    if (!user || user.role !== 'supplier') {
      navigate('/supplier/login', { replace: true });
      return;
    }
    loadWorkspace();

    const syncSilently = () => {
      if (document.visibilityState === 'visible') {
        loadWorkspace({ silent: true });
      }
    };
    const interval = window.setInterval(syncSilently, 3000);
    window.addEventListener('focus', syncSilently);
    document.addEventListener('visibilitychange', syncSilently);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncSilently);
      document.removeEventListener('visibilitychange', syncSilently);
    };
  }, [authReady, loadWorkspace, navigate, user]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.sku.toLowerCase().includes(q) &&
        !(item.categoryName || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, searchQuery, statusFilter]);

  const pricingRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .map((item) => {
        const activeRetail = item.approvedPriceMinor ?? item.proposedPriceMinor;
        const metrics = calculatePricingMetrics(item.costMinor, activeRetail, 15);
        return { item, activeRetail, metrics };
      })
      .filter(({ item, metrics }) => {
        if (marginFilter === 'healthy' && !metrics.isHealthyMargin) return false;
        if (marginFilter === 'thin' && metrics.isHealthyMargin) return false;
        if (q && !item.name.toLowerCase().includes(q) && !item.sku.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
  }, [products, searchQuery, marginFilter]);

  const actionQueue = useMemo(
    () =>
      products.filter(
        (p) =>
          p.status === 'changes_requested' ||
          p.status === 'draft' ||
          (p.stock <= 10 && p.status !== 'rejected')
      ),
    [products]
  );

  const handleSaveListing = async (payload: {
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
  }) => {
    setSavingListing(true);
    try {
      if (payload.id) {
        await apiFetch(`/api/supplier/products/${payload.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast(
          payload.submitNow ? 'Listing updated and submitted for review.' : 'Listing updated.',
          'success'
        );
      } else {
        await apiFetch('/api/supplier/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast(
          payload.submitNow
            ? 'Submitted for merchandising review.'
            : 'Saved to listing drafts.',
          'success'
        );
      }
      setModalOpen(false);
      setEditingListing(null);
      await loadWorkspace();
    } finally {
      setSavingListing(false);
    }
  };

  const handleSubmitDraft = async (item: SupplierProduct) => {
    try {
      await apiFetch(`/api/supplier/products/${item.id}/submit`, { method: 'POST' });
      showToast(`${item.sku} submitted for review.`, 'success');
      await loadWorkspace();
    } catch (err: any) {
      showToast(err.message || 'Unable to submit listing.', 'error');
    }
  };

  const handleDeleteListing = async (item: SupplierProduct) => {
    try {
      await apiFetch(`/api/supplier/products/${item.id}`, { method: 'DELETE' });
      showToast(`${item.sku} removed.`);
      await loadWorkspace();
    } catch (err: any) {
      showToast(err.message || 'Unable to delete listing.', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ supplier: SupplierProfile }>('/api/supplier/profile', {
        method: 'PATCH',
        body: JSON.stringify(profileDraft),
      });
      setProfile(res.supplier);
      showToast('Supplier profile saved.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleExportCsv = () => {
    const csv = buildCsvDocument(
      [
        'SKU',
        'Product Name',
        'Category',
        'Status',
        'Cost (INR)',
        'Proposed Retail (INR)',
        'Approved Retail (INR)',
        'Margin %',
        'Stock',
        'MOQ',
        'Lead Time (Days)',
        'Units Sold',
      ],
      products.map((p) => {
        const retail = p.approvedPriceMinor ?? p.proposedPriceMinor;
        const m = calculatePricingMetrics(p.costMinor, retail, 15);
        return [
          p.sku,
          p.name,
          p.categoryName || 'Unassigned',
          LISTING_STATUS_LABELS[p.status as ListingStatus] || p.status,
          (p.costMinor / 100).toFixed(2),
          (p.proposedPriceMinor / 100).toFixed(2),
          p.approvedPriceMinor ? (p.approvedPriceMinor / 100).toFixed(2) : '',
          m.marginPct.toFixed(1),
          p.stock,
          p.moq,
          p.leadTimeDays,
          p.unitsSold || 0,
        ];
      })
    );
    downloadCsv('kova-supplier-listings.csv', csv);
    showToast('Exported listings CSV.');
  };

  if (!authReady || !user || user.role !== 'supplier') {
    return (
      <div className="min-h-screen bg-[#E6E1D8] dark:bg-[#0E0E10] flex items-center justify-center">
        <div className="h-6 w-32 bg-black/10 dark:bg-white/10 animate-pulse rounded-[3px]" />
      </div>
    );
  }

  const activeTitle = NAV_ITEMS.find((n) => n.id === tab)?.label || 'Overview';

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <KovaStepMark className="w-6 h-4 text-[#171716] dark:text-[#F3F1EC] shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold leading-none text-[#171716] dark:text-[#F3F1EC]">
              Supplier Central
            </p>
            <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E] truncate mt-0.5">
              {profile?.companyName || user.name}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 text-[#5C5851] dark:text-[#A4A097] cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3">
        <button
          type="button"
          data-testid="supplier-add-listing-sidebar"
          onClick={() => {
            setEditingListing(null);
            setModalOpen(true);
            setSidebarOpen(false);
          }}
          className="w-full h-9 px-3 rounded-[3px] bg-[#3B66F5] hover:bg-[#2A53DC] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add Product Listing</span>
        </button>
      </div>

      <nav className="flex-1 px-2.5 py-2 space-y-0.5 overflow-y-auto" aria-label="Supplier navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          const badgeCount =
            item.id === 'listings'
              ? (stats?.changesRequestedCount || 0) + (stats?.pendingReviewCount || 0)
              : item.id === 'demand'
              ? stats?.lowStockCount || 0
              : 0;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`supplier-nav-${item.id}`}
              onClick={() => {
                setTab(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full h-9 px-3 rounded-[3px] flex items-center justify-between text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#171716] text-[#F7F5F0] dark:bg-[#F3F1EC] dark:text-[#141413]'
                  : 'text-[#5C5851] dark:text-[#A4A097] hover:bg-[#171716]/6 dark:hover:bg-white/8 hover:text-[#171716] dark:hover:text-[#F3F1EC]'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              {badgeCount > 0 && (
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-[#F7F5F0]/80 dark:text-[#141413]/75' : 'text-[#3B66F5] dark:text-[#6389FF]'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#171716]/10 dark:border-white/10 space-y-1">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="w-full h-8 px-2.5 rounded-[3px] flex items-center justify-between text-xs text-[#5C5851] dark:text-[#A4A097] hover:bg-[#171716]/6 dark:hover:bg-white/8 transition-colors cursor-pointer"
        >
          <span>View Storefront</span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => logout('/supplier/login')}
          className="w-full h-8 px-2.5 rounded-[3px] flex items-center gap-2 text-xs text-[#5C5851] dark:text-[#A4A097] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#171716]/6 dark:hover:bg-white/8 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#E6E1D8] dark:bg-[#0E0E10] text-[#171716] dark:text-[#F3F1EC]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 bg-[#F7F5F0] dark:bg-[#17171A] border-r border-[#171716]/10 dark:border-white/10 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-[#F7F5F0] dark:bg-[#17171A] h-full border-r border-[#171716]/12 dark:border-white/12">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Amazon Seller Central utility rhythm) */}
        <header className="sticky top-0 z-30 h-14 bg-[#F7F5F0] dark:bg-[#17171A] border-b border-[#171716]/10 dark:border-white/10 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-[3px] hover:bg-[#171716]/8 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight truncate">
              {activeTitle}
            </h1>
            <span className="hidden md:inline text-xs text-[#6B675E] dark:text-[#9A968E]">
              · {profile?.warehouseCity || 'India Partner Network'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {(tab === 'listings' || tab === 'pricing') && (
              <div className="hidden sm:flex items-center relative">
                <Search className="w-3.5 h-3.5 text-[#6B675E] dark:text-[#9A968E] absolute left-2.5 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search SKU or name…"
                  className="h-8 w-52 pl-8 pr-3 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/12 dark:border-white/12 text-xs text-[#171716] dark:text-[#F3F1EC] focus:outline-none focus:border-[#3B66F5]"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="hidden sm:inline-flex h-8 px-3 rounded-[3px] border border-[#171716]/12 dark:border-white/12 bg-white dark:bg-[#1E1E22] text-xs font-medium items-center gap-1.5 hover:bg-[#E6E1D8]/50 dark:hover:bg-white/10 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-8 h-8 rounded-[3px] border border-[#171716]/12 dark:border-white/12 flex items-center justify-center hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingListing(null);
                setModalOpen(true);
              }}
              className="h-8 px-3 rounded-[3px] bg-[#3B66F5] hover:bg-[#2A53DC] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Add Listing</span>
            </button>
          </div>
        </header>

        {/* Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {error && (
            <div
              role="alert"
              className="px-4 py-3 rounded-[3px] bg-[#FEE2E2] dark:bg-[#7F1D1D]/35 border border-[#EF4444]/30 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 rounded-sm bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/8 dark:border-white/8 animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 rounded-sm bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/8 dark:border-white/8 animate-pulse" />
            </div>
          ) : tab === 'overview' ? (
            <>
              {/* KPI Strip (Amazon Seller Central Executive Metrics) */}
              <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {[
                  { label: 'Total SKUs', value: String(stats?.totalListings ?? 0), sub: `${stats?.draftCount ?? 0} draft` },
                  { label: 'Live on Store', value: String(stats?.listedCount ?? 0), sub: `${stats?.approvedCount ?? 0} approved` },
                  { label: 'Pending Review', value: String(stats?.pendingReviewCount ?? 0), sub: 'awaiting admin' },
                  { label: 'Needs Changes', value: String(stats?.changesRequestedCount ?? 0), sub: 'action required' },
                  { label: 'Avg Retail Price', value: formatCurrency(stats?.avgRetailPriceMinor ?? 0), sub: `${stats?.lowStockCount ?? 0} low stock` },
                  { label: 'Est. Payout', value: formatCurrency(stats?.estimatedPayoutMinor ?? 0), sub: `${stats?.totalUnitsSold ?? 0} units sold` },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="p-4 rounded-sm bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/10 dark:border-white/10"
                  >
                    <p className="text-[11px] font-medium text-[#6B675E] dark:text-[#9A968E]">
                      {kpi.label}
                    </p>
                    <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                      {kpi.value}
                    </p>
                    <p className="mt-1 text-[11px] text-[#6B675E] dark:text-[#9A968E]">{kpi.sub}</p>
                  </div>
                ))}
              </section>

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                {/* Action Queue */}
                <section className="xl:col-span-2 rounded-sm bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/10 dark:border-white/10 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-sm font-bold">Products Requiring Attention</h2>
                      <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                        Drafts to submit, requested revisions, and SKUs under 10 units
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('listings')}
                      className="text-xs font-medium text-[#3B66F5] dark:text-[#6389FF] hover:underline cursor-pointer"
                    >
                      View all →
                    </button>
                  </div>

                  {actionQueue.length === 0 ? (
                    <div className="px-5 py-12 text-center">
                      <p className="text-sm font-medium text-[#171716] dark:text-[#F3F1EC]">
                        {products.length === 0
                          ? 'No products submitted yet.'
                          : 'Every product listing is up to date.'}
                      </p>
                      <p className="text-xs text-[#6B675E] dark:text-[#9A968E] mt-1">
                        {products.length === 0
                          ? 'Add your first product to track pricing, margin, and listing approval.'
                          : 'Use Add Product Listing to submit new SKUs to the catalogue queue.'}
                      </p>
                      {products.length === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingListing(null);
                            setModalOpen(true);
                          }}
                          className="mt-4 h-9 px-4 rounded-[3px] bg-[#3B66F5] text-white text-xs font-semibold hover:bg-[#2A53DC] cursor-pointer"
                        >
                          Add First Listing
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-[#171716]/8 dark:divide-white/8">
                      {actionQueue.slice(0, 8).map((item) => (
                        <div
                          key={item.id}
                          className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#171716]/[0.02] dark:hover:bg-white/[0.02]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  STATUS_DOT_CLASS[item.status] || 'bg-[#8E8A81]'
                                }`}
                              />
                              <span className="font-semibold text-[#171716] dark:text-[#F3F1EC] truncate">
                                {item.name}
                              </span>
                              <span className="font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                                · {item.sku}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E] mt-0.5">
                              {item.status === 'changes_requested' && item.adminNote
                                ? `Revision note: ${item.adminNote}`
                                : item.status === 'draft'
                                ? 'Ready to submit for catalogue listing review'
                                : `Low inventory warning — ${item.stock} units remaining`}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono text-xs tabular-nums text-[#5C5851] dark:text-[#A4A097]">
                              {formatCurrency(item.proposedPriceMinor)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingListing(item);
                                setModalOpen(true);
                              }}
                              className="h-7 px-2.5 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-[11px] font-medium hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
                            >
                              {item.status === 'draft' ? 'Edit / Submit' : 'Review'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Listing Pipeline Summary */}
                <section className="rounded-sm bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/10 dark:border-white/10 p-5 space-y-4">
                  <div>
                    <h2 className="font-display text-sm font-bold">Listing Pipeline</h2>
                    <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                      Inventory value at cost:{' '}
                      <span className="font-mono font-semibold tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                        {formatCurrency(stats?.totalWholesaleValueMinor ?? 0)}
                      </span>
                    </p>
                  </div>

                  <div className="space-y-3 pt-1">
                    {(
                      [
                        ['draft', stats?.draftCount ?? 0],
                        ['pending_review', stats?.pendingReviewCount ?? 0],
                        ['changes_requested', stats?.changesRequestedCount ?? 0],
                        ['approved', stats?.approvedCount ?? 0],
                        ['listed', stats?.listedCount ?? 0],
                        ['rejected', stats?.rejectedCount ?? 0],
                      ] as const
                    ).map(([statusKey, count]) => {
                      const total = Math.max(1, stats?.totalListings ?? 1);
                      const pct = Math.round((count / total) * 100);
                      return (
                        <button
                          key={statusKey}
                          type="button"
                          onClick={() => {
                            setStatusFilter(statusKey);
                            setTab('listings');
                          }}
                          className="w-full text-left group cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="inline-flex items-center gap-2 text-[#5C5851] dark:text-[#A4A097] group-hover:text-[#171716] dark:group-hover:text-[#F3F1EC]">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT_CLASS[statusKey]}`}
                              />
                              <span>{LISTING_STATUS_LABELS[statusKey]}</span>
                            </span>
                            <span className="font-mono tabular-nums font-medium text-[#171716] dark:text-[#F3F1EC]">
                              {count}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-[2px] bg-[#171716]/8 dark:bg-white/10 overflow-hidden">
                            <div
                              className={`h-full transition-all ${STATUS_DOT_CLASS[statusKey]}`}
                              style={{ width: `${count > 0 ? Math.max(4, pct) : 0}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            </>
          ) : tab === 'listings' ? (
            <section className="rounded-sm bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/10 dark:border-white/10 overflow-hidden">
              {/* Status Filter Tabs */}
              <div className="px-4 border-b border-[#171716]/10 dark:border-white/10 flex items-center gap-5 overflow-x-auto">
                {(
                  [
                    ['all', 'All'],
                    ['draft', 'Draft'],
                    ['pending_review', 'Pending Review'],
                    ['changes_requested', 'Changes Requested'],
                    ['approved', 'Approved'],
                    ['listed', 'Listed Live'],
                    ['rejected', 'Rejected'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                      statusFilter === key
                        ? 'border-[#3B66F5] text-[#171716] dark:text-[#F3F1EC]'
                        : 'border-transparent text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#ECE8E0]/60 dark:bg-[#111114] text-[11px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                      <th className="py-2.5 px-4 font-medium">Product / SKU</th>
                      <th className="py-2.5 px-3 font-medium">Category</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 px-3 font-medium text-right">Cost</th>
                      <th className="py-2.5 px-3 font-medium text-right">Retail</th>
                      <th className="py-2.5 px-3 font-medium text-right">Margin</th>
                      <th className="py-2.5 px-3 font-medium text-right">Stock</th>
                      <th className="py-2.5 px-3 font-medium text-right">Sold</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
                    {filteredListings.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="py-14 px-4 text-center text-[#6B675E] dark:text-[#9A968E]"
                        >
                          No listings match this filter. Click <strong>Add Listing</strong> to add a
                          product to your pipeline.
                        </td>
                      </tr>
                    ) : (
                      filteredListings.map((item) => {
                        const retail = item.approvedPriceMinor ?? item.proposedPriceMinor;
                        const metrics = calculatePricingMetrics(item.costMinor, retail, 15);
                        return (
                          <tr
                            key={item.id}
                            className="hover:bg-[#171716]/[0.025] dark:hover:bg-white/[0.025] align-top"
                          >
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#171716] dark:text-[#F3F1EC]">
                                {item.name}
                              </p>
                              <p className="font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E] mt-0.5">
                                {item.sku} · MOQ {item.moq} · {item.leadTimeDays}d lead
                              </p>
                              {item.adminNote && (
                                <p className="mt-1.5 text-[11px] text-[#B45309] dark:text-[#FBBF24] max-w-xs">
                                  Note: {item.adminNote}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-3 text-[#5C5851] dark:text-[#A4A097]">
                              {item.categoryName || '—'}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5 font-medium text-[#171716] dark:text-[#F3F1EC]">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    STATUS_DOT_CLASS[item.status] || 'bg-[#8E8A81]'
                                  }`}
                                />
                                <span>
                                  {LISTING_STATUS_LABELS[item.status as ListingStatus] ||
                                    item.status}
                                </span>
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">
                              {formatCurrency(item.costMinor)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                              <div>{formatCurrency(retail)}</div>
                              {item.approvedPriceMinor !== null &&
                                item.approvedPriceMinor !== item.proposedPriceMinor && (
                                  <div className="text-[10px] text-[#6B675E] line-through">
                                    {formatCurrency(item.proposedPriceMinor)}
                                  </div>
                                )}
                            </td>
                            <td
                              className={`py-3 px-3 text-right font-mono tabular-nums font-medium ${
                                metrics.isHealthyMargin
                                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                                  : 'text-[#B45309] dark:text-[#FBBF24]'
                              }`}
                            >
                              {metrics.marginPct.toFixed(1)}%
                            </td>
                            <td
                              className={`py-3 px-3 text-right font-mono tabular-nums ${
                                item.stock <= 10
                                  ? 'text-[#DC2626] dark:text-[#F87171] font-semibold'
                                  : ''
                              }`}
                            >
                              {item.stock}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">
                              {item.unitsSold || 0}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {canSupplierEditListing(item.status) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingListing(item);
                                      setModalOpen(true);
                                    }}
                                    className="h-7 px-2.5 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-[11px] font-medium hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                )}
                                {canSupplierSubmitListing(item.status) && (
                                  <button
                                    type="button"
                                    onClick={() => handleSubmitDraft(item)}
                                    title="Submit for review"
                                    className="h-7 px-2.5 rounded-[3px] bg-[#3B66F5] text-white text-[11px] font-medium inline-flex items-center gap-1 hover:bg-[#2A53DC] cursor-pointer"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>Submit</span>
                                  </button>
                                )}
                                {canSupplierDeleteListing(item.status) && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteListing(item)}
                                    aria-label={`Delete ${item.sku}`}
                                    className="h-7 w-7 rounded-[3px] border border-[#171716]/12 dark:border-white/12 flex items-center justify-center text-[#6B675E] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {!canSupplierEditListing(item.status) &&
                                  !canSupplierSubmitListing(item.status) &&
                                  !canSupplierDeleteListing(item.status) && (
                                    <span className="text-[11px] text-[#6B675E] dark:text-[#9A968E] font-mono">
                                      In review
                                    </span>
                                  )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ) : tab === 'pricing' ? (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-xs">
                  {(
                    [
                      ['all', 'All SKUs'],
                      ['healthy', 'Healthy Margin (≥10%)'],
                      ['thin', 'Thin Margin (<10%)'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMarginFilter(key)}
                      className={`pb-1.5 border-b-2 font-medium transition-colors cursor-pointer ${
                        marginFilter === key
                          ? 'border-[#3B66F5] text-[#171716] dark:text-[#F3F1EC]'
                          : 'border-transparent text-[#6B675E] dark:text-[#9A968E]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#6B675E] dark:text-[#9A968E]">
                  Standard KOVA marketplace fee: <span className="font-mono font-semibold">15%</span>
                </p>
              </div>

              <div className="rounded-sm bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/10 dark:border-white/10 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#ECE8E0]/60 dark:bg-[#111114] text-[11px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                      <th className="py-2.5 px-4 font-medium">SKU / Product</th>
                      <th className="py-2.5 px-3 font-medium text-right">Wholesale Cost</th>
                      <th className="py-2.5 px-3 font-medium text-right">Proposed Retail</th>
                      <th className="py-2.5 px-3 font-medium text-right">Approved Retail</th>
                      <th className="py-2.5 px-3 font-medium text-right">Platform Fee (15%)</th>
                      <th className="py-2.5 px-3 font-medium text-right">Net Spread</th>
                      <th className="py-2.5 px-3 font-medium text-right">Margin %</th>
                      <th className="py-2.5 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
                    {pricingRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-12 px-4 text-center text-[#6B675E] dark:text-[#9A968E]"
                        >
                          No pricing records found.
                        </td>
                      </tr>
                    ) : (
                      pricingRows.map(({ item, metrics }) => (
                        <tr key={item.id} className="hover:bg-[#171716]/[0.02] dark:hover:bg-white/[0.02]">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#171716] dark:text-[#F3F1EC]">
                              {item.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                              {item.sku}
                            </p>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(item.costMinor)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(item.proposedPriceMinor)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C5851] dark:text-[#A4A097]">
                            {item.approvedPriceMinor ? formatCurrency(item.approvedPriceMinor) : 'Pending'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(metrics.platformFeeMinor)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                            {formatCurrency(metrics.netSupplierMarginMinor)}
                          </td>
                          <td
                            className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${
                              metrics.isHealthyMargin
                                ? 'text-[#15803D] dark:text-[#4ADE80]'
                                : 'text-[#B45309] dark:text-[#FBBF24]'
                            }`}
                          >
                            {metrics.marginPct.toFixed(1)}%
                          </td>
                          <td className="py-3 px-4 text-right">
                            {canSupplierEditListing(item.status) ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingListing(item);
                                  setModalOpen(true);
                                }}
                                className="h-7 px-2.5 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-[11px] font-medium hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
                              >
                                Adjust Price
                              </button>
                            ) : (
                              <span className="text-[11px] text-[#6B675E] dark:text-[#9A968E] font-mono">
                                Locked
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ) : tab === 'demand' ? (
            <section className="rounded-sm bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/10 dark:border-white/10 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#171716]/10 dark:border-white/10">
                <h2 className="font-display text-sm font-bold">Order Demand & Payout Ledger</h2>
                <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                  Storefront orders containing your listed SKUs
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#ECE8E0]/60 dark:bg-[#111114] text-[11px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                      <th className="py-2.5 px-4 font-medium">Order #</th>
                      <th className="py-2.5 px-3 font-medium">Date</th>
                      <th className="py-2.5 px-3 font-medium">Product / SKU</th>
                      <th className="py-2.5 px-3 font-medium">City</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 px-3 font-medium text-right">Qty</th>
                      <th className="py-2.5 px-4 font-medium text-right">Est. Payout</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
                    {demandRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-12 px-4 text-center text-[#6B675E] dark:text-[#9A968E]"
                        >
                          No storefront orders yet for your listed products.
                        </td>
                      </tr>
                    ) : (
                      demandRows.map((row, idx) => (
                        <tr key={`${row.orderNumber}-${row.productSku}-${idx}`}>
                          <td className="py-3 px-4 font-mono font-medium">{row.orderNumber}</td>
                          <td className="py-3 px-3 text-[#6B675E] dark:text-[#9A968E]">
                            {new Date(row.orderDate).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-medium">{row.productName}</p>
                            <p className="font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                              {row.productSku}
                            </p>
                          </td>
                          <td className="py-3 px-3">{row.shippingCity}</td>
                          <td className="py-3 px-3 capitalize">{row.fulfilmentStatus}</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {row.quantity}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                            {formatCurrency(row.estimatedPayoutMinor)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <section className="max-w-2xl rounded-sm bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/10 dark:border-white/10 p-6">
              <h2 className="font-display text-lg font-bold">Supplier Studio Profile</h2>
              <p className="text-xs text-[#6B675E] dark:text-[#9A968E] mt-1">
                Account login email: <span className="font-mono">{profile?.email}</span>
              </p>

              <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                      Company Name
                    </label>
                    <input
                      type="text"
                      required
                      value={profileDraft.companyName}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, companyName: e.target.value }))
                      }
                      className="w-full h-10 px-3 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#3B66F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                      Primary Contact
                    </label>
                    <input
                      type="text"
                      required
                      value={profileDraft.contactName}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, contactName: e.target.value }))
                      }
                      className="w-full h-10 px-3 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#3B66F5]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                      Phone
                    </label>
                    <input
                      type="tel"
                      value={profileDraft.phone}
                      onChange={(e) => setProfileDraft((p) => ({ ...p, phone: e.target.value }))}
                      className="w-full h-10 px-3 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#3B66F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                      Warehouse City
                    </label>
                    <input
                      type="text"
                      value={profileDraft.warehouseCity}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, warehouseCity: e.target.value }))
                      }
                      className="w-full h-10 px-3 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#3B66F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                      GST / Tax ID
                    </label>
                    <input
                      type="text"
                      value={profileDraft.gstNumber}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, gstNumber: e.target.value }))
                      }
                      className="w-full h-10 px-3 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/15 dark:border-white/15 text-sm font-mono uppercase focus:outline-none focus:border-[#3B66F5]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                    Payout / Settlement Note
                  </label>
                  <textarea
                    rows={3}
                    value={profileDraft.payoutNote}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, payoutNote: e.target.value }))
                    }
                    placeholder="Bank settlement cycle reference or invoicing instructions"
                    className="w-full px-3 py-2.5 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#3B66F5]"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="h-9 px-5 rounded-[3px] bg-[#3B66F5] hover:bg-[#2A53DC] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving…' : 'Save Profile'}
                  </button>
                </div>
              </form>
            </section>
          )}
        </main>
      </div>

      {modalOpen && (
        <SupplierListingModal
          listing={editingListing}
          categories={categories}
          saving={savingListing}
          onClose={() => {
            setModalOpen(false);
            setEditingListing(null);
          }}
          onSave={handleSaveListing}
        />
      )}
    </div>
  );
}
