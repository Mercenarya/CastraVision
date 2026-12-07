import { useState } from 'react'
import PropTypes from 'prop-types'
import { FolderKanban, Pencil, Plus, Settings2, Trash2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export function memberBelongsToTeam(member, teamId) {
  const tid = String(teamId)
  if (Array.isArray(member?.teamIds) && member.teamIds.some((id) => String(id) === tid)) {
    return true
  }
  if (
    Array.isArray(member?.teams) &&
    member.teams.some((t) => String(typeof t === 'object' && t !== null ? t.id : t) === tid)
  ) {
    return true
  }
  return false
}

export default function TeamCardsSection({
  teams = [],
  members = [],
  campaigns = [],
  onCreateTeam,
  onManageTeam,
  onDeleteTeam,
}) {
  const [busyId, setBusyId] = useState('')

  async function handleDelete(team) {
    setBusyId(team.id)
    try {
      await onDeleteTeam?.(team)
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="min-w-0 space-y-4 rounded-xl border border-border bg-card p-5" aria-label="Nhóm làm việc">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-base text-foreground">Danh sách Nhóm làm việc (Cards)</h2>
          <p className="text-sm text-muted-foreground">
            Quản lý CRUD nhóm, thành viên, phân quyền Leader/Employee và ủy thác chiến dịch cho từng nhóm ({teams.length} nhóm).
          </p>
        </div>
        <Button variant="outline" onClick={onCreateTeam} className="gap-1.5">
          <Plus className="size-4" />
          Tạo nhóm
        </Button>
      </header>

      {teams.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Chưa có nhóm làm việc. Hãy tạo nhóm mới để phân công thành viên và ủy thác chiến dịch.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => {
            const teamMembers = members.filter((m) => memberBelongsToTeam(m, team.id))
            const leaderCount = teamMembers.filter((m) => m.role === 'manager').length
            const employeeCount = teamMembers.filter((m) => m.role === 'member').length
            const delegatedCount = campaigns.filter((c) => String(c.team_id || '') === String(team.id)).length

            return (
              <article
                key={team.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-background/80 p-4 transition-colors hover:border-info/50"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-foreground break-words">{team.name}</h3>
                    <Badge
                      variant="outline"
                      className="shrink-0 border-info/40 bg-info/15 text-info font-mono text-[11px]"
                    >
                      {teamMembers.length} thành viên
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-info/30 bg-info/10 px-2.5 py-1 font-medium text-foreground">
                      <Users className="size-3.5 text-info shrink-0" />
                      <span>
                        <strong className="text-info">{leaderCount}</strong> Leader ·{' '}
                        <strong className="text-success">{employeeCount}</strong> Employee
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-violet/30 bg-violet/10 px-2.5 py-1 font-medium text-foreground">
                      <FolderKanban className="size-3.5 text-violet shrink-0" />
                      <span>
                        <strong className="text-violet">{delegatedCount}</strong> chiến dịch ủy thác
                      </span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-border/70 pt-3">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onManageTeam?.(team)}
                    className="gap-1.5 flex-1"
                  >
                    <Settings2 className="size-3.5" />
                    Quản lý &amp; Ủy thác
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label="Đổi tên nhóm"
                    title={`Đổi tên ${team.name}`}
                    onClick={() => onManageTeam?.(team)}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label="Xóa nhóm"
                    title={`Xóa nhóm ${team.name}`}
                    disabled={busyId === team.id}
                    onClick={() => handleDelete(team)}
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </Button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

TeamCardsSection.propTypes = {
  teams: PropTypes.array,
  members: PropTypes.array,
  campaigns: PropTypes.array,
  onCreateTeam: PropTypes.func,
  onManageTeam: PropTypes.func,
  onDeleteTeam: PropTypes.func,
}
