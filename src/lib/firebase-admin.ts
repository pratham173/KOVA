import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Auth, DecodedIdToken } from 'firebase-admin/auth';

const AUTH_APP_NAME = 'kova-firebase-auth';
const GOOGLE_X509_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedAuth: Auth | null = null;
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

/**
 * Resolves the Firebase Project ID strictly from server-side configuration
 * (FIREBASE_PROJECT_ID env var first, then reading only `projectId` from the
 * runtime firebase-applet-config.json file without bundling client API keys
 * into server artifacts like api/index.mjs).
 */
export function resolveFirebaseProjectId(): string | undefined {
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PROJECT_ID.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }

  let dir = process.cwd();
  try {
    dir = path.dirname(fileURLToPath(import.meta.url));
  } catch {
    // Fallback to process.cwd()
  }

  const candidates = [
    path.resolve(dir, '../../firebase-applet-config.json'),
    path.resolve(dir, '../firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];

  for (const configPath of candidates) {
    try {
      if (fs.existsSync(configPath)) {
        const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
          projectId?: string;
        };
        const projectId = parsed.projectId?.trim();
        if (projectId && projectId !== 'remixed-project-id') {
          return projectId;
        }
      }
    } catch {
      // Ignore unreadable optional config file
    }
  }

  return undefined;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const json = Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(json) as T;
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3600;
}

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }

  const response = await fetch(GOOGLE_X509_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Google public certificates (${response.status}).`);
  }
  const certs = (await response.json()) as Record<string, string>;
  const maxAgeSec = parseMaxAgeSeconds(response.headers.get('cache-control'));
  cachedCerts = {
    certs,
    expiresAt: now + maxAgeSec * 1000,
  };
  return certs;
}

/**
 * Cryptographically verifies a Firebase ID token (RS256 JWT) directly against
 * Google's official Secure Token x509 public keys using Node's native crypto.
 * Works identically on Vercel, Cloud Run, and local Node with zero GCP IAM/ADC setup.
 */
export function verifyFirebaseJwtWithCerts(
  idToken: string,
  projectId: string,
  certs: Record<string, string>,
  nowSec = Math.floor(Date.now() / 1000)
): DecodedIdToken {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256') {
    throw new Error(`Unexpected Firebase ID token algorithm: ${String(header.alg)}`);
  }
  if (!header.kid || !certs[header.kid]) {
    throw new Error('Firebase ID token signing key ("kid") is not recognized.');
  }

  const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadB64);

  const signingInput = `${headerB64}.${payloadB64}`;
  const signature = Buffer.from(sigB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(signingInput);
  verifier.end();

  const isSignatureValid = verifier.verify(certs[header.kid], signature);
  if (!isSignatureValid) {
    throw new Error('Firebase ID token signature verification failed.');
  }

  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (payload.aud !== projectId) {
    throw new Error(
      `Firebase ID token audience mismatch (expected "${projectId}", got "${String(payload.aud)}").`
    );
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error(
      `Firebase ID token issuer mismatch (expected "${expectedIssuer}", got "${String(payload.iss)}").`
    );
  }

  const sub = payload.sub;
  if (typeof sub !== 'string' || sub.length === 0 || sub.length > 128) {
    throw new Error('Firebase ID token subject ("sub") is invalid.');
  }

  const exp = typeof payload.exp === 'number' ? payload.exp : 0;
  const iat = typeof payload.iat === 'number' ? payload.iat : 0;
  const authTime = typeof payload.auth_time === 'number' ? payload.auth_time : 0;
  const clockSkewSec = 300;

  if (exp <= nowSec - clockSkewSec) {
    throw new Error('Firebase ID token has expired.');
  }
  if (iat > nowSec + clockSkewSec) {
    throw new Error('Firebase ID token was issued in the future.');
  }
  if (authTime > nowSec + clockSkewSec) {
    throw new Error('Firebase ID token auth_time is in the future.');
  }

  return {
    ...payload,
    uid: sub,
    sub,
    aud: projectId,
    iss: expectedIssuer,
    exp,
    iat,
    auth_time: authTime,
  } as DecodedIdToken;
}

/**
 * Lazily loads and initializes a dedicated Firebase Admin Auth app scoped
 * explicitly to the resolved projectId.
 */
export async function getAdminAuth(): Promise<Auth> {
  if (cachedAuth) {
    return cachedAuth;
  }

  const projectId = resolveFirebaseProjectId();
  const [{ initializeApp, getApps }, { getAuth }] = await Promise.all([
    import('firebase-admin/app'),
    import('firebase-admin/auth'),
  ]);

  const existingApp = getApps().find((app) => app.name === AUTH_APP_NAME);
  const app =
    existingApp ?? initializeApp(projectId ? { projectId } : undefined, AUTH_APP_NAME);

  cachedAuth = getAuth(app);
  return cachedAuth;
}

function isTokenValidationRejection(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  return (
    code === 'auth/id-token-expired' ||
    code === 'auth/id-token-revoked' ||
    code === 'auth/argument-error'
  );
}

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken> {
  const projectId = resolveFirebaseProjectId();

  try {
    const auth = await getAdminAuth();
    return await auth.verifyIdToken(idToken);
  } catch (adminError) {
    const adminMsg = adminError instanceof Error ? adminError.message : String(adminError);
    const shouldFallback =
      Boolean(projectId) &&
      (!isTokenValidationRejection(adminError) ||
        adminMsg.includes('Failed to determine project ID') ||
        adminMsg.includes('metadata.google.internal'));

    if (!shouldFallback || !projectId) {
      throw adminError;
    }

    console.warn('Firebase Admin verifyIdToken fell back to native x509 verifier.');
    const certs = await fetchGooglePublicCerts();
    return verifyFirebaseJwtWithCerts(idToken, projectId, certs);
  }
}
