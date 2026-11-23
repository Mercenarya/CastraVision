import { useState } from 'react'
import { NativeSelect } from '@/components/ui/native-select'
import { useLanguage } from '@/hooks/useLanguage'
import MutationDialog from './MutationDialog'

export default function MemberAssignmentDialog({ member, teams, service, onClose, onSaved, remove = false }) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const [role, setRole] = useState(member.role)
  const [teamId, setTeamId] = useState(member.teamIds?.[0] || '')
  const [confirmed, setConfirmed] = useState(false)

  return (
    <MutationDialog
      title={
        remove
          ? (isVi ? 'Thu hồi Quyền thành viên Không gian làm việc' : 'Revoke Workspace Membership')
          : (isVi ? 'Thay đổi Vai trò & Phân công Nhóm' : 'Change Role & Team Assignment')
      }
      description={member.email}
      destructive={remove}
      onClose={onClose}
      submitLabel={
        remove
          ? (isVi ? 'Thu hồi Quyền' : 'Revoke Membership')
          : (isVi ? 'Lưu Phân công' : 'Save Assignment')
      }
      onSubmit={async () => {
        if (remove) {
          if (!confirmed) {
            throw new Error(
              isVi
                ? 'Vui lòng xác nhận thu hồi quyền trước khi tiếp tục.'
                : 'Please confirm revocation before proceeding.'
            )
          }
          await service.removeMember(member.userId)
        } else {
          await service.updateMember(member.userId, { role, teamIds: teamId ? [teamId] : [] })
        }
        await onSaved(
          remove
            ? (isVi ? 'Đã thu hồi quyền thành viên khỏi không gian làm việc.' : 'Membership revoked from workspace.')
            : (isVi ? 'Phân công đã được lưu thành công.' : 'Assignment saved successfully.')
        )
      }}
    >
      {remove ? (
        <label className="flex items-start gap-3 text-sm text-[#dfe2f1] cursor-pointer">
          <input
            type="checkbox"
            required
            checked={confirmed}
            onChange={e => setConfirmed(e.target.checked)}
            className="mt-1"
          />
          <span>
            {isVi
              ? 'Tôi xác nhận rằng người dùng này sẽ lập tức mất quyền truy cập vào không gian làm việc này. Thông tin tài khoản của họ vẫn được bảo lưu.'
              : 'I confirm that this user will immediately lose access to this workspace. Their account credentials will remain preserved.'}
          </span>
        </label>
      ) : (
        <>
          <label className="grid gap-2 text-sm text-[#dfe2f1]">
            {isVi ? 'Vai trò Không gian làm việc' : 'Workspace Role'}
            <NativeSelect
              value={role}
              onChange={e => setRole(e.target.value)}
              className="border-[#2b3245] bg-[#121622] text-white"
            >
              <option value="member">
                {isVi ? 'Chuyên viên Tiếp thị (Nhân viên)' : 'Marketing Specialist (Employee)'}
              </option>
              <option value="manager">
                {isVi ? 'Trưởng nhóm Chiến dịch (Trưởng nhóm)' : 'Campaign Leader (Leader)'}
              </option>
            </NativeSelect>
          </label>
          <label className="grid gap-2 text-sm text-[#dfe2f1]">
            {isVi ? 'Phân công Nhóm / Team' : 'Team Assignment'}
            <NativeSelect
              value={teamId}
              onChange={e => setTeamId(e.target.value)}
              className="border-[#2b3245] bg-[#121622] text-white"
            >
              <option value="">
                {isVi ? 'Chưa phân nhóm (Gốc Workspace)' : 'Unassigned (Workspace Root)'}
              </option>
              {teams.map(x => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </NativeSelect>
          </label>
        </>
      )}
    </MutationDialog>
  )
}
