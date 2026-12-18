/** A signed-in person, as the rest of the app sees them (never includes the password). */
export interface User {
  id: string
  firstName: string
  lastName: string
  email: string
}

/** What is actually saved for an account: the user plus a salted password hash. */
export interface StoredUser extends User {
  passwordHash: string
  salt: string
}
