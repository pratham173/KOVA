import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { Product } from '../types/store';

export interface FirebaseProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  provider: 'google.com' | 'password';
  role: 'customer' | 'admin';
  emailVerified: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  lastLoginAt: Timestamp | null;
}

export interface SavedStudioItem {
  productId: number;
  productSlug: string;
  productName: string;
  productImage: string;
  priceMinor: number;
  currency: 'INR' | 'USD';
  savedAt: Timestamp | null;
}

function sanitizeDisplayName(rawName: string | null | undefined, email: string): string {
  const candidate = (rawName || email.split('@')[0] || 'KOVA Member').trim();
  return candidate.slice(0, 120) || 'KOVA Member';
}

function sanitizePhotoUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://')) return '';
  return trimmed.slice(0, 2048);
}

function sanitizeAssetImage(rawUrl: string | null | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://') && !trimmed.startsWith('/')) return '';
  return trimmed.slice(0, 2048);
}

function resolveProvider(fbUser: FirebaseUser): 'google.com' | 'password' {
  const hasGoogle = fbUser.providerData.some((p) => p.providerId === 'google.com');
  return hasGoogle ? 'google.com' : 'password';
}

/**
 * Syncs an authenticated Firebase / Google SSO user's profile to Firestore
 * under /users/{uid}, adhering strictly to firebase-blueprint.json invariants.
 */
export async function syncGoogleUserProfileToFirestore(
  fbUser: FirebaseUser
): Promise<FirebaseProfileDoc | null> {
  if (!fbUser.email || !fbUser.emailVerified) {
    return null;
  }

  const profilePath = `users/${fbUser.uid}`;
  const profileRef = doc(db, 'users', fbUser.uid);

  const displayName = sanitizeDisplayName(fbUser.displayName, fbUser.email);
  const photoURL = sanitizePhotoUrl(fbUser.photoURL);
  const provider = resolveProvider(fbUser);

  let existingSnap;
  try {
    existingSnap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (!existingSnap.exists()) {
    try {
      await setDoc(profileRef, {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName,
        photoURL,
        provider,
        role: 'customer',
        emailVerified: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, profilePath);
    }
  } else {
    try {
      await updateDoc(profileRef, {
        displayName,
        photoURL,
        provider,
        emailVerified: true,
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, profilePath);
    }
  }

  try {
    const refreshed = await getDoc(profileRef);
    return refreshed.exists() ? (refreshed.data() as FirebaseProfileDoc) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }
}

export function subscribeToUserProfile(
  uid: string,
  onData: (profile: FirebaseProfileDoc | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const profilePath = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => {
      onData(snapshot.exists() ? (snapshot.data() as FirebaseProfileDoc) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, profilePath);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToSavedItems(
  uid: string,
  onData: (items: SavedStudioItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const listPath = `users/${uid}/savedItems`;
  const q = query(collection(db, 'users', uid, 'savedItems'), orderBy('savedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedStudioItem[] = snapshot.docs.map((d) => d.data() as SavedStudioItem);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, listPath);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveStudioItemToFirestore(uid: string, product: Product): Promise<void> {
  const itemPath = `users/${uid}/savedItems/${product.id}`;
  const slug = product.slug
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 160);

  const currency: 'INR' | 'USD' = product.currency === 'USD' ? 'USD' : 'INR';

  try {
    await setDoc(doc(db, 'users', uid, 'savedItems', String(product.id)), {
      productId: Math.trunc(product.id),
      productSlug: slug || `item-${product.id}`,
      productName: product.name.trim().slice(0, 160) || 'Studio Object',
      productImage: sanitizeAssetImage(product.images[0] || ''),
      priceMinor: Math.max(0, Math.trunc(product.priceMinor)),
      currency,
      savedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, itemPath);
  }
}

export async function removeSavedStudioItemFromFirestore(
  uid: string,
  productId: number
): Promise<void> {
  const itemPath = `users/${uid}/savedItems/${productId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedItems', String(productId)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, itemPath);
  }
}
