import { useState } from 'react'
import { NativeSelect } from '@/components/ui/native-select'
import MutationDialog from './MutationDialog'

export default function MemberAssignmentDialog({ member, teams, service, onClose, onSaved, remove = false }) {
  const [role, setRole] = useState(member.role)
  const [teamIds, setTeamIds] = useState(member.teamIds || [])
  const [confirmed, setConfirmed] = useState(false)
  return <MutationDialog title={remove ? 'Thu hồi quyền vào công ty' : 'Vai trò và nhóm làm việc'} description={member.email} destructive={remove} onClose={onClose} submitLabel={remove ? 'Thu hồi membership' : 'Lưu phân công'} onSubmit={async () => {
    if (remove) { if (!confirmed) throw new Error('Cần xác nhận thu hồi quyền.'); await service.removeMember(member.userId) }
    else await service.updateMember(member.userId, { role, teamIds })
    await onSaved(remove ? 'Đã thu hồi quyền trong Workspace.' : 'Đã lưu phân công.')
  }}>
    {remove ? <label className="flex! items-start gap-3 text-sm"><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-1! h-4! w-4! shrink-0! p-0! accent-primary" />Tôi xác nhận người này sẽ mất quyền vào Workspace; tài khoản đăng nhập vẫn được giữ.</label> : <>
      <label className="grid gap-2 text-sm">Vai trò<NativeSelect value={role} onChange={e => setRole(e.target.value)}><option value="member">Employee</option><option value="manager">Leader</option></NativeSelect></label>
      <fieldset className="min-w-0 space-y-3"><legend className="mb-2 text-sm">Nhóm làm việc</legend><p className="text-xs text-muted-foreground">Có thể thuộc nhiều nhóm. Bỏ chọn nhóm sẽ thu hồi phạm vi của nhóm đó.</p>{teams.map(team => <label key={team.id} className="flex! items-center gap-3 rounded-lg border border-border p-3 text-sm"><input type="checkbox" className="m-0! h-4! w-4! shrink-0! p-0! accent-primary" checked={teamIds.includes(team.id)} onChange={event => setTeamIds(ids => event.target.checked ? [...ids, team.id] : ids.filter(id => id !== team.id))} /><span className="min-w-0 break-words">{team.name}</span></label>)}</fieldset>
    </>}
  </MutationDialog>
}
