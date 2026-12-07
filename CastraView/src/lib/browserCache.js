import { useCallback, useEffect, useState } from 'react'

const STORAGE_PREFIX = 'castra_cache:'
const memoryCache = new Map()

function safeSessionStorage() {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null
  } catch {
    return null
  }
}

function resolveInitial(initialValue) {
  return typeof initialValue === 'function' ? initialValue() : initialValue
}

/**
 * Đọc dữ liệu đã cache trong bộ nhớ / sessionStorage theo key.
 * Nếu maxAgeMs > 0 và bản ghi đã quá hạn thì tự động bỏ qua.
 */
export function getCachedData(key, maxAgeMs = 0) {
  const fullKey = `${STORAGE_PREFIX}${key}`
  const now = Date.now()

  let entry = memoryCache.get(fullKey)
  if (!entry) {
    const storage = safeSessionStorage()
    if (storage) {
      try {
        const raw = storage.getItem(fullKey)
        if (raw) {
          entry = JSON.parse(raw)
          memoryCache.set(fullKey, entry)
        }
      } catch {
        entry = null
      }
    }
  }

  if (!entry || typeof entry !== 'object' || !('value' in entry)) {
    return { hit: false, value: null }
  }

  if (maxAgeMs > 0 && entry.savedAt && now - entry.savedAt > maxAgeMs) {
    memoryCache.delete(fullKey)
    const storage = safeSessionStorage()
    try {
      storage?.removeItem(fullKey)
    } catch {
      // ignore storage errors
    }
    return { hit: false, value: null }
  }

  return { hit: true, value: entry.value }
}

/**
 * Lưu dữ liệu vào bộ nhớ + sessionStorage.
 */
export function setCachedData(key, value) {
  const fullKey = `${STORAGE_PREFIX}${key}`
  const entry = { value, savedAt: Date.now() }
  memoryCache.set(fullKey, entry)

  const storage = safeSessionStorage()
  if (storage) {
    try {
      storage.setItem(fullKey, JSON.stringify(entry))
    } catch {
      // Bỏ qua nếu sessionStorage đầy hoặc bị chặn
    }
  }
}

/**
 * Xóa các bản ghi cache có key bắt đầu bằng prefix.
 */
export function invalidateCachePrefix(prefix) {
  const fullPrefix = `${STORAGE_PREFIX}${prefix}`
  for (const k of Array.from(memoryCache.keys())) {
    if (k.startsWith(fullPrefix)) {
      memoryCache.delete(k)
    }
  }
  const storage = safeSessionStorage()
  if (storage) {
    try {
      const toRemove = []
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i)
        if (k && k.startsWith(fullPrefix)) {
          toRemove.push(k)
        }
      }
      toRemove.forEach((k) => storage.removeItem(k))
    } catch {
      // ignore
    }
  }
}

/**
 * Xóa toàn bộ cache trình duyệt của CastraVision (dùng khi đăng xuất).
 */
export function clearBrowserCache() {
  invalidateCachePrefix('')
}

/**
 * Hook React giống useState nhưng tự động lưu và khôi phục trạng thái
 * khi người dùng chuyển sang mục khác rồi quay lại.
 */
export function usePersistedState(key, initialValue, maxAgeMs = 0) {
  const [state, setState] = useState(() => {
    const cached = getCachedData(key, maxAgeMs)
    return cached.hit ? cached.value : resolveInitial(initialValue)
  })

  useEffect(() => {
    setCachedData(key, state)
  }, [key, state])

  const setPersistedState = useCallback((updater) => {
    setState((prev) => (typeof updater === 'function' ? updater(prev) : updater))
  }, [])

  return [state, setPersistedState]
}

