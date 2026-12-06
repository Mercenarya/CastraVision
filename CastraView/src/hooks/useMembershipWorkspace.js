import { useCallback, useEffect, useRef, useState } from 'react'

export function useMembershipWorkspace({ workspaceId, userId, service, query, enabled = true }) {
  const [state, setState] = useState({ key: '', data: null, error: '', loading: true })
  const request = useRef(null)
  const scope = `${userId}:${workspaceId}`
  const queryKey = JSON.stringify(query)
  const identity = `${userId}:${workspaceId}:${queryKey}`
  const refresh = useCallback(async () => {
    if (!enabled) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState(previous => ({ key: identity, scope, data: previous.scope === scope ? previous.data : null, error: '', loading: !previous.data || previous.key !== identity }))
    try {
      const options = { signal: controller.signal }
      const [personnel, teams, recruitment] = await Promise.all([
        service.listWorkspacePersonnel(JSON.parse(queryKey), options), service.listTeams(options), service.getRecruitmentSettings(options),
      ])
      if (!controller.signal.aborted && request.current === controller) {
        setState({ key: identity, scope, data: { personnel, teams: teams.items, recruitment }, error: '', loading: false })
      }
    } catch (error) {
      if (error?.name !== 'AbortError' && request.current === controller && !controller.signal.aborted) {
        setState(previous => ({ key: identity, scope, data: previous.scope === scope ? previous.data : null, error: error.message, loading: false }))
      }
    }
  }, [enabled, identity, scope, queryKey, service])
  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void refresh() })
    return () => { active = false; request.current?.abort() }
  }, [refresh])
  useEffect(() => {
    const update = () => { if (document.visibilityState === 'visible') void refresh() }
    const timer = setInterval(update, 30000)
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => { clearInterval(timer); window.removeEventListener('focus', update); document.removeEventListener('visibilitychange', update) }
  }, [refresh])
  return { ...(state.key === identity ? state : { data: state.scope === scope ? state.data : null, loading: true, error: '' }), refresh }
}
