import { useCallback, useEffect, useState } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import { searchManager } from '../services/marketingManager'
import { useManagerQuery } from '../hooks/useManagerQuery'
import { Button } from '@/components/ui/button'

function Results({ query, workspaceId, onSelect }) {
  const { isVietnamese } = useLanguage()
  const load = useCallback(signal => searchManager(query, signal), [query])
  const result = useManagerQuery(`${workspaceId}:${query}`, load)

  return (
    <div className="space-y-2" aria-live="polite">
      {result.loading ? (
        <p className="text-sm text-[#94a3b8]">{isVietnamese ? 'Đang tìm…' : 'Searching…'}</p>
      ) : result.error ? (
        <div className="flex items-center gap-3">
          <p role="alert" className="text-sm text-[#ffb4ab]">{result.error}</p>
          <Button size="sm" variant="outline" onClick={result.reload}>
            {isVietnamese ? 'Thử lại' : 'Retry'}
          </Button>
        </div>
      ) : result.data?.length ? (
        <div className="space-y-1">
          {result.data.map(item => (
            <Button
              key={`${item.type}:${item.id}`}
              variant="ghost"
              className="w-full justify-start text-left text-sm text-[#dfe2f1] hover:bg-[#262a35] hover:text-[#c0c1ff]"
              onClick={() => onSelect(item)}
            >
              <span className="font-semibold text-[#8083ff] mr-2">
                [{item.type === 'campaign' ? (isVietnamese ? 'Chiến dịch' : 'Campaign') : (isVietnamese ? 'Đề xuất' : 'Proposal')}]
              </span>
              {item.label}
            </Button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[#94a3b8]">{isVietnamese ? 'Không tìm thấy kết quả.' : 'No results found.'}</p>
      )}
    </div>
  )
}

export default function ManagerSearch({ query, workspaceId, onSelect }) {
  const { isVietnamese } = useLanguage()
  const [settled, setSettled] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setSettled(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  if (!query.trim()) return null

  return (
    <section
      aria-label={isVietnamese ? 'Kết quả tìm kiếm' : 'Search results'}
      className="rounded-xl border border-[#464554]/60 bg-[#171b26] p-4 shadow-xl"
    >
      {settled !== query.trim() ? (
        <p className="text-sm text-[#94a3b8]">{isVietnamese ? 'Đang tìm…' : 'Searching…'}</p>
      ) : (
        <Results key={`${workspaceId}:${settled}`} query={settled} workspaceId={workspaceId} onSelect={onSelect} />
      )}
    </section>
  )
}
