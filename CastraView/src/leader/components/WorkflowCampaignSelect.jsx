import { useEffect, useMemo, useState } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import { getMetaHierarchy } from '@/services/metaAdsService'
import { useWorkflowQuery } from '../../hooks/useLeaderWorkflow'

export default function WorkflowCampaignSelect({
  value,
  onChange,
  onSelectCampaign,
  adSetId = '',
  onAdSetChange,
  showAdSetSelect = false,
  revision = 0,
}) {
  const { t } = useLanguage()
  const query = useWorkflowQuery('campaigns', { limit: 100 }, revision)
  const [metaData, setMetaData] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    Promise.resolve(getMetaHierarchy({ status: 'ALL', signal: controller.signal }))
      .then((res) => {
        if (active && res?.status === 'success') {
          setMetaData(res)
        }
      })
      .catch(() => {
        // Giữ danh sách chiến dịch nội bộ khi Meta Ads chưa cấu hình hoặc ngoại tuyến.
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [revision])

  const internalItems = useMemo(() => query.data?.items || [], [query.data])
  const metaCampaigns = useMemo(() => metaData?.campaigns || [], [metaData])
  const metaAdSets = useMemo(() => metaData?.flat_adsets || [], [metaData])

  // Gắn Meta campaign chưa có trong bảng nội bộ để người dùng chọn trực tiếp từ API Meta Ads.
  const linkedMetaIds = useMemo(
    () => new Set(internalItems.map((c) => c.meta_campaign_id).filter(Boolean).map(String)),
    [internalItems]
  )
  const extraMetaCampaigns = useMemo(
    () => metaCampaigns.filter((mc) => !linkedMetaIds.has(String(mc.campaign_id))),
    [metaCampaigns, linkedMetaIds]
  )

  const selectedCampaign = useMemo(() => {
    if (!value) return null
    if (String(value).startsWith('meta:')) {
      const metaId = String(value).slice(5)
      const mc = metaCampaigns.find((item) => String(item.campaign_id) === metaId)
      return mc
        ? {
            id: value,
            meta_campaign_id: mc.campaign_id,
            name: mc.campaign_name,
            status: mc.status,
            currency: 'VND',
            isMetaOnly: true,
          }
        : null
    }
    return internalItems.find((c) => c.id === value) || null
  }, [value, internalItems, metaCampaigns])

  const activeMetaCampaignId = useMemo(() => {
    if (!selectedCampaign) return ''
    if (selectedCampaign.meta_campaign_id) return String(selectedCampaign.meta_campaign_id)
    const matchedByName = metaCampaigns.find(
      (mc) => String(mc.campaign_name || '').trim().toLowerCase() === String(selectedCampaign.name || '').trim().toLowerCase()
    )
    return matchedByName ? String(matchedByName.campaign_id) : ''
  }, [selectedCampaign, metaCampaigns])

  const filteredAdSets = useMemo(() => {
    if (!activeMetaCampaignId) return []
    return metaAdSets.filter((as) => String(as.campaign_id) === activeMetaCampaignId)
  }, [metaAdSets, activeMetaCampaignId])

  return (
    <div className="space-y-3">
      <label className="block space-y-2">
        {t('employeeFlow.campaign')}
        <select
          required
          className="w-full rounded-lg border border-border bg-background p-3"
          value={value}
          onChange={(e) => {
            const nextId = e.target.value
            onChange(nextId)
            if (onAdSetChange) onAdSetChange('', null)
            if (onSelectCampaign) {
              if (String(nextId).startsWith('meta:')) {
                const metaId = String(nextId).slice(5)
                const mc = metaCampaigns.find((item) => String(item.campaign_id) === metaId)
                onSelectCampaign(
                  mc
                    ? {
                        id: nextId,
                        meta_campaign_id: mc.campaign_id,
                        name: mc.campaign_name,
                        status: mc.status,
                        currency: 'VND',
                        isMetaOnly: true,
                      }
                    : null
                )
              } else {
                onSelectCampaign(internalItems.find((c) => c.id === nextId) || null)
              }
            }
          }}
          disabled={query.loading}
        >
          <option value="">{t('employeeFlow.chooseAssignedCampaign')}</option>
          {internalItems.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.currency})
            </option>
          ))}
          {extraMetaCampaigns.length > 0 && (
            <optgroup label="Chiến dịch Meta Ads (Live API)">
              {extraMetaCampaigns.map((mc) => (
                <option key={`meta:${mc.campaign_id}`} value={`meta:${mc.campaign_id}`}>
                  {mc.campaign_name} ({mc.status || 'META'})
                </option>
              ))}
            </optgroup>
          )}
        </select>
        {query.error && (
          <span role="alert" className="text-destructive">
            {query.error}{' '}
            <button type="button" onClick={query.reload}>
              {t('employeeFlow.retry')}
            </button>
          </span>
        )}
        {query.data?.total > 100 && <span className="text-warning">{t('employeeFlow.firstCampaigns')}</span>}
      </label>

      {showAdSetSelect && (
        <label className="block space-y-2">
          <span>Nhóm quảng cáo thuộc chiến dịch (Group / Ad Set)</span>
          <select
            aria-label="Nhóm quảng cáo (Ad Set)"
            className="w-full rounded-lg border border-border bg-background p-3"
            value={adSetId}
            disabled={!value || filteredAdSets.length === 0}
            onChange={(e) => {
              const nextAdSetId = e.target.value
              const matched = filteredAdSets.find((as) => String(as.adset_id || as.id) === nextAdSetId) || null
              onAdSetChange?.(nextAdSetId, matched)
            }}
          >
            <option value="">
              {!value
                ? '-- Chọn chiến dịch trước --'
                : filteredAdSets.length === 0
                  ? '-- Chiến dịch này chưa có nhóm quảng cáo Meta Ads --'
                  : '-- Chọn nhóm quảng cáo (tùy chọn) --'}
            </option>
            {filteredAdSets.map((as) => {
              const id = String(as.adset_id || as.id)
              return (
                <option key={id} value={id}>
                  {as.adset_name || as.name} ({as.status || 'ACTIVE'})
                </option>
              )
            })}
          </select>
        </label>
      )}
    </div>
  )
}
