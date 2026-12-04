import { beginLoading, resolveLoadingLabel } from '../lib/loadingBus'

// The only product API transport. No Django cookie/password fallback.
export function createApiClient({ getSession, refreshSession, getWorkspaceId, fetchImpl = fetch, baseUrl = '', onUnauthorized }) {
  return async function api(path, options = {}) {
    const { showLoading, silentLoading, loadingMessage, ...fetchOptions } = options
    const method = String(fetchOptions.method || 'GET').toUpperCase()
    const shouldShowLoading =
      showLoading === true || (silentLoading !== true && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method))
    const endLoading = shouldShowLoading
      ? beginLoading(loadingMessage || resolveLoadingLabel(path, method))
      : null

    try {
      const { data, error } = await getSession()
      if (fetchOptions.signal?.aborted) throw fetchOptions.signal.reason || new DOMException('Request cancelled', 'AbortError')
      let session = data?.session
      if ((error || !session?.access_token) && refreshSession) {
        const refreshed = await refreshSession().catch(() => null)
        session = refreshed?.data?.session || null
      }
      if (!session?.access_token) {
        throw Object.assign(new Error('Phiên Supabase đã hết hạn. Vui lòng đăng nhập lại.'), { code: 'AUTH_REQUIRED', status: 401 })
      }
      const headers = { ...(fetchOptions.headers || {}) }
      for (const key of Object.keys(headers)) {
        if (['authorization', 'x-workspace-id', 'x-csrftoken', 'cookie'].includes(key.toLowerCase())) delete headers[key]
      }
      headers.Authorization = `Bearer ${session.access_token}`
      const workspaceId = getWorkspaceId(session.user.id)
      if (workspaceId) headers['X-Workspace-ID'] = workspaceId
      if (!(fetchOptions.body instanceof FormData) && fetchOptions.body !== undefined) headers['Content-Type'] = 'application/json'
      const targetUrl = `${baseUrl.replace(/\/$/, '')}/api/${path}`
      const sendRequest = async (reqHeaders) => {
        try {
          return await fetchImpl(targetUrl, { ...fetchOptions, headers: reqHeaders, credentials: 'omit' })
        } catch (cause) {
          if (cause.name === 'AbortError') throw cause
          throw Object.assign(new Error('Không kết nối được backend. Kiểm tra dịch vụ ở cổng 8000.'), { code: 'NETWORK_ERROR' })
        }
      }
      let response = await sendRequest(headers)
      let payload = await response.json().catch(() => ({}))
      if (response.status === 401 && !String(payload.error?.code || '').startsWith('META_') && refreshSession) {
        const refreshed = await refreshSession().catch(() => null)
        const nextToken = refreshed?.data?.session?.access_token
        if (nextToken && nextToken !== session.access_token) {
          headers.Authorization = `Bearer ${nextToken}`
          response = await sendRequest(headers)
          payload = await response.json().catch(() => ({}))
        }
      }
      if (!response.ok) {
        const errCode = payload.error?.code
        if (response.status === 401 && !String(errCode || '').startsWith('META_')) onUnauthorized?.()
        throw Object.assign(new Error(payload.error?.message || `Yêu cầu thất bại (${response.status}).`), {
          status: response.status, code: errCode,
        })
      }
      return payload
    } finally {
      endLoading?.()
    }
  }
}
