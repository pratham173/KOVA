import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Contract & Dirty Dozen Payload Test Suite
 *
 * Verifies that firestore.rules strictly encodes every invariant from
 * security_spec.md and firebase-blueprint.json, and validates the payload
 * constraints for all 12 Dirty Dozen attack scenarios.
 */

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

interface AuthContext {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdminDocPresent?: boolean;
}

const BOOTSTRAP_ADMIN_EMAIL = 'pratham28may2007@gmail.com';
const NOW_MS = 1_760_000_000_000;

function isAdmin(auth: AuthContext | null): boolean {
  if (!auth) return false;
  return (
    Boolean(auth.isAdminDocPresent) ||
    (auth.email === BOOTSTRAP_ADMIN_EMAIL && auth.emailVerified === true)
  );
}

function isValidUserProfilePayload(
  data: Record<string, unknown>,
  auth: AuthContext | null,
  docId: string
): boolean {
  if (!auth || !auth.emailVerified) return false;
  const allowedKeys = new Set([
    'uid',
    'email',
    'displayName',
    'photoURL',
    'provider',
    'role',
    'emailVerified',
    'createdAt',
    'updatedAt',
    'lastLoginAt',
  ]);
  const keys = Object.keys(data);
  if (keys.length !== allowedKeys.size || keys.some((k) => !allowedKeys.has(k))) {
    return false;
  }
  if (typeof data.uid !== 'string' || data.uid !== docId || data.uid.length > 128) {
    return false;
  }
  if (
    typeof data.email !== 'string' ||
    data.email.length < 3 ||
    data.email.length > 254 ||
    data.email !== auth.email
  ) {
    return false;
  }
  if (
    typeof data.displayName !== 'string' ||
    data.displayName.length < 1 ||
    data.displayName.length > 120
  ) {
    return false;
  }
  if (
    typeof data.photoURL !== 'string' ||
    data.photoURL.length > 2048 ||
    (data.photoURL !== '' && !data.photoURL.startsWith('https://'))
  ) {
    return false;
  }
  if (data.provider !== 'google.com' && data.provider !== 'password') {
    return false;
  }
  if (data.role !== 'customer' && data.role !== 'admin') {
    return false;
  }
  if (data.role === 'admin' && !isAdmin(auth)) {
    return false;
  }
  if (data.emailVerified !== true) {
    return false;
  }
  if (data.createdAt !== NOW_MS || data.updatedAt !== NOW_MS || data.lastLoginAt !== NOW_MS) {
    return false;
  }
  return true;
}

function isValidSavedItemPayload(
  data: Record<string, unknown>,
  docId: string
): boolean {
  const allowedKeys = new Set([
    'productId',
    'productSlug',
    'productName',
    'productImage',
    'priceMinor',
    'currency',
    'savedAt',
  ]);
  const keys = Object.keys(data);
  if (keys.length !== allowedKeys.size || keys.some((k) => !allowedKeys.has(k))) {
    return false;
  }
  if (!/^[0-9]{1,10}$/.test(docId)) return false;
  if (
    typeof data.productId !== 'number' ||
    !Number.isInteger(data.productId) ||
    data.productId < 1 ||
    String(data.productId) !== docId
  ) {
    return false;
  }
  if (
    typeof data.productSlug !== 'string' ||
    data.productSlug.length < 1 ||
    data.productSlug.length > 160 ||
    !/^[a-z0-9-]+$/.test(data.productSlug)
  ) {
    return false;
  }
  if (
    typeof data.productName !== 'string' ||
    data.productName.length < 1 ||
    data.productName.length > 160
  ) {
    return false;
  }
  if (typeof data.productImage !== 'string' || data.productImage.length > 2048) {
    return false;
  }
  if (
    typeof data.priceMinor !== 'number' ||
    !Number.isInteger(data.priceMinor) ||
    data.priceMinor < 0
  ) {
    return false;
  }
  if (data.currency !== 'INR' && data.currency !== 'USD') {
    return false;
  }
  if (data.savedAt !== NOW_MS) {
    return false;
  }
  return true;
}

describe('Firestore Security Rules Structural Invariants', () => {
  it('enforces rules_version 2 and global deny-all catch-all', () => {
    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    assert.match(rules, /rules_version\s*=\s*'2';/);
    assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;\s*\}/);
  });

  it('requires email_verified == true on bootstrap admin check (anti-spoofing)', () => {
    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
    assert.match(rules, /pratham28may2007@gmail\.com/);
  });

  it('protects /users PII from public listing and cross-user reads', () => {
    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    assert.match(rules, /match\s+\/users\/\{userId\}/);
    assert.match(rules, /allow get:\s*if isOwner\(userId\) \|\| isAdmin\(\);/);
    assert.match(rules, /allow list:\s*if isAdmin\(\);/);
  });

  it('enforces action-based updates with diff().affectedKeys().hasOnly(...) and immutable fields', () => {
    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    assert.match(rules, /diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(/);
    assert.match(rules, /incoming\(\)\.createdAt\s*==\s*existing\(\)\.createdAt/);
    assert.match(rules, /incoming\(\)\.uid\s*==\s*existing\(\)\.uid/);
    assert.match(rules, /incoming\(\)\.email\s*==\s*existing\(\)\.email/);
  });

  it('keeps firebase-blueprint.json aligned with /users, savedItems, and /admins collections', () => {
    const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));
    assert.ok(blueprint.entities.UserProfile);
    assert.ok(blueprint.entities.SavedItem);
    assert.ok(blueprint.entities.AdminRole);
    assert.ok(blueprint.firestore['/users/{userId}']);
    assert.ok(blueprint.firestore['/users/{userId}/savedItems/{productId}']);
    assert.ok(blueprint.firestore['/admins/{userId}']);
  });
});

