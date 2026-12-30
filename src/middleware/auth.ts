import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { and, eq, gt } from 'drizzle-orm';
import { verifyFirebaseIdToken } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { suppliers, userSessions, users } from '../db/schema.ts';
import { getAdminEmailAllowlist } from '../db/seed.ts';
import { hashSessionToken } from '../server/paymentCrypto.ts';

export const SESSION_COOKIE_NAME = 'kova_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: string;
  authProvider: string;
}

export interface DbSupplier {
  id: number;
  userId: number;
  companyName: string;
  contactName: string;
  status: string;
}

export interface AuthRequest extends Request {
  dbUser?: DbUser;
  supplierProfile?: DbSupplier;
  authToken?: string;
  guestCartToken?: string;
}

function isSecureRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || '').toLowerCase();
  return req.secure || proto.split(',')[0].trim() === 'https';
}

export function setSessionCookie(req: Request, res: Response, rawToken: string): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
    'HttpOnly',
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'Max-Age=0', 'HttpOnly'];
  if (isSecureRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function parseSessionCookie(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name !== SESSION_COOKIE_NAME) continue;
    const raw = part.slice(idx + 1).trim();
    if (!raw) return null;
    try {
      const decoded = decodeURIComponent(raw);
      return decoded.startsWith('ksess_') ? decoded : null;
    } catch {
      return null;
    }
  }
  return null;
}

function isTrustedCookieOrigin(req: Request): boolean {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
    return true;
  }

  // Custom header set by same-origin fetch clients (cannot be sent cross-site without CORS)
  if (req.headers['x-requested-with'] === 'fetch') {
    return true;
  }

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (!origin || !host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

function extractAuthToken(req: Request): { token: string | null; fromCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) {
      return { token: bearer, fromCookie: false };
    }
  }

  const cookieToken = parseSessionCookie(req);
  if (cookieToken && isTrustedCookieOrigin(req)) {
    return { token: cookieToken, fromCookie: true };
  }

  return { token: null, fromCookie: false };
}

export async function createSessionForUser(userId: number): Promise<string> {
  const rawToken = `ksess_${crypto.randomBytes(32).toString('hex')}`;
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 1000 * SESSION_MAX_AGE_SECONDS);

  try {
    await db.insert(userSessions).values({
      userId,
      tokenHash,
      expiresAt,
    });
    return rawToken;
  } catch (error) {
    console.error('Failed to create user session:', error);
    throw new Error('Unable to create authentication session.', { cause: error });
  }
}

export async function revokeSessionToken(rawToken: string): Promise<void> {
  if (!rawToken.startsWith('ksess_')) {
    return;
  }
  const tokenHash = hashSessionToken(rawToken);
  try {
    await db.delete(userSessions).where(eq(userSessions.tokenHash, tokenHash));
  } catch (error) {
    console.error('Failed to revoke session token:', error);
  }
}

export async function upsertGoogleUser(
  uid: string,
  email: string,
  name: string,
  emailVerified = false
): Promise<DbUser> {
  const normalizedEmail = email.trim().toLowerCase();
  const displayName = name.trim() || normalizedEmail.split('@')[0] || 'Customer';
  const adminAllowlist = getAdminEmailAllowlist();
  // Only verified Google SSO emails may receive the admin role via allowlist
  const shouldBeAdmin = emailVerified === true && adminAllowlist.has(normalizedEmail);

  try {
    // 1. Check if a user already exists with this exact Firebase UID
    const existingByUid = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existingByUid[0]) {
      const targetRole = shouldBeAdmin ? 'admin' : existingByUid[0].role;
      const [updated] = await db
        .update(users)
        .set({
          name: displayName,
          role: targetRole,
          authProvider: 'google',
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByUid[0].id))
        .returning();

      return {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        authProvider: updated.authProvider,
      };
    }

    // 2. Check if an account already exists with this email (only link when email is verified)
    const existingByEmail = emailVerified
      ? await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1)
      : [];

    if (existingByEmail[0]) {
      const targetRole = shouldBeAdmin ? 'admin' : existingByEmail[0].role;
      const [updated] = await db
        .update(users)
        .set({
          uid,
          name: displayName,
          role: targetRole,
          authProvider: 'google',
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();

      return {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        authProvider: updated.authProvider,
      };
    }

    // 3. Create new Google SSO customer/admin account
    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        name: displayName,
        role: shouldBeAdmin ? 'admin' : 'customer',
        authProvider: 'google',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          name: displayName,
          authProvider: 'google',
          updatedAt: new Date(),
        },
      })
      .returning();

    return {
      id: inserted.id,
      uid: inserted.uid,
      email: inserted.email,
      name: inserted.name,
      role: inserted.role,
      authProvider: inserted.authProvider,
    };
  } catch (error) {
    console.error('Failed to upsert Google user:', error);
    throw new Error('Unable to synchronize user profile.', { cause: error });
  }
}

