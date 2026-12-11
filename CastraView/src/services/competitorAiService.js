import { api } from './api'

export const getCompetitorVectorStats = (signal) =>
  api('manager/competitors/vectordb-stats/', { signal })

export const ingestCompetitorVectorData = (payload) =>
  api('manager/competitors/ingest/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const analyzeCompetitorIntelligence = (payload) =>
  api('manager/competitors/analyze/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

