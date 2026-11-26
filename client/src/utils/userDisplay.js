/**
 * Derive clean initials from a user object without hardcoding any person name.
 */
export function getUserInitials(user) {
  const source = (user?.name || user?.email || '').trim()
  if (!source) return 'U'

  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

/**
 * Return the logged-in user's display name or email fallback.
 */
export function getUserDisplayName(user) {
  return user?.name?.trim() || user?.email?.trim() || 'Account'
}

/**
 * Return a readable role label for the user's account type.
 */
export function getUserRoleLabel(user) {
  return user?.role === 'admin' ? 'Administrator' : 'District Officer'
}
