import { InvalidCredentialsError } from '../errors.js';
import type { LoginInput } from './auth.schema.js';
import type { LoginResult } from './auth.types.js';
import { hashPassword, verifyPassword } from './password.js';
import type { TokenService } from './token.service.js';
import type { UserRepository } from './user.repository.js';

/**
 * Compared against when the username is unknown, so a wrong username takes as
 * long as a wrong password and response times don't reveal which users exist.
 */
const dummyHash = hashPassword('not-a-real-password');

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: TokenService,
  ) {}

  async login({ username, password }: LoginInput): Promise<LoginResult> {
    const user = this.users.findByUsername(username);
    const matches = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
    // One error for both cases, for the same reason as the dummy hash.
    if (!user || !matches) throw new InvalidCredentialsError();

    const authUser = { id: user.id, username: user.username };
    return {
      token: this.tokens.sign(authUser),
      tokenType: 'Bearer',
      expiresIn: this.tokens.ttlSeconds,
      user: authUser,
    };
  }
}
