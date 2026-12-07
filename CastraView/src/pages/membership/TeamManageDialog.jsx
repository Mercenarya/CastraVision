import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { FolderKanban, Shield, Trash2, UserPlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { getMetaHierarchy } from '@/services/metaAdsService'
import { memberBelongsToTeam } from './TeamCardsSection'

function getMemberTeamIds(member) {
  if (Array.isArray(member?.teamIds) && member.teamIds.length > 0) {
    return member.teamIds.map(String)
  }
  if (Array.isArray(member?.teams)) {
    return member.teams.map((t) => String(typeof t === 'object' && t !== null ? t.id : t))
  }
  return []
}

export default function TeamManageDialog({
  team,
  members = [],
  campaigns = [],
  service,
  onClose,
  onSaved,
}) {
  const [name, setName] = useState(team?.name || '')
  const [selectedUserId, setSelectedUserId] = useState('')
  const [selectedRole, setSelectedRole] = useState('member')
  const [metaCampaigns, setMetaCampaigns] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.resolve(getMetaHierarchy({ status: 'ALL' }))
      .then((res) => {
        if (active && res?.status === 'success') {
          setMetaCampaigns(res.campaigns || [])
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [team?.id])

  const teamMembers = members.filter((m) => memberBelongsToTeam(m, team.id))
  const availableMembers = members.filter(
    (m) => m.role !== 'admin' && !memberBelongsToTeam(m, team.id)
  )

  const linkedMetaIds = new Set(campaigns.map((c) => c.meta_campaign_id).filter(Boolean).map(String))
  const unlinkedMetaCampaigns = metaCampaigns.filter(
    (mc) => !linkedMetaIds.has(String(mc.campaign_id))
  )

  async function handleRename(e) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Vui lòng nhập tên nhóm.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await service.updateTeam(team.id, { name: trimmed })
      await onSaved?.('Đã cập nhật tên nhóm.')
    } catch (err) {
      setError(err.message || 'Không thể đổi tên nhóm.')
    } finally {
      setBusy(false)
    }
  }

  async function handleAddMember() {
    if (!selectedUserId) return
    const target = members.find((m) => String(m.userId) === String(selectedUserId))
    if (!target) return
    setBusy(true)
    setError('')
    try {
      const nextTeamIds = Array.from(new Set([...getMemberTeamIds(target), String(team.id)]))
      await service.updateMember(target.userId, { role: selectedRole, teamIds: nextTeamIds })
      setSelectedUserId('')
      await onSaved?.('Đã thêm thành viên và phân quyền trong nhóm.')
    } catch (err) {
      setError(err.message || 'Không thể thêm thành viên vào nhóm.')
    } finally {
      setBusy(false)
    }
  }

  async function handleChangeMemberRole(member, nextRole) {
    setBusy(true)
    setError('')
    try {
      const nextTeamIds = getMemberTeamIds(member)
      await service.updateMember(member.userId, { role: nextRole, teamIds: nextTeamIds })
      await onSaved?.('Đã cập nhật vai trò thành viên.')
    } catch (err) {
      setError(err.message || 'Không thể đổi vai trò thành viên.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRemoveFromTeam(member) {
    setBusy(true)
    setError('')
    try {
      const nextTeamIds = getMemberTeamIds(member).filter((id) => String(id) !== String(team.id))
      await service.updateMember(member.userId, { role: member.role, teamIds: nextTeamIds })
      await onSaved?.('Đã gỡ thành viên khỏi nhóm.')
    } catch (err) {
      setError(err.message || 'Không thể gỡ thành viên khỏi nhóm.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelegateInternal(campaign, assignToThisTeam) {
    setBusy(true)
    setError('')
    try {
      await service.assignCampaignToTeam({
        campaignId: campaign.id,
        teamId: assignToThisTeam ? team.id : null,
      })
      await onSaved?.(assignToThisTeam ? 'Đã ủy thác chiến dịch cho nhóm.' : 'Đã gỡ ủy thác chiến dịch.')
    } catch (err) {
      setError(err.message || 'Không thể cập nhật ủy thác chiến dịch.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelegateMeta(metaCamp) {
    setBusy(true)
    setError('')
    try {
      await service.assignCampaignToTeam({
        teamId: team.id,
        metaCampaign: metaCamp,
      })
      await onSaved?.(`Đã ủy thác chiến dịch Meta "${metaCamp.campaign_name}" cho nhóm.`)
    } catch (err) {
      setError(err.message || 'Không thể ủy thác chiến dịch Meta Ads.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Quản lý nhóm ${team.name}`}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-info">
              Quản lý Nhóm · Thành viên · Ủy thác Chiến dịch
            </p>
            <h2 className="text-xl font-bold text-foreground mt-1">{team.name}</h2>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Đóng">
            <X className="size-4" />
          </Button>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {/* 1. CRUD Tên nhóm */}
        <form onSubmit={handleRename} className="space-y-2 rounded-xl border border-border bg-background/60 p-4">
          <h3 className="text-sm font-semibold">1. Thông tin nhóm</h3>
          <div className="flex flex-wrap gap-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              disabled={busy}
              className="flex-1 min-w-[200px]"
            />
            <Button type="submit" disabled={busy}>
              Lưu tên nhóm
            </Button>
          </div>
        </form>

        {/* 2. Thành viên & Phân role Leader / Employee */}
        <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4">
          <div className="flex items-center gap-2">
            <Shield className="size-4 text-info" />
            <h3 className="text-sm font-semibold">2. Thành viên &amp; Phân quyền Leader / Employee</h3>
          </div>

          <div className="flex flex-wrap gap-2">
            <NativeSelect
              aria-label="Chọn nhân sự thêm vào nhóm"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              disabled={busy || availableMembers.length === 0}
              className="flex-1 min-w-[200px]"
            >
              <option value="">
                {availableMembers.length === 0
                  ? 'Tất cả nhân sự phù hợp đã ở trong nhóm'
                  : '-- Chọn nhân sự để thêm vào nhóm --'}
              </option>
              {availableMembers.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name || m.email} ({m.email})
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              aria-label="Chọn vai trò trong nhóm"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              disabled={busy}
            >
              <option value="manager">Leader</option>
              <option value="member">Employee</option>
            </NativeSelect>
            <Button type="button" disabled={busy || !selectedUserId} onClick={handleAddMember} className="gap-1.5">
              <UserPlus className="size-3.5" />
              Thêm vào nhóm
            </Button>
          </div>

          <div className="space-y-2 pt-1">
            {teamMembers.length === 0 ? (
              <p className="text-xs text-muted-foreground">Chưa có thành viên nào trong nhóm này.</p>
            ) : (
              teamMembers.map((m) => (
                <div
                  key={m.userId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium">{m.name || m.email}</p>
                    <p className="text-xs text-muted-foreground">{m.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {m.role === 'admin' ? (
                      <Badge variant="outline">Marketing Manager</Badge>
                    ) : (
                      <>
                        <NativeSelect
                          aria-label={`Vai trò của ${m.name || m.email}`}
                          value={m.role}
                          disabled={busy}
                          onChange={(e) => handleChangeMemberRole(m, e.target.value)}
                        >
                          <option value="manager">Leader</option>
                          <option value="member">Employee</option>
                        </NativeSelect>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => handleRemoveFromTeam(m)}
                          aria-label={`Gỡ ${m.name || m.email} khỏi nhóm`}
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 3. Ủy thác Campaigns cho nhóm */}
        <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4">
          <div className="flex items-center gap-2">
            <FolderKanban className="size-4 text-violet" />
            <h3 className="text-sm font-semibold">3. Ủy thác Campaigns cho nhóm</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Leader và Employee trong nhóm chỉ hoạt động trên phạm vi các chiến dịch được Manager ủy thác tại đây.
          </p>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {campaigns.map((camp) => {
              const isAssignedHere = String(camp.team_id || '') === String(team.id)
              return (
                <div
                  key={camp.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-foreground">{camp.name}</p>
                    <p className="text-muted-foreground">
                      {camp.meta_campaign_id ? `Meta ID: ${camp.meta_campaign_id}` : 'Chiến dịch nội bộ'} · {camp.status}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={isAssignedHere ? 'outline' : 'default'}
                    disabled={busy}
                    onClick={() => handleDelegateInternal(camp, !isAssignedHere)}
                  >
                    {isAssignedHere ? 'Gỡ ủy thác' : 'Ủy thác cho nhóm'}
                  </Button>
                </div>
              )
            })}

            {unlinkedMetaCampaigns.map((mc) => (
              <div
                key={`meta:${mc.campaign_id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-info/30 bg-info/5 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-foreground">{mc.campaign_name}</p>
                  <p className="text-info">Meta Ads Live · ID: {mc.campaign_id} ({mc.status})</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => handleDelegateMeta(mc)}
                >
                  Ủy thác Meta Campaign
                </Button>
              </div>
            ))}

            {campaigns.length === 0 && unlinkedMetaCampaigns.length === 0 && (
              <p className="text-xs text-muted-foreground">Chưa có chiến dịch nào trong Workspace.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

TeamManageDialog.propTypes = {
  team: PropTypes.object.isRequired,
  members: PropTypes.array,
  campaigns: PropTypes.array,
  service: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func,
}

