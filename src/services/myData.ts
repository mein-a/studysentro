import { clearLocalCopy } from './sync'
import { supabase } from './cloud'

/** Everything this app keeps in the browser for one person, as one JSON object. */
export function exportMyData(userId: string): Blob {
  const data: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    note: 'Your StudySentro data from this browser. Items still waiting to sync are included.',
  }
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!
    if (!key.startsWith('ss.') || !key.endsWith('.' + userId)) continue
    try {
      data[key.slice(3, -(userId.length + 1))] = JSON.parse(localStorage.getItem(key) ?? 'null')
    } catch {
      /* skip a value that is not JSON */
    }
  }
  return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
}

/**
 * Deletes the person's account and all of their data. With Supabase this calls the database function
 * delete_my_account (migration 0007); the local copy is removed afterwards. In local mode it removes
 * the account from this browser.
 */
export async function deleteMyAccount(userId: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase.rpc('delete_my_account')
    if (error) throw new Error('Could not delete the account: ' + error.message)
    await supabase.auth.signOut()
    localStorage.removeItem('ss.cloudUser')
  } else {
    const users = JSON.parse(localStorage.getItem('ss.users') ?? '[]') as { id: string }[]
    localStorage.setItem('ss.users', JSON.stringify(users.filter((u) => u.id !== userId)))
    localStorage.removeItem('ss.session')
  }
  clearLocalCopy(userId)
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i)!
    if (key.startsWith('ss.') && key.endsWith('.' + userId)) localStorage.removeItem(key)
  }
}
