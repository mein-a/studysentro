import type { User } from '../types/user'
import { supabase } from './cloud'
import { clearLocalCopy, pull } from './sync'
import { read, write } from './store'

/** Where the signed-in user's details are cached so `current()` can answer immediately. */
const CACHE_KEY = 'ss.cloudUser'

const sb = () => {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

/** Builds the app's User from a profile row (or, if there is none yet, the sign-up details). */
async function loadUser(authUser: {
  id: string
  email?: string
  user_metadata?: Record<string, unknown>
}): Promise<User> {
  const { data } = await sb()
    .from('profiles')
    .select('first_name,last_name,email')
    .eq('id', authUser.id)
    .maybeSingle()
  const meta = authUser.user_metadata ?? {}
  const user: User = {
    id: authUser.id,
    firstName: data?.first_name ?? String(meta.first_name ?? ''),
    lastName: data?.last_name ?? String(meta.last_name ?? ''),
    email: data?.email || authUser.email || '',
  }
  write(CACHE_KEY, user)
  return user
}

/** Thrown when an account exists but its email has not been verified yet; the page then asks for the code. */
export class NeedsVerification extends Error {
  email: string
  constructor(email: string) {
    super('Enter the 6-digit code we emailed you.')
    this.email = email
  }
}

/** Friendlier wording for the errors Supabase Auth returns. */
const friendly = (message: string): string => {
  if (/already registered|already been registered/i.test(message))
    return 'An account with this email already exists.'
  if (/invalid login|invalid credentials/i.test(message)) return 'Incorrect email or password.'
  if (/email not confirmed/i.test(message))
    return 'Please confirm your email first (check your inbox), then log in.'
  if (/rate limit/i.test(message)) return 'Too many attempts. Please wait a moment and try again.'
  return message
}

/** Same functions as the local stand-in in authService.ts, but backed by Supabase Auth and the database. */
export const cloudAuth = {
  /** The cached user (the app confirms it with Supabase in `restoreSession` when it opens). */
  current(): User | null {
    return read<User | null>(CACHE_KEY, null)
  },

  /** Creates an account. If the project requires email confirmation, explains that instead of logging in. */
  async register(details: {
    firstName: string
    lastName: string
    email: string
    password: string
  }): Promise<User> {
    const { data, error } = await sb().auth.signUp({
      email: details.email.trim().toLowerCase(),
      password: details.password,
      options: {
        data: { first_name: details.firstName.trim(), last_name: details.lastName.trim() },
      },
    })
    if (error) throw new Error(friendly(error.message))
    // Supabase hides "already registered" by returning a user with no identities.
    if (data.user && data.user.identities?.length === 0)
      throw new Error('An account with this email already exists.')
    // The project asks for email verification: a code was emailed, the page asks for it.
    if (!data.session || !data.user) throw new NeedsVerification(details.email.trim().toLowerCase())
    const user = await loadUser(data.user)
    await pull(user.id)
    return user
  },

  /** Logs in and loads the user's data from the database. */
  async login(email: string, password: string): Promise<User> {
    const { data, error } = await sb().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error && /email not confirmed/i.test(error.message)) {
      await sb().auth.resend({ type: 'signup', email: email.trim().toLowerCase() })
      throw new NeedsVerification(email.trim().toLowerCase())
    }
    if (error || !data.user)
      throw new Error(friendly(error?.message ?? 'Incorrect email or password.'))
    const user = await loadUser(data.user)
    await pull(user.id)
    return user
  },

  /** Checks the 6-digit code from the email. On success the account is verified and logged in. */
  async verifyEmail(email: string, code: string): Promise<User> {
    const { data, error } = await sb().auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.replace(/\s/g, ''),
      type: 'signup',
    })
    if (error || !data.user || !data.session)
      throw new Error(
        /expired|invalid/i.test(error?.message ?? '')
          ? 'That code is wrong or has expired. Check it or ask for a new one.'
          : friendly(error?.message ?? 'Could not verify the code.'),
      )
    const user = await loadUser(data.user)
    await pull(user.id)
    return user
  },

  /** Sends a new code to the same email address. */
  async resendCode(email: string): Promise<void> {
    const { error } = await sb().auth.resend({ type: 'signup', email: email.trim().toLowerCase() })
    if (error) throw new Error(friendly(error.message))
  },

  /** Logs out and removes the local copy of the data from this device. */
  logout(): void {
    const user = read<User | null>(CACHE_KEY, null)
    localStorage.removeItem(CACHE_KEY)
    if (user) clearLocalCopy(user.id)
    void sb().auth.signOut()
  },

  /** Saves a changed name (shown at once; the database is updated in the background). */
  updateProfile(userId: string, profile: { firstName: string; lastName: string }): User {
    const user: User = {
      ...read<User>(CACHE_KEY, null as never),
      firstName: profile.firstName.trim(),
      lastName: profile.lastName.trim(),
    }
    write(CACHE_KEY, user)
    void sb()
      .from('profiles')
      .update({ first_name: user.firstName, last_name: user.lastName })
      .eq('id', userId)
    return user
  },

  /** Changes the password after checking the current one. */
  async changePassword(
    _userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const email = read<User | null>(CACHE_KEY, null)?.email ?? ''
    const check = await sb().auth.signInWithPassword({ email, password: currentPassword })
    if (check.error) throw new Error('Current password is incorrect.')
    const { error } = await sb().auth.updateUser({ password: newPassword })
    if (error) throw new Error(friendly(error.message))
  },
}

/**
 * Called once when the app opens: checks that the saved Supabase login is still valid and refreshes the
 * local copy of the data. Returns the user, or null when nobody is logged in.
 */
export async function restoreSession(): Promise<User | null> {
  const { data } = await sb().auth.getSession()
  if (!data.session) {
    localStorage.removeItem(CACHE_KEY)
    return null
  }
  const user = read<User | null>(CACHE_KEY, null) ?? (await loadUser(data.session.user))
  try {
    await pull(user.id) // when offline this fails; the local copy is used as it is
  } catch {
    /* keep working from the local copy */
  }
  return user
}
