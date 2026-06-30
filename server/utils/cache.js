const entries = new Map()

function get(key) {
  const entry = entries.get(key)
  if (!entry) return undefined
  if (Date.now() > entry.expiresAt) {
    entries.delete(key)
    return undefined
  }
  return entry.value
}

function set(key, value, ttlMs = 5 * 60 * 1000) {
  entries.set(key, { value, expiresAt: Date.now() + ttlMs })
}

function del(key) {
  entries.delete(key)
}

function invalidate(prefix) {
  for (const key of entries.keys()) {
    if (key.startsWith(prefix)) entries.delete(key)
  }
}

function invalidateForUser(userId) {
  invalidate(`cashflow:${userId}`)
  invalidate(`monthly:${userId}`)
  invalidate(`networth:${userId}`)
}

module.exports = { get, set, del, invalidate, invalidateForUser }
