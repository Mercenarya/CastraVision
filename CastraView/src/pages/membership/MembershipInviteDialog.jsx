import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useLanguage } from '@/hooks/useLanguage'
import MutationDialog from './MutationDialog'

export default function MembershipInviteDialog({ teams, service, onClose, onSaved }) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const [email, setEmail] = useState('')
  const [role, setRole] = useState('member')
  const [teamId, setTeamId] = useState('')

  return (
    <MutationDialog
      title={isVi ? 'Mời Thành viên vào Không gian làm việc' : 'Invite Workspace Member'}
      description={
        isVi
          ? 'Người nhận sẽ nhận được thư mời qua email để xác thực tài khoản và tham gia không gian làm việc này.'
          : 'The recipient will receive an email invitation to verify their account and join this workspace.'
      }
      submitLabel={isVi ? 'Gửi Lời mời' : 'Send Invitation'}
      onClose={onClose}
      onSubmit={async () => {
        const invitation = await service.createInvitation({ email, role, teamId: teamId || null })
        if (invitation.deliveryStatus !== 'sent') {
          await onSaved(
            isVi
              ? 'Lời mời đã lưu; đang chờ thử gửi lại email.'
              : 'Invitation saved; email delivery pending retry.'
          )
          throw new Error(
            isVi
              ? 'Lời mời đã lưu nhưng chưa thể gửi email ngay lúc này. Vui lòng kiểm tra mục Lời mời để gửi lại.'
              : 'Invitation saved, but email could not be delivered immediately. Check the Invitations tab to resend.'
          )
        }
        await onSaved(
          isVi
            ? 'Lời mời đã gửi thành công. Thành viên sẽ tham gia sau khi chấp nhận.'
            : 'Invitation sent successfully. The member will join once accepted.'
        )
      }}
    >
      <label className="grid gap-2 text-sm text-[#dfe2f1]">
        {isVi ? 'Địa chỉ Email Thành viên' : 'Member Email Address'}
        <Input
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="colleague@company.com"
          className="border-[#2b3245] bg-[#121622] text-white focus:border-indigo-500"
        />
      </label>
      <label className="grid gap-2 text-sm text-[#dfe2f1]">
        {isVi ? 'Vai trò Chỉ định' : 'Assigned Role'}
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
    </MutationDialog>
  )
}
