import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { AuthUser } from './auth.types.js';

const ALGORITHM = 'HS256';
const ISSUER = 'production-order-dashboard';
const AUDIENCE = 'production-order-dashboard-api';

/** The claims a token must carry to be accepted. */
const claimsSchema = z.object({
  sub: z.string().regex(/^\d+$/),
  username: z.string().min(1),
});

export interface TokenServiceOptions {
  secret: string;
  ttlSeconds: number;
  /** Clock, injectable so tests can expire tokens. */
  now: () => Date;
}

/** Signs and checks the API's JWTs (HMAC-SHA256, shared secret). */
export class TokenService {
  constructor(private readonly options: TokenServiceOptions) {}

  get ttlSeconds(): number {
    return this.options.ttlSeconds;
  }

  sign(user: AuthUser): string {
    const iat = this.nowSeconds();
    return jwt.sign({ username: user.username, iat }, this.options.secret, {
      algorithm: ALGORITHM,
      subject: String(user.id),
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn: this.options.ttlSeconds,
    });
  }

  /** The token's user, or `undefined` if it is malformed, tampered with or expired. */
  verify(token: string): AuthUser | undefined {
    try {
      const payload = jwt.verify(token, this.options.secret, {
        // Pinned, so a token cannot pick a weaker algorithm (or "none").
        algorithms: [ALGORITHM],
        issuer: ISSUER,
        audience: AUDIENCE,
        clockTimestamp: this.nowSeconds(),
      });
      const claims = claimsSchema.safeParse(payload);
      if (!claims.success) return undefined;
      return { id: Number(claims.data.sub), username: claims.data.username };
    } catch {
      return undefined;
    }
  }

  private nowSeconds(): number {
    return Math.floor(this.options.now().getTime() / 1000);
  }
}