async function resolveUserFromToken(token: string): Promise<DbUser | null> {
  // 1. Server-issued session token (email/password login)
  if (token.startsWith('ksess_')) {
    const tokenHash = hashSessionToken(token);
    const now = new Date();
    const rows = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        name: users.name,
        role: users.role,
        authProvider: users.authProvider,
      })
      .from(userSessions)
      .innerJoin(users, eq(userSessions.userId, users.id))
      .where(and(eq(userSessions.tokenHash, tokenHash), gt(userSessions.expiresAt, now)))
      .limit(1);

    return rows[0] ?? null;
  }

  // 2. Firebase ID token (Google Sign-In)
  try {
    const decoded = await verifyFirebaseIdToken(token);
    const email = decoded.email || `${decoded.uid}@google.local`;
    const name = decoded.name || email.split('@')[0] || 'Customer';
    return await upsertGoogleUser(decoded.uid, email, name, Boolean(decoded.email_verified));
  } catch {
    return null;
  }
}

export async function optionalAuth(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const guestHeader = req.headers['x-guest-cart-token'];
  if (typeof guestHeader === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(guestHeader)) {
    req.guestCartToken = guestHeader;
  }

  const { token } = extractAuthToken(req);
  if (token) {
    req.authToken = token;
    try {
      const user = await resolveUserFromToken(token);
      if (user) {
        req.dbUser = user;
      }
    } catch (error) {
      console.error('Optional auth verification failed:', error);
    }
  }

  next();
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { token } = extractAuthToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  try {
    const user = await resolveUserFromToken(token);
    if (!user) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    req.dbUser = user;
    req.authToken = token;
    next();
  } catch (error) {
    console.error('Error verifying auth token:', error);
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

export async function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  await requireAuth(req, res, () => {
    if (!req.dbUser || req.dbUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges are required for this action.' });
      return;
    }
    next();
  });
}

export async function requireSupplier(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  await requireAuth(req, res, async () => {
    if (!req.dbUser || req.dbUser.role !== 'supplier') {
      res.status(403).json({ error: 'Supplier account access is required for this workspace.' });
      return;
    }

    try {
      const [supplier] = await db
        .select({
          id: suppliers.id,
          userId: suppliers.userId,
          companyName: suppliers.companyName,
          contactName: suppliers.contactName,
          status: suppliers.status,
        })
        .from(suppliers)
        .where(eq(suppliers.userId, req.dbUser.id))
        .limit(1);

      if (!supplier) {
        res.status(403).json({
          error: 'Supplier profile is not configured yet. Please contact the store administrator.',
        });
        return;
      }

      if (supplier.status === 'suspended') {
        res.status(403).json({
          error: 'This supplier account is suspended. Please contact operations for assistance.',
        });
        return;
      }

      req.supplierProfile = supplier;
      next();
    } catch (error) {
      console.error('Error verifying supplier profile:', error);
      res.status(500).json({ error: 'Unable to verify supplier profile.' });
    }
  });
}
