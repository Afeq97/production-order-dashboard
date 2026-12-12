/** A user as stored, including the bcrypt hash. Never sent to clients. */
export interface UserRecord {
  id: number;
  username: string;
  passwordHash: string;
}

/** Who a valid token says the caller is. */
export interface AuthUser {
  id: number;
  username: string;
}

export interface LoginResult {
  token: string;
  tokenType: 'Bearer';
  /** Seconds until the token expires. */
  expiresIn: number;
  user: AuthUser;
}
