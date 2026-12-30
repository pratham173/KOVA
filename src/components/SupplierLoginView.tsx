import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { KovaStepMark } from './Navbar';
import type { SupplierProfile, UserProfile } from '../types/store';

const INPUT_CLASS =
  'w-full h-11 px-3.5 rounded-[3px] bg-white dark:bg-[#1E1E22] border border-[#171716]/15 dark:border-white/15 text-sm text-[#171716] dark:text-[#F3F1EC] placeholder:text-[#7B766C] dark:placeholder:text-[#8E8A81] focus:outline-none focus:border-[#3B66F5] transition-colors';

interface AuthPayload {
  token: string;
  user: UserProfile;
  supplier: SupplierProfile;
}

export function SupplierLoginView() {
  const { user, authReady, navigate, theme, toggleTheme, applyAuthenticatedSession, showToast } =
    useStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [warehouseCity, setWarehouseCity] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (authReady && user?.role === 'supplier') {
      navigate('/supplier', { replace: true });
    }
  }, [authReady, navigate, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim().includes('@')) {
      setError('Please enter a valid business email address.');
      return;
    }
    if (mode === 'register' && companyName.trim().length < 2) {
      setError('Please enter your company or studio name.');
      return;
    }
    if (mode === 'register' && contactName.trim().length < 2) {
      setError('Please enter the primary contact name.');
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        mode === 'login'
          ? await apiFetch<AuthPayload>('/api/supplier/login', {
              method: 'POST',
              body: JSON.stringify({ email: email.trim(), password }),
            })
          : await apiFetch<AuthPayload>('/api/supplier/register', {
              method: 'POST',
              body: JSON.stringify({
                companyName: companyName.trim(),
                contactName: contactName.trim(),
                email: email.trim(),
                password,
                phone: phone.trim(),
                gstNumber: gstNumber.trim(),
                warehouseCity: warehouseCity.trim(),
              }),
            });

      applyAuthenticatedSession(payload.user, payload.token);
      showToast(
        mode === 'register'
          ? `Welcome to Supplier Central, ${payload.supplier.companyName}.`
          : `Signed in as ${payload.supplier.companyName}.`,
        'success'
      );
      navigate('/supplier', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Unable to authenticate supplier credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#E6E1D8] dark:bg-[#0E0E10] text-[#171716] dark:text-[#F3F1EC] transition-colors">
      {/* Top Contextual Bar */}
      <header className="h-14 border-b border-[#171716]/10 dark:border-white/10 bg-[#F7F5F0] dark:bg-[#17171A] px-4 sm:px-8 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2.5 text-sm font-display font-bold tracking-tight cursor-pointer"
        >
          <KovaStepMark className="w-6 h-4 text-[#171716] dark:text-[#F3F1EC]" />
          <span>KOVA</span>
          <span className="text-[#6B675E] dark:text-[#A4A097] font-normal">·</span>
          <span className="font-sans text-xs font-medium tracking-wide uppercase text-[#5C5851] dark:text-[#A4A097]">
            Supplier Central
          </span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-8 h-8 rounded-[3px] border border-[#171716]/12 dark:border-white/12 flex items-center justify-center hover:bg-[#171716]/6 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5851] dark:text-[#A4A097] hover:text-[#171716] dark:hover:text-[#F3F1EC] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Store</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[1fr_440px] gap-8 lg:gap-12 items-start">
          {/* Editorial Left Column */}
          <div className="hidden lg:block pt-6">
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#5C5851] dark:text-[#A4A097]">
              Partner Operations Console
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] leading-[1.08] text-[#171716] dark:text-[#F3F1EC]">
              Track every product to be listed, wholesale cost, and live retail pricing.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#5C5851] dark:text-[#A4A097] max-w-md">
              Submit SKUs for merchandising review, manage wholesale margins and stock levels,
              monitor storefront demand, and respond to catalogue revision notes in one workspace.
            </p>

            <div className="mt-10 pt-8 border-t border-[#171716]/12 dark:border-white/10 grid grid-cols-3 gap-6">
              <div>
                <p className="text-xs text-[#6B675E] dark:text-[#9A968E]">Listing Pipeline</p>
                <p className="mt-1 font-display text-xl font-bold text-[#171716] dark:text-[#F3F1EC]">
                  Draft → Live
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B675E] dark:text-[#9A968E]">Pricing Clarity</p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#171716] dark:text-[#F3F1EC]">
                  15% Fee
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B675E] dark:text-[#9A968E]">Demand Sync</p>
                <p className="mt-1 font-display text-xl font-bold text-[#171716] dark:text-[#F3F1EC]">
                  Real-time
                </p>
              </div>
            </div>
          </div>

          {/* Auth Card */}
          <section className="w-full bg-[#F7F5F0] dark:bg-[#17171A] border border-[#171716]/12 dark:border-white/12 rounded-sm p-6 sm:p-8">
            <div className="flex items-center gap-6 border-b border-[#171716]/10 dark:border-white/10 mb-6">
              <button
                type="button"
                data-testid="supplier-tab-login"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'border-[#3B66F5] text-[#171716] dark:text-[#F3F1EC]'
                    : 'border-transparent text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC]'
                }`}
              >
                Supplier Sign In
              </button>
              <button
                type="button"
                data-testid="supplier-tab-register"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'border-[#3B66F5] text-[#171716] dark:text-[#F3F1EC]'
                    : 'border-transparent text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC]'
                }`}
              >
                Register Partner
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 px-3.5 py-2.5 rounded-[3px] bg-[#FEE2E2] dark:bg-[#7F1D1D]/35 border border-[#EF4444]/30 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label
                      htmlFor="sup-company"
                      className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1.5"
                    >
                      Company / Studio Name
                    </label>
                    <input
                      id="sup-company"
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Jaipur Stone Workshop"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="sup-contact"
                        className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1.5"
                      >
                        Contact Name
                      </label>
                      <input
                        id="sup-contact"
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Full name"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="sup-phone"
                        className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1.5"
                      >
                        Phone (Optional)
                      </label>
                      <input
                        id="sup-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98..."
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="sup-city"
                        className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1.5"
                      >
                        Warehouse City
                      </label>
                      <input
                        id="sup-city"
                        type="text"
                        value={warehouseCity}
                        onChange={(e) => setWarehouseCity(e.target.value)}
                        placeholder="e.g. Jaipur"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="sup-gst"
                        className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1.5"
                      >
                        GST / Tax ID (Optional)
                      </label>
                      <input
                        id="sup-gst"
                        type="text"
                        value={gstNumber}
                        onChange={(e) => setGstNumber(e.target.value)}
                        placeholder="22AAAAA0000A1Z5"
                        className={`${INPUT_CLASS} font-mono uppercase`}
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="sup-email"
                  className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1.5"
                >
                  Business Email
                </label>
                <input
                  id="sup-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="partner@studio.com"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="sup-password"
                  className="block text-xs font-medium text-[#5C5851] dark:text-[#A4A097] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="sup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 8 characters'}
                    className={`${INPUT_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B675E] dark:text-[#9A968E] hover:text-[#171716] dark:hover:text-[#F3F1EC] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                data-testid="supplier-auth-submit"
                className="w-full h-11 mt-2 rounded-[3px] bg-[#3B66F5] hover:bg-[#2A53DC] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {submitting
                    ? mode === 'login'
                      ? 'Signing in…'
                      : 'Creating supplier account…'
                    : mode === 'login'
                    ? 'Enter Supplier Portal'
                    : 'Create Supplier Account'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            {mode === 'login' ? (
              <p className="mt-4 text-xs text-[#5C5851] dark:text-[#A4A097] flex items-center justify-between gap-2">
                <span>New supplier partner?</span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className="font-semibold text-[#3B66F5] dark:text-[#7BA1FF] hover:underline cursor-pointer"
                >
                  Create a supplier account
                </button>
              </p>
            ) : (
              <p className="mt-4 text-xs text-[#5C5851] dark:text-[#A4A097] flex items-center justify-between gap-2">
                <span>Already have supplier credentials?</span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="font-semibold text-[#3B66F5] dark:text-[#7BA1FF] hover:underline cursor-pointer"
                >
                  Sign in here
                </button>
              </p>
            )}

            <p className="mt-4 pt-4 border-t border-[#171716]/10 dark:border-white/10 text-[11px] leading-relaxed text-[#6B675E] dark:text-[#9A968E]">
              Supplier accounts are separate from customer storefront accounts. Products submitted
              here stay in review until approved and listed to the KOVA storefront.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
