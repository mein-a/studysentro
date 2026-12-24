import type { StoredUser, User } from '../types/user'
import { cloudAuth } from './authCloud'
import { cloudEnabled } from './cloud'
import { read, write, uid } from './store'

/*
 * Account handling.
 *
 * `localAuth` is a stand-in that keeps accounts in this browser (passwords are salted and hashed, but this is
 * NOT real security). When Supabase is connected (see .env.example) `cloudAuth` from authCloud.ts is used
 * instead; it has the same functions, so the pages do not change.
 */

const USERS_KEY = 'ss.users' // list of all accounts on this browser
const SESSION_KEY = 'ss.session' // id of the account that is logged in

/** Turns a password (plus a random salt) into an unreadable fingerprint using SHA-256. */
async function hashPassword(password: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(salt + password)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Removes the password fields so the rest of the app only gets safe user details. */
function toPublicUser({ passwordHash: _hash, salt: _salt, ...user }: StoredUser): User {
  return user
}

/** Checks a new password. Returns a message describing the problem, or '' when the password is fine. */
export function validatePassword(password: string): string {
  if (password.length < 8) return 'Use at least 8 characters.'
  if (!/\d/.test(password)) return 'Include at least one number.'
  if (!/[a-zA-Z]/.test(password)) return 'Include at least one letter.'
  return ''
}

/** True when the text looks like an email address (something@something.something). */
export function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

const localAuth = {
  /** The account that is logged in right now, or null. Used when the page first loads. */
  current(): User | null {
    const sessionId = read<string | null>(SESSION_KEY, null)
    const account = read<StoredUser[]>(USERS_KEY, []).find((u) => u.id === sessionId)
    return account ? toPublicUser(account) : null
  },

  /** Creates an account and logs it in. Throws if the email is already used. */
  async register(details: {
    firstName: string
    lastName: string
    email: string
    password: string
  }): Promise<User> {
    const users = read<StoredUser[]>(USERS_KEY, [])
    const email = details.email.trim().toLowerCase()
    if (users.some((u) => u.email === email)) {
      throw new Error('An account with this email already exists.')
    }

    const salt = uid()
    const account: StoredUser = {
      id: uid(),
      firstName: details.firstName.trim(),
      lastName: details.lastName.trim(),
      email,
      salt,
      passwordHash: await hashPassword(details.password, salt),
    }
    write(USERS_KEY, [...users, account])
    write(SESSION_KEY, account.id)
    return toPublicUser(account)
  },

  /** Logs in with an email and password. Throws a single vague error so it does not reveal which part was wrong. */
  async login(email: string, password: string): Promise<User> {
    const account = read<StoredUser[]>(USERS_KEY, []).find(
      (u) => u.email === email.trim().toLowerCase(),
    )
    if (!account || account.passwordHash !== (await hashPassword(password, account.salt))) {
      throw new Error('Incorrect email or password.')
    }
    write(SESSION_KEY, account.id)
    return toPublicUser(account)
  },

  /** Ends the session (the account itself stays saved). */
  logout(): void {
    localStorage.removeItem(SESSION_KEY)
  },

  /** Saves a changed first/last name and returns the updated user. */
  updateProfile(userId: string, profile: { firstName: string; lastName: string }): User {
    const users = read<StoredUser[]>(USERS_KEY, []).map((u) =>
      u.id === userId
        ? { ...u, firstName: profile.firstName.trim(), lastName: profile.lastName.trim() }
        : u,
    )
    write(USERS_KEY, users)
    return toPublicUser(users.find((u) => u.id === userId)!)
  },

  /** Changes the password after checking the current one. Throws if the current password is wrong. */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const users = read<StoredUser[]>(USERS_KEY, [])
    const account = users.find((u) => u.id === userId)
    if (!account || account.passwordHash !== (await hashPassword(currentPassword, account.salt))) {
      throw new Error('Current password is incorrect.')
    }
    const salt = uid() // a fresh salt for the new password
    const passwordHash = await hashPassword(newPassword, salt)
    write(
      USERS_KEY,
      users.map((u) => (u.id === userId ? { ...u, salt, passwordHash } : u)),
    )
  },
}

/** The account functions the pages use: Supabase Auth when it is connected, otherwise the local stand-in. */
export const authService: typeof localAuth = cloudEnabled ? cloudAuth : localAuth

/** Email verification (6-digit code). Only Supabase accounts need it; the local stand-in never asks. */
export const emailVerification = {
  enabled: cloudEnabled,
  verify: (email: string, code: string) => cloudAuth.verifyEmail(email, code),
  resend: (email: string) => cloudAuth.resendCode(email),
}
export { NeedsVerification } from './authCloud'
