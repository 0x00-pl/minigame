export const API_BASE = import.meta.env.VITE_API_BASE || '/api'

export function fetchWithTimeout(url, ms, init = {}) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  return fetch(url, { ...init, signal: ctrl.signal, cache: 'no-store' })
    .finally(() => clearTimeout(t))
}

export async function getWordsBatch(size = 10, timeoutMs = 2000) {
  const res = await fetchWithTimeout(`${API_BASE}/words?size=${encodeURIComponent(size)}`, timeoutMs)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (!Array.isArray(data?.items)) throw new Error('数据格式不正确')
  return data.items
}
