import { useState } from 'react'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import MutationDialog from './MutationDialog'

export default function JoinRequestReviewDialog({ request, decision, teams, service, onClose, onSaved }) {
  const [teamId, setTeamId] = useState('')
  const [reason, setReason] = useState('')
  const approve = decision === 'approve'

  return (
    <MutationDialog
      title={approve ? 'Approve Workspace Join Request' : 'Reject Join Request'}
      description={`${request.applicantName || 'Applicant'} · ${request.applicantEmail}`}
      onClose={onClose}
      destructive={!approve}
      submitLabel={approve ? 'Approve & Provision Member' : 'Confirm Rejection'}
      onSubmit={async () => {
        await service.reviewJoinRequest(request.id, { decision, teamId: teamId || null, reason })
        await onSaved(approve ? 'Member provisioned successfully.' : 'Join request rejected.')
      }}
    >
      {approve ? (
        <>
          <p className="text-sm text-[#9aa2be]">
            Upon approval, the applicant will be granted standard Employee access to this workspace.
          </p>
          <label className="grid gap-2 text-sm text-[#dfe2f1]">
            Team Assignment
            <NativeSelect
              value={teamId}
              onChange={e => setTeamId(e.target.value)}
              className="border-[#2b3245] bg-[#121622] text-white"
            >
              <option value="">Unassigned (Workspace Root)</option>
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
          Rejection Reason (Required)
          <Textarea
            required
            maxLength={500}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Explain why this request is rejected or what further information is needed..."
            className="border-[#2b3245] bg-[#121622] text-white"
          />
        </label>
      )}
    </MutationDialog>
  )
}
