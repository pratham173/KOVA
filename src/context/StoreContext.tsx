import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  removeSavedStudioItemFromFirestore,
  saveStudioItemToFirestore,
  subscribeToSavedItems,
  syncGoogleUserProfileToFirestore,
  type SavedStudioItem,
} from '../lib/firestoreProfile';
import {
  apiFetch,
  clearGuestItemsBackup,
  getOrCreateGuestToken,
  getSessionToken,
  loadGuestItemsBackup,
  saveGuestItemsBackup,
  setFirebaseIdToken,
  setSessionToken,
} from '../lib/api';
import type { CartState, Product, UserProfile } from '../types/store';

function formatGoogleAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const message = err instanceof Error ? err.message : String(err || '');

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    message.includes('auth/popup-closed-by-user')
  ) {
    return 'Google Sign-In window was closed before completing authentication.';
  }
  if (code === 'auth/popup-blocked' || message.includes('auth/popup-blocked')) {
    return 'Your browser blocked the Google Sign-In popup. Please allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain' || message.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `The domain "${host}" is not authorized for Google Sign-In. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (message) {
    return message;
  }
  return 'Google Sign-In did not complete. Please try again.';
}

const EMPTY_CART: CartState = {
  items: [],
  itemCount: 0,
  totals: {
    subtotalMinor: 0,
    shippingMinor: 0,
    taxMinor: 0,
    totalMinor: 0,
    freeShippingThresholdMinor: 500000,
    remainingForFreeShippingMinor: 500000,
  },
  currency: 'INR',
  adjustments: [],
};

export interface ToastNotification {
  id: number;
  message: string;
  tone: 'neutral' | 'success' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

export type ThemeMode = 'light' | 'dark';

interface StoreContextValue {
  path: string;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (next: ThemeMode) => void;
  user: UserProfile | null;
  firebaseUid: string | null;
  authReady: boolean;
  savedItems: SavedStudioItem[];
  isItemSaved: (productId: number) => boolean;
  toggleSavedItem: (product: Product) => Promise<boolean>;
  cart: CartState;
  cartLoading: boolean;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  toast: ToastNotification | null;
  showToast: (
    message: string,
    tone?: 'neutral' | 'success' | 'error',
    action?: { label: string; onClick: () => void }
  ) => void;
  dismissToast: () => void;
  refreshCart: () => Promise<void>;
  addToCart: (productId: number, quantity?: number, productName?: string) => Promise<boolean>;
  updateCartQuantity: (productId: number, quantity: number) => Promise<void>;
  removeFromCart: (productId: number) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile>;
  signupWithEmail: (name: string, email: string, password: string) => Promise<UserProfile>;
  loginWithGoogle: () => Promise<UserProfile>;
  applyAuthenticatedSession: (profile: UserProfile, token: string | null) => void;
  logout: (redirectTo?: string) => Promise<void>;
  catalogVersion: number;
  bumpCatalogVersion: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [path, setPath] = useState<string>(
    () => window.location.pathname + window.location.search
  );
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });
  const [user, setUser] = useState<UserProfile | null>(null);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<SavedStudioItem[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [cartLoading, setCartLoading] = useState(true);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<ToastNotification | null>(null);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const googleSignInPendingRef = useRef(false);
  const switchingToEmailRef = useRef(false);

  const enrichUserWithFirebase = useCallback(
    (profile: UserProfile, fbUser: FirebaseUser, synced: boolean): UserProfile => ({
      ...profile,
      photoURL: fbUser.photoURL || profile.photoURL,
      emailVerified: fbUser.emailVerified,
      firebaseSynced: synced,
    }),
    []
  );

  const applyThemeDom = useCallback((next: ThemeMode) => {
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    const color = next === 'dark' ? '#0E0E10' : '#E6E1D8';
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute('content', color);
    });
  }, []);

  const setTheme = useCallback(
    (next: ThemeMode) => {
      setThemeState(next);
      try {
        localStorage.setItem('kova_theme', next);
      } catch {
        // ignore storage issues
      }
      applyThemeDom(next);
    },
    [applyThemeDom]
  );

  const toggleTheme = useCallback(() => {
    setThemeState((curr) => {
      const next: ThemeMode = curr === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('kova_theme', next);
      } catch {
        // ignore storage issues
      }
      applyThemeDom(next);
      return next;
    });
  }, [applyThemeDom]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== 'kova_theme') return;
      const next: ThemeMode = e.newValue === 'dark' ? 'dark' : 'light';
      setThemeState(next);
      applyThemeDom(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [applyThemeDom]);

  const showToast = useCallback(
    (
      message: string,
      tone: 'neutral' | 'success' | 'error' = 'neutral',
      action?: { label: string; onClick: () => void }
    ) => {
      setToast({
        id: Date.now(),
        message,
        tone,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
    },
    []
  );

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    if (opts?.replace) {
      window.history.replaceState({}, '', to);
    } else {
      window.history.pushState({}, '', to);
    }
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const syncCartState = useCallback((nextCart: CartState, isSignedIn: boolean) => {
    setCart(nextCart);
    if (!isSignedIn) {
      saveGuestItemsBackup(
        nextCart.items.map((i) => ({ productId: i.productId, quantity: i.quantity }))
      );
    } else {
      clearGuestItemsBackup();
    }
  }, []);

  const refreshCart = useCallback(async () => {
    setCartLoading(true);
    try {
      const data = await apiFetch<{ cart: CartState }>('/api/cart');
      syncCartState(data.cart, Boolean(user));
    } catch (err) {
      console.error('Failed to refresh cart:', err);
    } finally {
      setCartLoading(false);
    }
  }, [syncCartState, user]);

  // Bootstrap authentication: checks existing email session OR Firebase Auth state
  useEffect(() => {
    let active = true;

    async function hydrateEmailSession() {
      const existingSession = getSessionToken();
      try {
        const res = await apiFetch<{ user: UserProfile | null }>(
          '/api/auth/session',
          {},
          existingSession ?? undefined
        );
        if (res.user) {
          if (active) {
            setUser(res.user);
          }
          return true;
        }
        setSessionToken(null);
        return false;
      } catch {
        setSessionToken(null);
        return false;
      }
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        if (switchingToEmailRef.current) {
          return;
        }
        if (active) {
          setFirebaseUid(fbUser.uid);
        }
        // Avoid firing a duplicate /api/auth/google merge while loginWithGoogle() is actively syncing
        if (googleSignInPendingRef.current) {
          return;
        }
        try {
          const idToken = await fbUser.getIdToken();
          setFirebaseIdToken(idToken);
          const [res, firestoreSynced] = await Promise.all([
            apiFetch<{ user: UserProfile; cart: CartState }>(
              '/api/auth/google',
              {
                method: 'POST',
                body: JSON.stringify({
                  guestToken: getOrCreateGuestToken(),
                  guestItems: loadGuestItemsBackup(),
                }),
              },
              idToken
            ),
            syncGoogleUserProfileToFirestore(fbUser)
              .then(() => true)
              .catch((fsErr) => {
                console.error('Firestore profile sync skipped:', fsErr);
                return false;
              }),
          ]);
          if (active) {
            setUser(enrichUserWithFirebase(res.user, fbUser, firestoreSynced));
            syncCartState(res.cart, true);
            setCartLoading(false);
            setAuthReady(true);
          }
          return;
        } catch (err) {
          console.error('Firebase session sync failed:', err);
          setFirebaseIdToken(null);
        }
      } else if (active) {
        setFirebaseUid(null);
        setSavedItems([]);
        if (switchingToEmailRef.current) {
          return;
        }
      }

      const restoredEmail = await hydrateEmailSession();
      if (active) {
        try {
          const cartData = await apiFetch<{ cart: CartState }>('/api/cart');
          syncCartState(cartData.cart, restoredEmail);
        } catch {
          // ignore
        } finally {
          setCartLoading(false);
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [enrichUserWithFirebase, syncCartState]);

  // Attach real-time Firestore savedItems subscription only once Firebase Auth is ready and signed in
  useEffect(() => {
    if (!authReady || !firebaseUid || !auth.currentUser) {
      setSavedItems([]);
      return;
    }

    const unsubscribe = subscribeToSavedItems(
      firebaseUid,
      (items) => {
        setSavedItems(items);
      },
      (err) => {
        console.error('Saved items listener error:', err);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [authReady, firebaseUid]);

  const isItemSaved = useCallback(
    (productId: number) => savedItems.some((item) => item.productId === productId),
    [savedItems]
  );

  const toggleSavedItem = useCallback(
    async (product: Product): Promise<boolean> => {
      if (!firebaseUid || !auth.currentUser) {
        showToast('Sign in with Google to save studio pieces to your Firebase account.', 'neutral', {
          label: 'Sign In',
          onClick: () => navigate(`/login?next=${encodeURIComponent(`/product/${product.slug}`)}`),
        });
        return false;
      }

      const alreadySaved = savedItems.some((item) => item.productId === product.id);
      try {
        if (alreadySaved) {
          await removeSavedStudioItemFromFirestore(firebaseUid, product.id);
          showToast(`Removed ${product.name} from saved pieces.`);
          return false;
        } else {
          await saveStudioItemToFirestore(firebaseUid, product);
          showToast(`Saved ${product.name} to your account.`, 'success', {
            label: 'View Saved',
            onClick: () => navigate('/account'),
          });
          return true;
        }
      } catch {
        showToast('Unable to update saved pieces right now.', 'error');
        return alreadySaved;
      }
    },
    [firebaseUid, navigate, savedItems, showToast]
  );

  const addToCart = useCallback(
    async (productId: number, quantity = 1, productName?: string): Promise<boolean> => {
      try {
        const data = await apiFetch<{ cart: CartState }>('/api/cart/items', {
          method: 'POST',
          body: JSON.stringify({ productId, quantity }),
        });
        syncCartState(data.cart, Boolean(user));
        const label = productName
          ? `${productName} added to cart successfully.`
          : 'Added to cart successfully.';
        showToast(label, 'success', {
          label: 'View Cart',
          onClick: () => navigate('/cart'),
        });
        return true;
      } catch (err: any) {
        showToast(err.message || 'Could not add item to cart.', 'error');
        return false;
      }
    },
    [navigate, showToast, syncCartState, user]
  );

  const updateCartQuantity = useCallback(
    async (productId: number, quantity: number) => {
      try {
        const data = await apiFetch<{ cart: CartState }>(`/api/cart/items/${productId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        });
        syncCartState(data.cart, Boolean(user));
      } catch (err: any) {
        showToast(err.message || 'Could not update item quantity.', 'error');
      }
    },
    [showToast, syncCartState, user]
  );

  const removeFromCart = useCallback(
    async (productId: number) => {
      try {
        const data = await apiFetch<{ cart: CartState }>(`/api/cart/items/${productId}`, {
          method: 'DELETE',
        });
        syncCartState(data.cart, Boolean(user));
      } catch (err: any) {
        showToast(err.message || 'Could not remove item.', 'error');
      }
    },
    [showToast, syncCartState, user]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<UserProfile> => {
      const res = await apiFetch<{ token: string; user: UserProfile; cart: CartState }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            guestToken: getOrCreateGuestToken(),
            guestItems: loadGuestItemsBackup(),
          }),
        }
      );
      switchingToEmailRef.current = true;
      setFirebaseIdToken(null);
      setFirebaseUid(null);
      setSavedItems([]);
      setSessionToken(res.token);
      setUser(res.user);
      syncCartState(res.cart, true);
      if (auth.currentUser) {
        await signOut(auth).catch(() => {});
      }
      switchingToEmailRef.current = false;
      return res.user;
    },
    [syncCartState]
  );

  const signupWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<UserProfile> => {
      const res = await apiFetch<{ token: string; user: UserProfile; cart: CartState }>(
        '/api/auth/signup',
        {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            password,
            guestToken: getOrCreateGuestToken(),
            guestItems: loadGuestItemsBackup(),
          }),
        }
      );
      switchingToEmailRef.current = true;
      setFirebaseIdToken(null);
      setFirebaseUid(null);
      setSavedItems([]);
      setSessionToken(res.token);
      setUser(res.user);
      syncCartState(res.cart, true);
      if (auth.currentUser) {
        await signOut(auth).catch(() => {});
      }
      switchingToEmailRef.current = false;
      return res.user;
    },
    [syncCartState]
  );

  const loginWithGoogle = useCallback(async (): Promise<UserProfile> => {
    googleSignInPendingRef.current = true;
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const fbUser = credential.user;
      const idToken = await fbUser.getIdToken(true);
      setSessionToken(null);
      setFirebaseIdToken(idToken);
      setFirebaseUid(fbUser.uid);

      const [res, firestoreSynced] = await Promise.all([
        apiFetch<{ user: UserProfile; cart: CartState }>(
          '/api/auth/google',
          {
            method: 'POST',
            body: JSON.stringify({
              guestToken: getOrCreateGuestToken(),
              guestItems: loadGuestItemsBackup(),
            }),
          },
          idToken
        ),
        syncGoogleUserProfileToFirestore(fbUser)
          .then(() => true)
          .catch((fsErr) => {
            console.error('Firestore profile sync skipped:', fsErr);
            return false;
          }),
      ]);

      const enrichedUser = enrichUserWithFirebase(res.user, fbUser, firestoreSynced);
      setUser(enrichedUser);
      syncCartState(res.cart, true);
      setCartLoading(false);
      setAuthReady(true);
      return enrichedUser;
    } catch (err) {
      throw new Error(formatGoogleAuthError(err));
    } finally {
      googleSignInPendingRef.current = false;
    }
  }, [enrichUserWithFirebase, syncCartState]);

  const applyAuthenticatedSession = useCallback((profile: UserProfile, token: string | null) => {
    switchingToEmailRef.current = true;
    setFirebaseIdToken(null);
    setFirebaseUid(null);
    setSavedItems([]);
    setSessionToken(token);
    setUser(profile);
    setAuthReady(true);
    if (auth.currentUser) {
      signOut(auth)
        .catch(() => {})
        .finally(() => {
          switchingToEmailRef.current = false;
        });
    } else {
      switchingToEmailRef.current = false;
    }
  }, []);

  const logout = useCallback(async (redirectTo = '/') => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    setFirebaseIdToken(null);
    setSessionToken(null);
    setFirebaseUid(null);
    setSavedItems([]);
    setUser(null);
    const cartData = await apiFetch<{ cart: CartState }>('/api/cart', {}, null).catch(
      () => ({ cart: EMPTY_CART })
    );
    syncCartState(cartData.cart, false);
    showToast('Signed out.');
    navigate(redirectTo);
  }, [navigate, showToast, syncCartState]);

  const bumpCatalogVersion = useCallback(() => {
    setCatalogVersion((v) => v + 1);
  }, []);

  return (
    <StoreContext.Provider
      value={{
        path,
        navigate,
        theme,
        toggleTheme,
        setTheme,
        user,
        firebaseUid,
        authReady,
        savedItems,
        isItemSaved,
        toggleSavedItem,
        cart,
        cartLoading,
        cartOpen,
        setCartOpen,
        toast,
        showToast,
        dismissToast,
        refreshCart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        loginWithEmail,
        signupWithEmail,
        loginWithGoogle,
        applyAuthenticatedSession,
        logout,
        catalogVersion,
        bumpCatalogVersion,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within StoreProvider');
  }
  return ctx;
}
