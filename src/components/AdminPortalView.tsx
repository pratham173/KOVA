import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FolderTree,
  Inbox,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Menu,
  Moon,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ADMIN_PORTAL_PATH } from '../lib/adminPath';
import { apiFetch } from '../lib/api';
import { formatCurrency } from '../lib/commerce';
import {
  LISTING_STATUS_LABELS,
  buildCsvDocument,
  calculatePricingMetrics,
  type AdminReviewAction,
  type ListingStatus,
} from '../lib/supplierWorkflow';
import { KovaStepMark } from './Navbar';
import { AdminCatalogSection } from './admin/AdminCatalogSection';
import type {
  AdminPaymentAttempt,
  AdminStats,
  AdminSupplierSummary,
  AdminUserSummary,
  Category,
  NewsletterSubscriber,
  OrderRecord,
  Product,
  SupplierProduct,
} from '../types/store';

type AdminTab =
  | 'overview'
  | 'queue'
  | 'suppliers'
  | 'products'
  | 'categories'
  | 'orders'
  | 'users'
  | 'payments'
  | 'subscribers'
  | 'exports';

const INPUT =
  'w-full h-10 px-3 rounded-[3px] bg-white/85 dark:bg-white/[0.05] border border-[#171716]/15 dark:border-white/15 text-xs text-[#171716] dark:text-[#F3F1EC] placeholder:text-[#7B766C] dark:placeholder:text-[#8E8A81] focus:outline-none focus:border-[#3B66F5] transition-colors';

const SELECT_COMPACT =
  'h-7 px-2 rounded-[3px] bg-white/85 dark:bg-white/[0.06] border border-[#171716]/15 dark:border-white/15 text-[11px] font-mono text-[#171716] dark:text-[#F3F1EC] focus:outline-none focus:border-[#3B66F5] transition-colors';

const BTN_PRIMARY =
  'bg-[#171716] dark:bg-[#F3F1EC] text-[#FAF9F6] dark:text-[#141413] hover:bg-[#3B66F5] dark:hover:bg-[#3B66F5] dark:hover:text-white transition-colors';

const BTN_APPROVE =
  'border border-[#15803D]/30 bg-[#15803D]/[0.09] text-[#15803D] dark:text-[#4ADE80] hover:bg-[#15803D] hover:text-white dark:hover:bg-[#16A34A] dark:hover:text-white transition-colors';

const NAV: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'queue', label: 'Listing Queue', icon: Inbox },
  { id: 'suppliers', label: 'Suppliers', icon: Building2 },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'users', label: 'Users & Roles', icon: Users },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'subscribers', label: 'Subscribers', icon: Mail },
  { id: 'exports', label: 'Data Export', icon: Download },
];

const STATUS_DOT: Record<string, string> = {
  draft: 'bg-[#6B675E]',
  pending_review: 'bg-[#F59E0B]',
  changes_requested: 'bg-[#F97316]',
  approved: 'bg-[#3B66F5]',
  listed: 'bg-[#22C55E]',
  rejected: 'bg-[#EF4444]',
  active: 'bg-[#22C55E]',
  pending: 'bg-[#F59E0B]',
  suspended: 'bg-[#EF4444]',
};

