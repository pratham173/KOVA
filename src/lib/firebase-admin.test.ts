import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  resolveFirebaseProjectId,
  verifyFirebaseJwtWithCerts,
} from './firebase-admin.ts';

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function createSignedJwt(
  privateKey: crypto.KeyObject,
  header: Record<string, unknown>,
  payload: Record<string, unknown>
): string {
  const h = toBase64Url(JSON.stringify(header));
  const p = toBase64Url(JSON.stringify(payload));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${h}.${p}`);
  signer.end();
  const sig = toBase64Url(signer.sign(privateKey));
  return `${h}.${p}.${sig}`;
}

describe('Firebase ID Token Verification', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const projectId = 'healthy-empire-qknl3';
  const nowSec = 1_760_000_000;
  const certs = { 'test-kid-1': publicPem };

  const basePayload = {
    aud: projectId,
    iss: `https://securetoken.google.com/${projectId}`,
    sub: 'firebase-uid-123',
    email: 'customer@example.com',
    email_verified: true,
    name: 'Aarav Mehta',
    iat: nowSec - 60,
    auth_time: nowSec - 60,
    exp: nowSec + 3600,
  };

  it('resolves projectId from embedded firebase-applet-config.json', () => {
    const resolved = resolveFirebaseProjectId();
    assert.equal(resolved, 'healthy-empire-qknl3');
  });

  it('verifies a valid RS256 Firebase ID token and extracts uid/email/name', () => {
    const token = createSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'test-kid-1' },
      basePayload
    );
    const decoded = verifyFirebaseJwtWithCerts(token, projectId, certs, nowSec);
    assert.equal(decoded.uid, 'firebase-uid-123');
    assert.equal(decoded.email, 'customer@example.com');
    assert.equal(decoded.name, 'Aarav Mehta');
  });

  it('rejects a token with tampered signature', () => {
    const token = createSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'test-kid-1' },
      basePayload
    );
    const parts = token.split('.');
    const tamperedPayload = toBase64Url(
      JSON.stringify({ ...basePayload, sub: 'attacker-uid' })
    );
    const tampered = `${parts[0]}.${tamperedPayload}.${parts[2]}`;
    assert.throws(
      () => verifyFirebaseJwtWithCerts(tampered, projectId, certs, nowSec),
      /signature verification failed/
    );
  });

  it('rejects an expired token', () => {
    const token = createSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'test-kid-1' },
      { ...basePayload, exp: nowSec - 600 }
    );
    assert.throws(
      () => verifyFirebaseJwtWithCerts(token, projectId, certs, nowSec),
      /expired/
    );
  });

  it('rejects a token issued for a different Firebase project', () => {
    const token = createSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'test-kid-1' },
      {
        ...basePayload,
        aud: 'wrong-project-id',
        iss: 'https://securetoken.google.com/wrong-project-id',
      }
    );
    assert.throws(
      () => verifyFirebaseJwtWithCerts(token, projectId, certs, nowSec),
      /audience mismatch/
    );
  });
});