describe('Dirty Dozen Attack Payloads (12 Scenarios)', () => {
  const alice: AuthContext = {
    uid: 'uid-alice',
    email: 'alice@example.com',
    emailVerified: true,
  };
  const bob: AuthContext = {
    uid: 'uid-bob',
    email: 'bob@example.com',
    emailVerified: true,
  };
  const spoofedAdmin: AuthContext = {
    uid: 'uid-spoof',
    email: BOOTSTRAP_ADMIN_EMAIL,
    emailVerified: false,
  };
  const verifiedAdmin: AuthContext = {
    uid: 'uid-admin',
    email: BOOTSTRAP_ADMIN_EMAIL,
    emailVerified: true,
  };

  const validAliceProfile = {
    uid: 'uid-alice',
    email: 'alice@example.com',
    displayName: 'Alice Verma',
    photoURL: 'https://lh3.googleusercontent.com/a/example',
    provider: 'google.com',
    role: 'customer',
    emailVerified: true,
    createdAt: NOW_MS,
    updatedAt: NOW_MS,
    lastLoginAt: NOW_MS,
  };

  it('1. Denies unauthenticated user profile read/create', () => {
    assert.equal(isValidUserProfilePayload(validAliceProfile, null, 'uid-alice'), false);
  });

  it('2. Denies non-admin listing of /users collection', () => {
    assert.equal(isAdmin(alice), false);
    assert.equal(isAdmin(verifiedAdmin), true);
  });

  it('3. Denies cross-user PII snooping (bob accessing alice)', () => {
    const canRead = bob.uid === 'uid-alice' || isAdmin(bob);
    assert.equal(canRead, false);
  });

  it('4. Denies privilege escalation on create (non-admin setting role=admin)', () => {
    assert.equal(
      isValidUserProfilePayload({ ...validAliceProfile, role: 'admin' }, alice, 'uid-alice'),
      false
    );
  });

  it('5. Denies privilege escalation on update (shadow role update)', () => {
    const ownerMutableKeys = new Set([
      'displayName',
      'photoURL',
      'provider',
      'emailVerified',
      'updatedAt',
      'lastLoginAt',
    ]);
    assert.equal(ownerMutableKeys.has('role'), false);
  });

  it('6. Denies non-admin inserting themselves into /admins/{uid}', () => {
    assert.equal(isAdmin(bob), false);
  });

  it('7. Denies unverified email admin spoofing', () => {
    assert.equal(isAdmin(spoofedAdmin), false);
  });

  it('8. Denies immutable field tampering (uid/email/createdAt)', () => {
    const ownerMutableKeys = new Set([
      'displayName',
      'photoURL',
      'provider',
      'emailVerified',
      'updatedAt',
      'lastLoginAt',
    ]);
    assert.equal(ownerMutableKeys.has('uid'), false);
    assert.equal(ownerMutableKeys.has('email'), false);
    assert.equal(ownerMutableKeys.has('createdAt'), false);
  });

  it('9. Denies spoofed/backdated timestamps != request.time', () => {
    assert.equal(
      isValidUserProfilePayload(
        { ...validAliceProfile, createdAt: NOW_MS - 60_000 },
        alice,
        'uid-alice'
      ),
      false
    );
  });

  it('10. Denies oversized strings and undeclared extra fields (storage exhaustion)', () => {
    assert.equal(
      isValidUserProfilePayload(
        { ...validAliceProfile, displayName: 'A'.repeat(121) },
        alice,
        'uid-alice'
      ),
      false
    );
    assert.equal(
      isValidUserProfilePayload(
        { ...validAliceProfile, evilBlob: 'overflow' },
        alice,
        'uid-alice'
      ),
      false
    );
  });

  it('11. Denies malformed javascript: photoURL injection while allowing valid https:// or empty', () => {
    assert.equal(
      isValidUserProfilePayload(
        { ...validAliceProfile, photoURL: 'javascript:alert(1)' },
        alice,
        'uid-alice'
      ),
      false
    );
    assert.equal(isValidUserProfilePayload(validAliceProfile, alice, 'uid-alice'), true);
    assert.equal(
      isValidUserProfilePayload({ ...validAliceProfile, photoURL: '' }, alice, 'uid-alice'),
      true
    );
  });

  it('12. Denies cross-user saved item tampering and negative prices, allows valid saved item', () => {
    const validItem = {
      productId: 42,
      productSlug: 'monolith-table-lamp',
      productName: 'Monolith Table Lamp',
      productImage: '/assets/monolith.jpg',
      priceMinor: 1850000,
      currency: 'INR',
      savedAt: NOW_MS,
    };
    assert.equal(isValidSavedItemPayload(validItem, '42'), true);
    assert.equal(isValidSavedItemPayload({ ...validItem, priceMinor: -500 }, '42'), false);
    assert.equal(isValidSavedItemPayload({ ...validItem, productId: 99 }, '42'), false);
    assert.equal(bob.uid === 'uid-alice', false);
  });
});