function triggerDownload(filename: string, content: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminPortalView() {
  const {
    user,
    authReady,
    theme,
    toggleTheme,
    loginWithEmail,
    loginWithGoogle,
    logout,
    showToast,
    bumpCatalogVersion,
  } = useStore();

  // Standalone login gate state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Control plane state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [submissions, setSubmissions] = useState<SupplierProduct[]>([]);
  const [suppliers, setSuppliers] = useState<AdminSupplierSummary[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [usersList, setUsersList] = useState<AdminUserSummary[]>([]);
  const [payments, setPayments] = useState<AdminPaymentAttempt[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);

  // Review drawer state
  const [reviewing, setReviewing] = useState<SupplierProduct | null>(null);
  const [reviewPriceRupees, setReviewPriceRupees] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewFeatured, setReviewFeatured] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);

  // New supplier modal state
  const [newSupplierOpen, setNewSupplierOpen] = useState(false);
  const [supForm, setSupForm] = useState({
    companyName: '',
    contactName: '',
    email: '',
    password: '',
    phone: '',
    warehouseCity: '',
    gstNumber: '',
  });
  const [supBusy, setSupBusy] = useState(false);
  const [instantBusyId, setInstantBusyId] = useState<number | null>(null);

  // User password reset modal state
  const [resetTarget, setResetTarget] = useState<AdminUserSummary | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  // Tracking note drafts per order ID
  const [trackingDrafts, setTrackingDrafts] = useState<Record<number, string>>({});

  const loadAll = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
    if (!silent) {
      setLoading(true);
      setLoadError(null);
    }
    try {
      const [
        dashRes,
        submRes,
        supRes,
        prodRes,
        catRes,
        ordRes,
        userRes,
        payRes,
        newsRes,
      ] = await Promise.all([
        apiFetch<{ stats: AdminStats }>('/api/admin/dashboard'),
        apiFetch<{ submissions: SupplierProduct[] }>('/api/admin/supplier-products'),
        apiFetch<{ suppliers: AdminSupplierSummary[] }>('/api/admin/suppliers'),
        apiFetch<{ products: Product[] }>('/api/admin/products'),
        apiFetch<{ categories: Category[] }>('/api/admin/categories'),
        apiFetch<{ orders: OrderRecord[] }>('/api/admin/orders'),
        apiFetch<{ users: AdminUserSummary[] }>('/api/admin/users'),
        apiFetch<{ payments: AdminPaymentAttempt[] }>('/api/admin/payments'),
        apiFetch<{ subscribers: NewsletterSubscriber[] }>('/api/admin/newsletter'),
      ]);
      setStats(dashRes.stats);
      setSubmissions(submRes.submissions);
      setSuppliers(supRes.suppliers);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
      setOrders(ordRes.orders);
      setUsersList(userRes.users);
      setPayments(payRes.payments);
      setSubscribers(newsRes.subscribers);
    } catch (err: any) {
      if (!silent) {
        setLoadError(err.message || 'Unable to load control plane data.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!authReady || user?.role !== 'admin') return;
    loadAll();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadAll({ silent: true });
      }
    }, 6000);
    return () => window.clearInterval(interval);
  }, [authReady, loadAll, user]);

  const handleAdminEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLoginError('Please enter your administrator email address.');
      return;
    }
    if (!loginPassword) {
      setLoginError('Please enter your administrator password.');
      return;
    }
    setLoginBusy(true);
    try {
      const signedIn = await loginWithEmail(trimmedEmail, loginPassword);
      if (signedIn.role !== 'admin') {
        setLoginError('This account does not have administrator privileges.');
      }
    } catch (err: any) {
      setLoginError(err.message || 'Authentication failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleAdminGoogleLogin = async () => {
    setLoginError(null);
    setLoginBusy(true);
    try {
      const signedIn = await loginWithGoogle();
      if (signedIn.role !== 'admin') {
        setLoginError('This Google account is not authorized for administrator access.');
      }
    } catch (err: any) {
      setLoginError(err.message || 'Google Sign-In failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  const openReviewModal = (item: SupplierProduct) => {
    setReviewing(item);
    setReviewPriceRupees(
      ((item.approvedPriceMinor ?? item.proposedPriceMinor) / 100).toFixed(2)
    );
    setReviewNote(item.adminNote || '');
    setReviewFeatured(false);
  };

  const submitReview = async (action: AdminReviewAction) => {
    if (!reviewing) return;
    setReviewBusy(true);
    try {
      const approvedPriceMinor = Math.max(
        100,
        Math.round((Number(reviewPriceRupees) || 0) * 100)
      );
      await apiFetch(`/api/admin/supplier-products/${reviewing.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          action,
          approvedPriceMinor,
          adminNote: reviewNote.trim(),
          isFeatured: reviewFeatured,
        }),
      });
      showToast(
        action === 'list_to_store'
          ? `${reviewing.sku} published live to storefront.`
          : `Decision recorded for ${reviewing.sku}.`,
        'success'
      );
      setReviewing(null);
      bumpCatalogVersion();
      await loadAll();
    } catch (err: any) {
      showToast(err.message || 'Review update failed.', 'error');
    } finally {
      setReviewBusy(false);
    }
  };

  const instantApproveAndList = async (item: SupplierProduct) => {
    setInstantBusyId(item.id);
    try {
      const approvedPriceMinor = item.approvedPriceMinor ?? item.proposedPriceMinor;
      await apiFetch(`/api/admin/supplier-products/${item.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          action: 'list_to_store',
          approvedPriceMinor,
          adminNote: item.adminNote || 'Approved and published live.',
        }),
      });
      showToast(`${item.sku} approved and published live instantly.`, 'success');
      bumpCatalogVersion();
      await loadAll({ silent: true });
    } catch (err: any) {
      showToast(err.message || 'Instant approval failed.', 'error');
    } finally {
      setInstantBusyId(null);
    }
  };

  const deleteSubmission = async (item: SupplierProduct) => {
    try {
      await apiFetch(`/api/admin/supplier-products/${item.id}`, { method: 'DELETE' });
      showToast(`${item.sku} submission removed.`);
      bumpCatalogVersion();
      await loadAll({ silent: true });
    } catch (err: any) {
      showToast(err.message || 'Unable to remove submission.', 'error');
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupBusy(true);
    try {
      await apiFetch('/api/admin/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          ...supForm,
          companyName: supForm.companyName.trim(),
          contactName: supForm.contactName.trim(),
          email: supForm.email.trim(),
        }),
      });
      showToast(`Supplier ${supForm.companyName} created.`, 'success');
      setNewSupplierOpen(false);
      setSupForm({
        companyName: '',
        contactName: '',
        email: '',
        password: '',
        phone: '',
        warehouseCity: '',
        gstNumber: '',
      });
      await loadAll();
    } catch (err: any) {
      showToast(err.message || 'Unable to create supplier.', 'error');
    } finally {
      setSupBusy(false);
    }
  };

  const toggleSupplierStatus = async (s: AdminSupplierSummary) => {
    const nextStatus = s.status === 'suspended' ? 'active' : 'suspended';
    try {
      await apiFetch(`/api/admin/suppliers/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      showToast(`${s.companyName} marked ${nextStatus}.`);
      await loadAll();
    } catch (err: any) {
      showToast(err.message || 'Unable to update supplier status.', 'error');
    }
  };

  const updateOrderStatus = async (
    order: OrderRecord,
    patch: { fulfilmentStatus?: string; paymentStatus?: string; trackingNote?: string }
  ) => {
    try {
      await apiFetch(`/api/admin/orders/${order.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      showToast(`Order ${order.orderNumber} updated.`, 'success');
      await loadAll();
    } catch (err: any) {
      showToast(err.message || 'Unable to update order.', 'error');
    }
  };

  const updateUserRole = async (u: AdminUserSummary, role: string) => {
    try {
      await apiFetch(`/api/admin/users/${u.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      showToast(`${u.email} role set to ${role}.`, 'success');
      await loadAll();
    } catch (err: any) {
      showToast(err.message || 'Unable to change user role.', 'error');
    }
  };

  const deleteSupplier = async (s: AdminSupplierSummary) => {
    try {
      await apiFetch(`/api/admin/suppliers/${s.id}`, { method: 'DELETE' });
      showToast(`${s.companyName} removed.`);
      await loadAll({ silent: true });
    } catch (err: any) {
      showToast(err.message || 'Unable to remove supplier.', 'error');
    }
  };

  const handleResetUserPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPassword.length < 8) {
      showToast('Password must be at least 8 characters.', 'error');
      return;
    }
    setResetBusy(true);
    try {
      await apiFetch(`/api/admin/users/${resetTarget.id}/password`, {
        method: 'PATCH',
        body: JSON.stringify({ password: resetPassword }),
      });
      showToast(`Password updated for ${resetTarget.email}.`, 'success');
      setResetTarget(null);
      setResetPassword('');
    } catch (err: any) {
      showToast(err.message || 'Unable to reset password.', 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const deleteSubscriber = async (id: number) => {
    try {
      await apiFetch(`/api/admin/newsletter/${id}`, { method: 'DELETE' });
      showToast('Subscriber removed.');
      await loadAll();
    } catch (err: any) {
      showToast(err.message || 'Unable to remove subscriber.', 'error');
    }
  };

  const themeLabel = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  // Distinct standalone authentication gate matching the main KOVA storefront aesthetic
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-[#171716] dark:border-[#F3F1EC] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div
        data-testid="admin-gate"
        className="min-h-screen relative text-[#171716] dark:text-[#F3F1EC] flex items-center justify-center p-4"
      >
        <button
          type="button"
          onClick={toggleTheme}
          data-testid="admin-theme-toggle"
          aria-label={themeLabel}
          title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          className="glass-bar fixed top-4 right-4 h-9 px-3 rounded-[3px] text-[#5C5851] dark:text-[#A4A097] hover:text-[#171716] dark:hover:text-[#F3F1EC] inline-flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dark</span>
            </>
          )}
        </button>

        <div className="w-full max-w-lg glass-surface rounded-sm p-8 sm:p-10">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 text-[#6B665D] dark:text-[#9A968E]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-mono text-xs uppercase tracking-wider">
                Restricted Operations
              </span>
            </div>
            <KovaStepMark className="w-5 h-3.5 text-[#171716] dark:text-[#F3F1EC]" />
          </div>

          <h1 className="font-display text-3xl font-bold tracking-[-0.025em] text-[#171716] dark:text-[#F3F1EC]">
            Administrator Sign In
          </h1>
          <p className="mt-2 text-sm text-[#5C5851] dark:text-[#A4A097]">
            Direct console access for authorized operators only.
          </p>

          {(loginError || (user && user.role !== 'admin')) && (
            <div
              role="alert"
              className="mt-6 px-4 py-3 rounded-[3px] bg-[#FEF2F2] dark:bg-[#B91C1C]/15 border border-[#B91C1C]/25 text-sm text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {loginError || 'Signed-in account does not hold administrator privileges.'}
            </div>
          )}

          <button
            type="button"
            disabled={loginBusy}
            onClick={handleAdminGoogleLogin}
            className="mt-7 w-full h-12 px-4 rounded-[3px] bg-white/85 dark:bg-white/[0.06] border border-[#171716]/15 dark:border-white/15 text-sm font-medium text-[#171716] dark:text-[#F3F1EC] hover:bg-white dark:hover:bg-white/12 hover:border-[#171716]/30 dark:hover:border-white/30 transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.29 14.3a7.21 7.21 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4-3.1Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l4 3.1C6.23 6.86 8.88 4.75 12 4.75Z"
              />
            </svg>
            <span>Continue with Authorized Google Account</span>
          </button>

          <div className="my-6 flex items-center gap-3 text-xs text-[#6B675E] dark:text-[#9A968E]">
            <div className="flex-1 h-px bg-[#171716]/10 dark:bg-white/10" />
            <span>or continue with email</span>
            <div className="flex-1 h-px bg-[#171716]/10 dark:bg-white/10" />
          </div>

          <form onSubmit={handleAdminEmailLogin} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                placeholder="admin@kovastudio.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-[3px] bg-white/85 dark:bg-white/[0.05] border border-[#171716]/15 dark:border-white/15 text-sm text-[#171716] dark:text-[#F3F1EC] placeholder:text-[#7B766C] dark:placeholder:text-[#8E8A81] focus:outline-none focus:border-[#3B66F5] transition-colors"
              />
            </div>
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full h-11 pl-3.5 pr-10 rounded-[3px] bg-white/85 dark:bg-white/[0.05] border border-[#171716]/15 dark:border-white/15 text-sm text-[#171716] dark:text-[#F3F1EC] placeholder:text-[#7B766C] dark:placeholder:text-[#8E8A81] focus:outline-none focus:border-[#3B66F5] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 h-11 w-10 flex items-center justify-center text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loginBusy}
              className={`w-full h-12 px-5 rounded-[3px] text-sm font-medium cursor-pointer disabled:opacity-50 ${BTN_PRIMARY}`}
            >
              {loginBusy ? 'Verifying…' : 'Authenticate'}
            </button>
          </form>

          {user && user.role !== 'admin' && (
            <button
              type="button"
              onClick={() => logout(ADMIN_PORTAL_PATH)}
              className="mt-5 w-full h-8 text-xs font-medium text-[#5C5851] dark:text-[#A4A097] hover:text-[#171716] dark:hover:text-[#F3F1EC] cursor-pointer"
            >
              Sign out of {user.email}
            </button>
          )}
        </div>
      </div>
    );
  }

  const pendingQueue = submissions.filter((s) => s.status === 'pending_review');

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <KovaStepMark className="w-5 h-3.5 text-[#171716] dark:text-[#F3F1EC] shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold leading-none text-[#171716] dark:text-[#F3F1EC]">
              Admin Portal
            </p>
            <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E] mt-0.5 truncate max-w-[140px]">
              {user.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 text-[#5C5851] dark:text-[#A4A097] cursor-pointer"
          aria-label="Close admin menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto" aria-label="Admin sections">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          const badge =
            item.id === 'queue'
              ? stats?.pendingSubmissions || 0
              : item.id === 'orders'
              ? stats?.pendingFulfilmentCount || 0
              : 0;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`admin-nav-${item.id}`}
              onClick={() => {
                setTab(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full h-8 px-3 rounded-[3px] flex items-center justify-between text-xs transition-colors cursor-pointer ${
                active
                  ? 'bg-[#171716] text-[#F7F5F0] dark:bg-[#F3F1EC] dark:text-[#141413] font-semibold'
                  : 'text-[#5C5851] dark:text-[#A4A097] hover:bg-[#171716]/6 dark:hover:bg-white/8 hover:text-[#171716] dark:hover:text-[#F3F1EC]'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </span>
              {badge > 0 && (
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active
                      ? 'text-[#FAF9F6]/75 dark:text-[#141413]/75'
                      : 'text-[#6B675E] dark:text-[#9A968E]'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#171716]/10 dark:border-white/10 space-y-1">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={themeLabel}
          className="w-full h-8 px-2.5 rounded-[3px] flex items-center justify-between text-xs text-[#5C5851] dark:text-[#A4A097] hover:bg-[#171716]/6 dark:hover:bg-white/8 hover:text-[#171716] dark:hover:text-[#F3F1EC] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => logout(ADMIN_PORTAL_PATH)}
          className="w-full h-8 px-2.5 rounded-[3px] flex items-center gap-2 text-xs text-[#5C5851] dark:text-[#A4A097] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#171716]/6 dark:hover:bg-white/8 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex text-[#171716] dark:text-[#F3F1EC]">
      <aside className="hidden lg:block w-60 shrink-0 glass-bar border-y-0 border-l-0 rounded-none sticky top-0 h-screen">
        {navContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/45 dark:bg-black/65 backdrop-blur-[2px]" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-[#F7F5F0]/96 dark:bg-[#17171A]/96 backdrop-blur-xl border-r border-[#171716]/12 dark:border-white/12 h-full">
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 glass-bar border-x-0 border-t-0 rounded-none px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-[3px] hover:bg-[#171716]/8 dark:hover:bg-white/10 text-[#171716] dark:text-[#F3F1EC] cursor-pointer"
              aria-label="Open admin menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="font-display text-base font-bold tracking-[-0.02em] text-[#171716] dark:text-[#F3F1EC]">
              {NAV.find((n) => n.id === tab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              data-testid="admin-theme-toggle"
              aria-label={themeLabel}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="h-8 px-2.5 rounded-[3px] border border-[#171716]/15 dark:border-white/15 bg-white/75 dark:bg-white/[0.06] text-xs font-medium text-[#171716] dark:text-[#F3F1EC] inline-flex items-center gap-1.5 hover:bg-white dark:hover:bg-white/12 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => loadAll()}
              disabled={loading}
              className="h-8 px-3 rounded-[3px] border border-[#171716]/15 dark:border-white/15 bg-white/75 dark:bg-white/[0.06] text-xs font-medium text-[#171716] dark:text-[#F3F1EC] inline-flex items-center gap-1.5 hover:bg-white dark:hover:bg-white/12 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1480px] w-full mx-auto space-y-6">
          {loadError && (
            <div className="px-4 py-3 rounded-[3px] bg-[#FEF2F2] dark:bg-[#B91C1C]/15 border border-[#B91C1C]/25 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]">
              {loadError}
            </div>
          )}

          {tab === 'overview' && (
            <>
              <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                {[
                  { label: 'Confirmed Revenue', val: formatCurrency(stats?.confirmedRevenueMinor ?? 0) },
                  { label: 'Total Orders', val: String(stats?.totalOrders ?? 0) },
                  { label: 'Pending Fulfilment', val: String(stats?.pendingFulfilmentCount ?? 0) },
                  { label: 'Active Suppliers', val: String(stats?.totalSuppliers ?? 0) },
                  { label: 'Pending Submissions', val: String(stats?.pendingSubmissions ?? 0) },
                  { label: 'Listed Supplier SKUs', val: String(stats?.listedSupplierProducts ?? 0) },
                  { label: 'Live Catalogue SKUs', val: String(stats?.visibleProducts ?? 0) },
                  { label: 'Low Stock SKUs', val: String(stats?.lowStockCount ?? 0) },
                  { label: 'Customers', val: String(stats?.totalCustomers ?? 0) },
                  { label: 'Subscribers', val: String(stats?.totalSubscribers ?? 0) },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="p-4 rounded-sm glass-surface"
                  >
                    <p className="text-[11px] font-medium text-[#6B675E] dark:text-[#9A968E]">
                      {m.label}
                    </p>
                    <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                      {m.val}
                    </p>
                  </div>
                ))}
              </section>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <section className="rounded-sm glass-surface overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold text-[#171716] dark:text-[#F3F1EC]">
                      Supplier Submissions Waiting
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('queue')}
                      className="text-xs font-medium text-[#171716] dark:text-[#F3F1EC] hover:text-[#3B66F5] dark:hover:text-[#7BA1FF] underline underline-offset-4 cursor-pointer"
                    >
                      Open Queue →
                    </button>
                  </div>
                  <div className="divide-y divide-[#171716]/8 dark:divide-white/8">
                    {pendingQueue.length === 0 ? (
                      <p className="px-5 py-8 text-center text-xs text-[#6B675E] dark:text-[#9A968E]">
                        No pending supplier listings awaiting review.
                      </p>
                    ) : (
                      pendingQueue.slice(0, 6).map((item) => (
                        <div
                          key={item.id}
                          className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-[#171716]/[0.02] dark:hover:bg-white/[0.02]"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#171716] dark:text-[#F3F1EC] truncate">
                              {item.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E] mt-0.5">
                              {item.supplierCompany} · {item.sku}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={instantBusyId === item.id}
                              onClick={() => instantApproveAndList(item)}
                              className={`h-7 px-2.5 rounded-[3px] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${BTN_APPROVE}`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{instantBusyId === item.id ? 'Listing…' : 'Approve Live'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openReviewModal(item)}
                              className={`h-7 px-2.5 rounded-[3px] text-[11px] font-semibold cursor-pointer ${BTN_PRIMARY}`}
                            >
                              Review
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="rounded-sm glass-surface overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold text-[#171716] dark:text-[#F3F1EC]">
                      Recent Orders
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('orders')}
                      className="text-xs font-medium text-[#171716] dark:text-[#F3F1EC] hover:text-[#3B66F5] dark:hover:text-[#7BA1FF] underline underline-offset-4 cursor-pointer"
                    >
                      All Orders →
                    </button>
                  </div>
                  <div className="divide-y divide-[#171716]/8 dark:divide-white/8">
                    {orders.slice(0, 6).map((ord) => (
                      <div
                        key={ord.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-[#171716]/[0.02] dark:hover:bg-white/[0.02]"
                      >
                        <div>
                          <p className="font-mono font-medium text-[#171716] dark:text-[#F3F1EC]">
                            {ord.orderNumber}
                          </p>
                          <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E] mt-0.5">
                            {ord.shippingName} · {ord.fulfilmentStatus}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums font-medium text-[#171716] dark:text-[#F3F1EC]">
                          {formatCurrency(ord.totalMinor)}
                        </span>
                      </div>
                    ))}
                    {orders.length === 0 && (
                      <p className="px-5 py-8 text-center text-xs text-[#6B675E] dark:text-[#9A968E]">
                        No orders yet.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}

          {tab === 'queue' && (
            <section className="rounded-sm glass-surface overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.035] dark:bg-white/[0.035] text-[10px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                    <th className="py-2.5 px-4 font-medium">Product / SKU</th>
                    <th className="py-2.5 px-3 font-medium">Supplier</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium text-right">Cost</th>
                    <th className="py-2.5 px-3 font-medium text-right">Proposed</th>
                    <th className="py-2.5 px-3 font-medium text-right">Margin</th>
                    <th className="py-2.5 px-3 font-medium text-right">Stock</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
                  {submissions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-12 text-center text-[#6B675E] dark:text-[#9A968E]"
                      >
                        No supplier product submissions yet.
                      </td>
                    </tr>
                  ) : (
                    submissions.map((item) => {
                      const retail = item.approvedPriceMinor ?? item.proposedPriceMinor;
                      const m = calculatePricingMetrics(item.costMinor, retail, 15);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-[#171716]/[0.03] dark:hover:bg-white/[0.03]"
                        >
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#171716] dark:text-[#F3F1EC]">
                              {item.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                              {item.sku} · {item.categoryName || 'Uncategorized'}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <p className="text-[#171716] dark:text-[#F3F1EC]">
                              {item.supplierCompany}
                            </p>
                            <p className="font-mono text-[10px] text-[#6B675E] dark:text-[#9A968E]">
                              {item.supplierEmail}
                            </p>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#5C5851] dark:text-[#A4A097]">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  STATUS_DOT[item.status] || 'bg-[#6B675E]'
                                }`}
                              />
                              <span>
                                {LISTING_STATUS_LABELS[item.status as ListingStatus] || item.status}
                              </span>
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C5851] dark:text-[#A4A097]">
                            {formatCurrency(item.costMinor)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                            {formatCurrency(retail)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C5851] dark:text-[#A4A097]">
                            {m.marginPct.toFixed(1)}%
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C5851] dark:text-[#A4A097]">
                            {item.stock}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {item.status !== 'listed' && (
                                <button
                                  type="button"
                                  disabled={instantBusyId === item.id}
                                  onClick={() => instantApproveAndList(item)}
                                  className={`h-7 px-2.5 rounded-[3px] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${BTN_APPROVE}`}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>{instantBusyId === item.id ? 'Listing…' : 'Approve Live'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openReviewModal(item)}
                                className={`h-7 px-2.5 rounded-[3px] text-[11px] font-semibold cursor-pointer ${BTN_PRIMARY}`}
                              >
                                Decide
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteSubmission(item)}
                                aria-label={`Delete ${item.sku}`}
                                className="h-7 w-7 rounded-[3px] border border-[#171716]/15 dark:border-white/15 inline-flex items-center justify-center text-[#6B675E] dark:text-[#9A968E] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </section>
          )}

          {tab === 'suppliers' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-mono text-[#6B675E] dark:text-[#9A968E]">
                  {suppliers.length} registered partner accounts
                </p>
                <button
                  type="button"
                  onClick={() => setNewSupplierOpen(true)}
                  className={`h-8 px-3 rounded-[3px] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${BTN_PRIMARY}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Supplier</span>
                </button>
              </div>
              <div className="rounded-sm glass-surface overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.035] dark:bg-white/[0.035] text-[10px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                      <th className="py-2.5 px-4 font-medium">Company / Contact</th>
                      <th className="py-2.5 px-3 font-medium">Email / City</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 px-3 font-medium text-right">Listings</th>
                      <th className="py-2.5 px-3 font-medium text-right">Live</th>
                      <th className="py-2.5 px-4 font-medium text-right">Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
                    {suppliers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-12 text-center text-[#6B675E] dark:text-[#9A968E]"
                        >
                          No suppliers onboarded yet.
                        </td>
                      </tr>
                    ) : (
                      suppliers.map((s) => (
                        <tr
                          key={s.id}
                          className="hover:bg-[#171716]/[0.03] dark:hover:bg-white/[0.03]"
                        >
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#171716] dark:text-[#F3F1EC]">
                              {s.companyName}
                            </p>
                            <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                              {s.contactName}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-mono text-[11px] text-[#5C5851] dark:text-[#A4A097]">
                              {s.email}
                            </p>
                            <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                              {s.warehouseCity || '—'} {s.gstNumber ? `· ${s.gstNumber}` : ''}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase text-[#5C5851] dark:text-[#A4A097]">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  STATUS_DOT[s.status] || 'bg-[#6B675E]'
                                }`}
                              />
                              <span>{s.status}</span>
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C5851] dark:text-[#A4A097]">
                            {s.totalListings}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                            {s.listedProducts}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleSupplierStatus(s)}
                                className="h-7 px-2.5 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-[11px] font-mono text-[#5C5851] dark:text-[#A4A097] hover:text-[#171716] dark:hover:text-[#F3F1EC] hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
                              >
                                {s.status === 'suspended' ? 'Restore' : 'Suspend'}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteSupplier(s)}
                                aria-label={`Delete supplier ${s.companyName}`}
                                className="h-7 w-7 rounded-[3px] border border-[#171716]/15 dark:border-white/15 inline-flex items-center justify-center text-[#6B675E] dark:text-[#9A968E] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(tab === 'products' || tab === 'categories') && (
            <AdminCatalogSection
              mode={tab}
              products={products}
              categories={categories}
              onRefresh={async () => {
                bumpCatalogVersion();
                await loadAll();
              }}
              onNotify={showToast}
            />
          )}

          {tab === 'orders' && (
            <section className="rounded-sm glass-surface overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.035] dark:bg-white/[0.035] text-[10px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                    <th className="py-2.5 px-4 font-medium">Order</th>
                    <th className="py-2.5 px-3 font-medium">Customer</th>
                    <th className="py-2.5 px-3 font-medium text-right">Total</th>
                    <th className="py-2.5 px-3 font-medium">Payment</th>
                    <th className="py-2.5 px-3 font-medium">Fulfilment</th>
                    <th className="py-2.5 px-4 font-medium">Tracking Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
                  {orders.map((ord) => (
                    <tr
                      key={ord.id}
                      className="hover:bg-[#171716]/[0.03] dark:hover:bg-white/[0.03]"
                    >
                      <td className="py-3 px-4">
                        <p className="font-mono font-medium text-[#171716] dark:text-[#F3F1EC]">
                          {ord.orderNumber}
                        </p>
                        <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                          {new Date(ord.createdAt).toLocaleDateString('en-IN')} · {ord.items.length}{' '}
                          items
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="text-[#171716] dark:text-[#F3F1EC]">{ord.shippingName}</p>
                        <p className="text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                          {ord.shippingCity}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                        {formatCurrency(ord.totalMinor)}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={ord.paymentStatus}
                          onChange={(e) =>
                            updateOrderStatus(ord, { paymentStatus: e.target.value })
                          }
                          className={SELECT_COMPACT}
                        >
                          <option value="paid">paid</option>
                          <option value="cod_pending">cod_pending</option>
                          <option value="refunded">refunded</option>
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={ord.fulfilmentStatus}
                          onChange={(e) =>
                            updateOrderStatus(ord, { fulfilmentStatus: e.target.value })
                          }
                          className={SELECT_COMPACT}
                        >
                          <option value="confirmed">confirmed</option>
                          <option value="processing">processing</option>
                          <option value="shipped">shipped</option>
                          <option value="delivered">delivered</option>
                          <option value="cancelled">cancelled</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 min-w-[180px]">
                          <input
                            type="text"
                            value={trackingDrafts[ord.id] ?? ord.trackingNote ?? ''}
                            onChange={(e) =>
                              setTrackingDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                            }
                            placeholder="AWB / status note"
                            className="h-7 flex-1 min-w-0 px-2 rounded-[3px] bg-white/85 dark:bg-white/[0.05] border border-[#171716]/15 dark:border-white/15 text-[11px] text-[#171716] dark:text-[#F3F1EC] focus:outline-none focus:border-[#3B66F5]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateOrderStatus(ord, {
                                trackingNote: (
                                  trackingDrafts[ord.id] ??
                                  ord.trackingNote ??
                                  ''
                                ).trim(),
                              })
                            }
                            className="h-7 px-2 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-[10px] font-mono text-[#5C5851] dark:text-[#A4A097] hover:text-[#171716] dark:hover:text-[#F3F1EC] hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {orders.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-12 text-center text-[#6B675E] dark:text-[#9A968E]"
                      >
                        No orders recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          )}

          {tab === 'users' && (
            <section className="rounded-sm glass-surface overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.035] dark:bg-white/[0.035] text-[10px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                    <th className="py-2.5 px-4 font-medium">User / Email</th>
                    <th className="py-2.5 px-3 font-medium">Provider</th>
                    <th className="py-2.5 px-3 font-medium text-right">Orders</th>
                    <th className="py-2.5 px-3 font-medium text-right">Spent</th>
                    <th className="py-2.5 px-4 font-medium">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-[#171716]/[0.03] dark:hover:bg-white/[0.03]">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#171716] dark:text-[#F3F1EC]">{u.name}</p>
                        <p className="font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                          {u.email}
                          {u.supplierCompany ? ` · ${u.supplierCompany}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] uppercase text-[#6B675E] dark:text-[#9A968E]">
                        {u.authProvider}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C5851] dark:text-[#A4A097]">
                        {u.orderCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                        {formatCurrency(u.totalSpentMinor)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            value={u.role}
                            disabled={u.id === user.id}
                            onChange={(e) => updateUserRole(u, e.target.value)}
                            className={`${SELECT_COMPACT} disabled:opacity-50`}
                          >
                            <option value="customer">customer</option>
                            <option value="supplier">supplier</option>
                            <option value="admin">admin</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(u);
                              setResetPassword('');
                            }}
                            aria-label={`Reset password for ${u.email}`}
                            className="h-7 w-7 rounded-[3px] border border-[#171716]/15 dark:border-white/15 inline-flex items-center justify-center text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC] cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {tab === 'payments' && (
            <section className="rounded-sm glass-surface overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.035] dark:bg-white/[0.035] text-[10px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                    <th className="py-2.5 px-4 font-medium">Gateway Order ID</th>
                    <th className="py-2.5 px-3 font-medium">Customer</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                    <th className="py-2.5 px-4 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
                  {payments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-12 text-center text-[#6B675E] dark:text-[#9A968E]"
                      >
                        No payment attempts logged yet.
                      </td>
                    </tr>
                  ) : (
                    payments.map((pay) => (
                      <tr
                        key={pay.id}
                        className="hover:bg-[#171716]/[0.03] dark:hover:bg-white/[0.03]"
                      >
                        <td className="py-3 px-4 font-mono text-[11px]">
                          <p className="text-[#171716] dark:text-[#F3F1EC]">{pay.providerOrderId}</p>
                          <p className="text-[#6B675E] dark:text-[#9A968E]">
                            {pay.orderNumber || 'No order'} · {pay.provider}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="text-[#171716] dark:text-[#F3F1EC]">{pay.customerName}</p>
                          <p className="font-mono text-[10px] text-[#6B675E] dark:text-[#9A968E]">
                            {pay.customerEmail}
                          </p>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] uppercase text-[#5C5851] dark:text-[#A4A097]">
                          {pay.status}
                          {pay.failureReason ? ` (${pay.failureReason})` : ''}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                          {formatCurrency(pay.amountMinor)}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                          {new Date(pay.createdAt).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          )}

          {tab === 'subscribers' && (
            <section className="rounded-sm glass-surface overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.035] dark:bg-white/[0.035] text-[10px] font-mono uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                    <th className="py-2.5 px-4 font-medium">Email</th>
                    <th className="py-2.5 px-3 font-medium">Source</th>
                    <th className="py-2.5 px-3 font-medium">Subscribed</th>
                    <th className="py-2.5 px-4 font-medium text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171716]/8 dark:divide-white/8">
                  {subscribers.map((sub) => (
                    <tr
                      key={sub.id}
                      className="hover:bg-[#171716]/[0.03] dark:hover:bg-white/[0.03]"
                    >
                      <td className="py-3 px-4 font-mono text-[#171716] dark:text-[#F3F1EC]">
                        {sub.email}
                      </td>
                      <td className="py-3 px-3 text-[#6B675E] dark:text-[#9A968E]">{sub.source}</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#6B675E] dark:text-[#9A968E]">
                        {new Date(sub.subscribedAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => deleteSubscriber(sub.id)}
                          aria-label={`Remove ${sub.email}`}
                          className="h-7 w-7 rounded-[3px] border border-[#171716]/15 dark:border-white/15 inline-flex items-center justify-center text-[#6B675E] dark:text-[#9A968E] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {subscribers.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-12 text-center text-[#6B675E] dark:text-[#9A968E]"
                      >
                        No newsletter subscribers yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          )}

          {tab === 'exports' && (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  title: 'Full Operational Snapshot (JSON)',
                  desc: 'Stats, products, categories, suppliers, submissions, orders, users.',
                  onClick: () =>
                    triggerDownload(
                      'kova-admin-snapshot.json',
                      JSON.stringify(
                        { stats, products, categories, suppliers, submissions, orders, usersList },
                        null,
                        2
                      ),
                      'application/json'
                    ),
                },
                {
                  title: 'Orders Ledger (CSV)',
                  desc: `${orders.length} orders with customer, payment, and fulfilment states.`,
                  onClick: () =>
                    triggerDownload(
                      'kova-orders.csv',
                      buildCsvDocument(
                        ['Order #', 'Customer', 'City', 'Total INR', 'Payment', 'Fulfilment'],
                        orders.map((o) => [
                          o.orderNumber,
                          o.shippingName,
                          o.shippingCity,
                          (o.totalMinor / 100).toFixed(2),
                          o.paymentStatus,
                          o.fulfilmentStatus,
                        ])
                      )
                    ),
                },
                {
                  title: 'Supplier Submissions (CSV)',
                  desc: `${submissions.length} supplier listings with cost and margin status.`,
                  onClick: () =>
                    triggerDownload(
                      'kova-supplier-submissions.csv',
                      buildCsvDocument(
                        ['SKU', 'Name', 'Supplier', 'Status', 'Cost INR', 'Proposed INR', 'Stock'],
                        submissions.map((s) => [
                          s.sku,
                          s.name,
                          s.supplierCompany || '',
                          s.status,
                          (s.costMinor / 100).toFixed(2),
                          (s.proposedPriceMinor / 100).toFixed(2),
                          s.stock,
                        ])
                      )
                    ),
                },
              ].map((exp) => (
                <div
                  key={exp.title}
                  className="p-5 rounded-sm glass-surface flex flex-col justify-between gap-4"
                >
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#171716] dark:text-[#F3F1EC]">
                      {exp.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-[#5C5851] dark:text-[#A4A097]">{exp.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={exp.onClick}
                    className={`h-8 px-3 rounded-[3px] text-xs font-medium inline-flex items-center gap-2 w-fit cursor-pointer ${BTN_PRIMARY}`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              ))}
            </section>
          )}
        </main>
      </div>

      {/* Review Supplier Submission Modal */}
      {reviewing && (
        <div className="fixed inset-0 z-50 bg-black/45 dark:bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-sm bg-[#F7F5F0]/96 dark:bg-[#17171A]/96 backdrop-blur-xl border border-[#171716]/12 dark:border-white/15 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B675E] dark:text-[#9A968E]">
                  Review Submission · {reviewing.sku}
                </p>
                <h3 className="font-display text-sm font-semibold text-[#171716] dark:text-[#F3F1EC]">
                  {reviewing.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3 p-3 rounded-[3px] bg-[#171716]/[0.035] dark:bg-white/[0.04] border border-[#171716]/10 dark:border-white/10 font-mono">
                <div>
                  <p className="text-[10px] text-[#6B675E] dark:text-[#9A968E]">Cost</p>
                  <p className="text-[#171716] dark:text-[#F3F1EC] tabular-nums">
                    {formatCurrency(reviewing.costMinor)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#6B675E] dark:text-[#9A968E]">Proposed</p>
                  <p className="text-[#171716] dark:text-[#F3F1EC] tabular-nums">
                    {formatCurrency(reviewing.proposedPriceMinor)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#6B675E] dark:text-[#9A968E]">Stock / MOQ</p>
                  <p className="text-[#171716] dark:text-[#F3F1EC] tabular-nums">
                    {reviewing.stock} / {reviewing.moq}
                  </p>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Approved Storefront Retail Price (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={reviewPriceRupees}
                  onChange={(e) => setReviewPriceRupees(e.target.value)}
                  className={`${INPUT} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Feedback Note to Supplier
                </label>
                <textarea
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional pricing rationale or requested edits"
                  className="w-full px-3 py-2 rounded-[3px] bg-white/85 dark:bg-white/[0.05] border border-[#171716]/15 dark:border-white/15 text-xs text-[#171716] dark:text-[#F3F1EC] focus:outline-none focus:border-[#3B66F5]"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-[#5C5851] dark:text-[#A4A097] cursor-pointer">
                <input
                  type="checkbox"
                  checked={reviewFeatured}
                  onChange={(e) => setReviewFeatured(e.target.checked)}
                />
                <span>Mark as featured when publishing live</span>
              </label>
            </div>
            <div className="px-5 py-3.5 border-t border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.03] dark:bg-white/[0.03] flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={reviewBusy}
                onClick={() => submitReview('reject')}
                className="h-8 px-3 rounded-[3px] border border-[#EF4444]/35 text-[#991B1B] dark:text-[#FCA5A5] text-[11px] font-medium hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/35 cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={reviewBusy}
                onClick={() => submitReview('request_changes')}
                className="h-8 px-3 rounded-[3px] border border-[#D97706]/35 text-[#92400E] dark:text-[#FCD34D] text-[11px] font-medium hover:bg-[#FEF3C7] dark:hover:bg-[#78350F]/35 cursor-pointer"
              >
                Request Changes
              </button>
              <button
                type="button"
                disabled={reviewBusy}
                onClick={() => submitReview('approve')}
                className="h-8 px-3 rounded-[3px] border border-[#171716]/20 dark:border-white/20 text-[#171716] dark:text-[#F3F1EC] text-[11px] font-medium hover:bg-[#171716]/8 dark:hover:bg-white/10 cursor-pointer"
              >
                Approve Only
              </button>
              <button
                type="button"
                disabled={reviewBusy}
                onClick={() => submitReview('list_to_store')}
                className={`h-8 px-3.5 rounded-[3px] text-[11px] font-semibold cursor-pointer ${BTN_APPROVE}`}
              >
                Approve & List Live
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Supplier Modal */}
      {newSupplierOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 dark:bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSupplier}
            className="w-full max-w-md rounded-sm bg-[#F7F5F0]/96 dark:bg-[#17171A]/96 backdrop-blur-xl border border-[#171716]/12 dark:border-white/15 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#171716] dark:text-[#F3F1EC]">
                Provision Supplier Account
              </h3>
              <button
                type="button"
                onClick={() => setNewSupplierOpen(false)}
                className="text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Company Name
                </label>
                <input
                  required
                  value={supForm.companyName}
                  onChange={(e) => setSupForm((s) => ({ ...s, companyName: e.target.value }))}
                  className={INPUT}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Contact Name
                </label>
                <input
                  required
                  value={supForm.contactName}
                  onChange={(e) => setSupForm((s) => ({ ...s, contactName: e.target.value }))}
                  className={INPUT}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Login Email
                </label>
                <input
                  type="email"
                  required
                  value={supForm.email}
                  onChange={(e) => setSupForm((s) => ({ ...s, email: e.target.value }))}
                  className={INPUT}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                  Initial Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={supForm.password}
                  onChange={(e) => setSupForm((s) => ({ ...s, password: e.target.value }))}
                  className={INPUT}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                    City
                  </label>
                  <input
                    value={supForm.warehouseCity}
                    onChange={(e) => setSupForm((s) => ({ ...s, warehouseCity: e.target.value }))}
                    className={INPUT}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                    GST
                  </label>
                  <input
                    value={supForm.gstNumber}
                    onChange={(e) => setSupForm((s) => ({ ...s, gstNumber: e.target.value }))}
                    className={`${INPUT} font-mono uppercase`}
                  />
                </div>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.03] dark:bg-white/[0.03] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewSupplierOpen(false)}
                className="h-8 px-3 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-xs text-[#5C5851] dark:text-[#A4A097] hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={supBusy}
                className={`h-8 px-4 rounded-[3px] text-xs font-semibold cursor-pointer disabled:opacity-50 ${BTN_PRIMARY}`}
              >
                {supBusy ? 'Creating…' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset User Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 dark:bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleResetUserPassword}
            className="w-full max-w-sm rounded-sm bg-[#F7F5F0]/96 dark:bg-[#17171A]/96 backdrop-blur-xl border border-[#171716]/12 dark:border-white/15 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#171716]/10 dark:border-white/10 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#171716] dark:text-[#F3F1EC]">
                Set Password
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-[#6B675E] dark:text-[#9A968E] font-mono break-all">
                {resetTarget.email}
              </p>
              <div>
                <label className="block text-[11px] font-medium text-[#5C5851] dark:text-[#A4A097] mb-1">
                  New Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  className={INPUT}
                />
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#171716]/10 dark:border-white/10 bg-[#171716]/[0.03] dark:bg-white/[0.03] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="h-8 px-3 rounded-[3px] border border-[#171716]/15 dark:border-white/15 text-xs text-[#5C5851] dark:text-[#A4A097] hover:bg-[#171716]/6 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetBusy}
                className={`h-8 px-4 rounded-[3px] text-xs font-semibold cursor-pointer disabled:opacity-50 ${BTN_PRIMARY}`}
              >
                {resetBusy ? 'Saving…' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
