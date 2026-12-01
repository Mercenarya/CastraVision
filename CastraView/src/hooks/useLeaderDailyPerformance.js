import { useEffect, useState } from 'react'
import { leaderDailyPerformance } from '../services/leaderDailyPerformance'

export function useLeaderDailyPerformance(params, enabled, revision) {
  const key = JSON.stringify(params)
  const [state,setState] = useState({ key: '', data: null, loading: false, error: '' })
  useEffect(() => {
    if (!enabled) return undefined
    let active = true
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(),30000)
    Promise.resolve().then(() => {
      if (!active) return undefined
      setState({ key,data:null,loading:true,error:'' })
      return leaderDailyPerformance(JSON.parse(key),{signal:controller.signal})
    }).then(data => {
      if (active) setState({ key,data,loading:false,error:'' })
    }).catch(() => {
      if (active) setState({ key,data:null,loading:false,error:controller.signal.aborted ? 'timeout' : 'unavailable' })
    }).finally(() => clearTimeout(timeout))
    return () => { active = false; clearTimeout(timeout); controller.abort() }
  },[key,enabled,revision])
  return enabled && state.key === key ? state : { data:null, loading:enabled, error:'' }
}
