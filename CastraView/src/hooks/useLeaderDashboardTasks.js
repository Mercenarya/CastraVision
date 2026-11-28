import { useEffect, useState } from 'react'
import { employeeTasks } from '../services/employeeTasks'
import { useWorkflowError } from './useWorkflowError'

// Read only the actor's scoped task API; never derive team totals from a page of tasks.
export function useLeaderDashboardTasks(enabled, revision) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null })
  const [retry, setRetry] = useState(0)
  const formatError = useWorkflowError()
  useEffect(() => {
    if (!enabled) return undefined
    const controller = new AbortController()
    let active = true
    const timer = setTimeout(() => controller.abort(), 30000)
    Promise.resolve().then(() => {
      if (!active) return undefined
      setState({ data: null, loading: true, error: null })
      return Promise.all([
        employeeTasks('summary', {}, { signal: controller.signal }),
        employeeTasks('list', { status: 'active', limit: 6 }, { signal: controller.signal }),
      ])
    }).then(result => {
      if (!result) return
      const [summary, tasks] = result
      if (active) setState({ data: { summary, tasks }, loading: false, error: null })
    }).catch(error => {
      if (active) setState({ data: null, loading: false, error: error.name === 'AbortError' ? { code: 'TIMEOUT' } : error })
    }).finally(() => clearTimeout(timer))
    return () => { active = false; clearTimeout(timer); controller.abort() }
  }, [enabled, revision, retry])
  return { ...state, error: formatError(state.error), reload: () => setRetry(n => n + 1) }
}
