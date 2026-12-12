import bcrypt from 'bcryptjs';

/**
 * bcrypt work factor: each +1 doubles the time to hash and to guess. 10 takes
 * roughly 100 ms here, which is slow for an attacker and fine for one login.
 */
export const BCRYPT_ROUNDS = 10;

export function hashPassword(password: string, rounds = BCRYPT_ROUNDS): Promise<string> {
  return bcrypt.hash(password, rounds);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
