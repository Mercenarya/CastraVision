import { useState } from 'react'
import { NativeSelect } from '@/components/ui/native-select'
import MutationDialog from './MutationDialog'

export default function MemberAssignmentDialog({ member, teams, service, onClose, onSaved, remove = false }) {
  const [role, setRole] = useState(member.role)
  const [teamId, setTeamId] = useState(member.teamIds?.[0] || '')
  const [confirmed, setConfirmed] = useState(false)

  return (
    <MutationDialog
      title={remove ? 'Revoke Workspace Membership' : 'Change Role & Team Assignment'}
      description={member.email}
      destructive={remove}
      onClose={onClose}
      submitLabel={remove ? 'Revoke Membership' : 'Save Assignment'}
      onSubmit={async () => {
        if (remove) {
          if (!confirmed) throw new Error('Please confirm revocation before proceeding.')
          await service.removeMember(member.userId)
        } else {
          await service.updateMember(member.userId, { role, teamIds: teamId ? [teamId] : [] })
        }
        await onSaved(remove ? 'Membership revoked from workspace.' : 'Assignment saved successfully.')
      }}
    >
      {remove ? (
        <label className="flex items-start gap-3 text-sm text-[#dfe2f1]">
          <input
            type="checkbox"
            required
            checked={confirmed}
            onChange={e => setConfirmed(e.target.checked)}
            className="mt-1"
          />
          <span>
            I confirm that this user will immediately lose access to this workspace. Their account credentials will remain preserved.
          </span>
        </label>
      ) : (
        <>
          <label className="grid gap-2 text-sm text-[#dfe2f1]">
            Workspace Role
            <NativeSelect
              value={role}
              onChange={e => setRole(e.target.value)}
              className="border-[#2b3245] bg-[#121622] text-white"
            >
              <option value="member">Marketing Specialist (Employee)</option>
              <option value="manager">Campaign Leader (Leader)</option>
            </NativeSelect>
          </label>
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
      )}
    </MutationDialog>
  )
}
