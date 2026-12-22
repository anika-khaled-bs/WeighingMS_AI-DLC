import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

/**
 * Credential hashing — the security core of operator identity.
 *
 * ⚠️  **A PIN HAS VERY LOW ENTROPY.**
 *
 * A six-digit PIN is one of a million possibilities. Against a stolen database,
 * the KDF cost parameter is the *only* thing standing between an attacker and every
 * operator's PIN — there is no password complexity to fall back on. That is why the
 * cost below is deliberately expensive and must not be lowered to improve login
 * latency.
 *
 * See ADR-5 for the choice of scrypt and the parameters.
 */

export interface KdfParams {
  /** CPU/memory cost. Must be a power of two. */
  readonly N: number;
  /** Block size. */
  readonly r: number;
  /** Parallelisation. */
  readonly p: number;
}

/**
 * scrypt parameters.
 *
 * N=2^16, r=8, p=1 costs roughly 64 MB and ~100 ms on station-class hardware.
 * That is slow enough to make a million-candidate PIN search expensive, and fast
 * enough that an operator does not notice at a login prompt.
 *
 * `maxmem` must be raised above Node's 32 MB default or scrypt refuses to run at
 * this cost — a detail that silently pushes people toward weaker parameters.
 */
export const DEFAULT_KDF_PARAMS: KdfParams = { N: 65536, r: 8, p: 1 };

const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

export interface StoredCredential {
  readonly kdf: 'scrypt';
  readonly salt: string;
  readonly hash: string;
  readonly params: KdfParams;
}

function maxmemFor(params: KdfParams): number {
  // scrypt needs ~128 * N * r bytes; give it headroom.
  return 256 * params.N * params.r;
}

/**
 * Hash a PIN for storage.
 *
 * The PIN is never returned, never logged, and exists in memory only for the
 * duration of this call.
 */
export async function hashPin(
  pin: string,
  params: KdfParams = DEFAULT_KDF_PARAMS,
): Promise<StoredCredential> {
  const salt = randomBytes(SALT_LENGTH);
  const derived = await scrypt(pin, salt, KEY_LENGTH, {
    ...params,
    maxmem: maxmemFor(params),
  });
  return {
    kdf: 'scrypt',
    salt: salt.toString('base64'),
    hash: derived.toString('base64'),
    params,
  };
}

/**
 * Verify a PIN against a stored credential.
 *
 * **Constant-time comparison.** A `===` on the derived keys would leak information
 * through timing: an attacker measuring response times could recover the hash byte
 * by byte. `timingSafeEqual` is not a formality here.
 */
export async function verifyPin(
  pin: string,
  stored: StoredCredential,
): Promise<boolean> {
  const salt = Buffer.from(stored.salt, 'base64');
  const expected = Buffer.from(stored.hash, 'base64');
  const derived = await scrypt(pin, salt, expected.length, {
    ...stored.params,
    maxmem: maxmemFor(stored.params),
  });
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

/**
 * Perform a dummy verification taking comparable time to a real one.
 *
 * Used when the badge is unknown. Without it, an unknown badge returns in
 * microseconds while a known one takes ~100 ms — and that difference is a **badge
 * enumeration oracle**: an attacker can discover valid badge ids by timing alone,
 * no matter how carefully the error messages are worded.
 *
 * Generic refusal messages are necessary but not sufficient; this closes the other
 * half.
 */
export async function wasteTimeLikeVerification(
  params: KdfParams = DEFAULT_KDF_PARAMS,
): Promise<void> {
  await scrypt('decoy', randomBytes(SALT_LENGTH), KEY_LENGTH, {
    ...params,
    maxmem: maxmemFor(params),
  });
}

/**
 * One-way digest of a badge id, for rate-limit bookkeeping.
 *
 * The rate-limit table must not store badge ids in clear: it would otherwise be a
 * list of valid badges sitting beside the credential table, and badges are an
 * authentication factor.
 */
export function badgeDigest(badgeId: string): string {
  return createHash('sha256').update(badgeId).digest('base64');
}
