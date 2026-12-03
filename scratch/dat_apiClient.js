// The only product API transport. No Django cookie/password fallback.
export function createApiClient({ getSession, getWorkspaceId, fetchImpl = fetch, baseUrl = '', onUnauthorized }) {
  return async function api(path, options = {}) {
    const { data, error } = await getSession()
    if (options.signal?.aborted) throw options.signal.reason || new DOMException('Request cancelled', 'AbortError')
    const session = data?.session
    if (error || !session?.access_token) {
      throw Object.assign(new Error('Phi├¬n Supabase ─æ├ú hß║┐t hß║ín. Vui l├▓ng ─æ─âng nhß║¡p lß║íi.'), { code: 'AUTH_REQUIRED', status: 401 })
    }
    const headers = { ...(options.headers || {}) }
    for (const key of Object.keys(headers)) {
      if (['authorization', 'x-workspace-id', 'x-csrftoken', 'cookie'].includes(key.toLowerCase())) delete headers[key]
    }
    headers.Authorization = `Bearer ${session.access_token}`
    const workspaceId = getWorkspaceId(session.user.id)
    if (workspaceId) headers['X-Workspace-ID'] = workspaceId
    if (!(options.body instanceof FormData) && options.body !== undefined) headers['Content-Type'] = 'application/json'
    let response
    try {
      response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/api/${path}`, { ...options, headers, credentials: 'omit' })
    } catch (cause) {
      if (cause.name === 'AbortError') throw cause
      throw Object.assign(new Error('Kh├┤ng kß║┐t nß╗æi ─æ╞░ß╗úc backend. Kiß╗âm tra dß╗ïch vß╗Ñ ß╗ƒ cß╗òng 8000.'), { code: 'NETWORK_ERROR' })
    }
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      if (response.status === 401) onUnauthorized?.()
      throw Object.assign(new Error(payload.error?.message || `Y├¬u cß║ºu thß║Ñt bß║íi (${response.status}).`), {
        status: response.status, code: payload.error?.code,
      })
    }
    return payload
  }
}
