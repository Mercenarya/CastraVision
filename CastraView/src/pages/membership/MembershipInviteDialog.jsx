import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import MutationDialog from './MutationDialog'

export default function MembershipInviteDialog({ teams, service, onClose, onSaved }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('member')
  const [teamId, setTeamId] = useState('')

  return (
    <MutationDialog
      title="Invite Workspace Member"
      description="The recipient will receive an email invitation to verify their account and join this workspace."
      submitLabel="Send Invitation"
      onClose={onClose}
      onSubmit={async () => {
        const invitation = await service.createInvitation({ email, role, teamId: teamId || null })
        if (invitation.deliveryStatus !== 'sent') {
          await onSaved('Invitation saved; email delivery pending retry.')
          throw new Error('Invitation saved, but email could not be delivered immediately. Check the Invitations tab to resend.')
        }
        await onSaved('Invitation sent successfully. The member will join once accepted.')
      }}
    >
      <label className="grid gap-2 text-sm text-[#dfe2f1]">
        Member Email Address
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
        Assigned Role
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
    </MutationDialog>
  )
}
