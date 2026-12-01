import { useState } from 'react'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { useLanguage } from '@/hooks/useLanguage'
import MutationDialog from './MutationDialog'

export default function JoinRequestReviewDialog({ request, decision, teams, service, onClose, onSaved }) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const [teamId, setTeamId] = useState('')
  const [reason, setReason] = useState('')
  const approve = decision === 'approve'

  return (
    <MutationDialog
      title={
        approve
          ? (isVi ? 'Phê duyệt Yêu cầu Gia nhập Không gian làm việc' : 'Approve Workspace Join Request')
          : (isVi ? 'Từ chối Yêu cầu Gia nhập' : 'Reject Join Request')
      }
      description={`${request.applicantName || (isVi ? 'Ứng viên' : 'Applicant')} · ${request.applicantEmail}`}
      onClose={onClose}
      destructive={!approve}
      submitLabel={
        approve
          ? (isVi ? 'Phê duyệt & Cấp quyền' : 'Approve & Provision Member')
          : (isVi ? 'Xác nhận Từ chối' : 'Confirm Rejection')
      }
      onSubmit={async () => {
        await service.reviewJoinRequest(request.id, { decision, teamId: teamId || null, reason })
        await onSaved(
          approve
            ? (isVi ? 'Cấp quyền thành viên thành công.' : 'Member provisioned successfully.')
            : (isVi ? 'Đã từ chối yêu cầu gia nhập.' : 'Join request rejected.')
        )
      }}
    >
      {approve ? (
        <>
          <p className="text-sm text-[#9aa2be]">
            {isVi
              ? 'Sau khi được phê duyệt, ứng viên sẽ được cấp quyền Nhân viên (Employee) tiêu chuẩn vào không gian làm việc này.'
              : 'Upon approval, the applicant will be granted standard Employee access to this workspace.'}
          </p>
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
      ) : (
        <label className="grid gap-2 text-sm text-[#dfe2f1]">
          {isVi ? 'Lý do từ chối (Bắt buộc)' : 'Rejection Reason (Required)'}
          <Textarea
            required
            maxLength={500}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder={
              isVi
                ? 'Giải thích lý do yêu cầu này bị từ chối hoặc các thông tin cần bổ sung…'
                : 'Explain why this request is rejected or what further information is needed...'
            }
            className="border-[#2b3245] bg-[#121622] text-white"
          />
        </label>
      )}
    </MutationDialog>
  )
}
