import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

export default function RecruitmentSettingsPanel({ settings, service, onSaved }) {
  const [accepting, setAccepting] = useState(settings?.acceptingJoinRequests ?? false)
  const [description, setDescription] = useState(settings?.publicDescription || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await service.saveRecruitmentSettings({ acceptingJoinRequests: accepting, publicDescription: description })
      await onSaved('Recruitment settings saved successfully.')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="grid gap-3 rounded-xl border border-[#2b3245] bg-[#171b26] p-5 text-[#dfe2f1]" onSubmit={save}>
      <h3 className="font-semibold text-white">Workspace Recruitment & Discovery</h3>
      <label className="flex items-center gap-3 text-xs font-medium text-white cursor-pointer">
        <input
          type="checkbox"
          checked={accepting}
          onChange={e => setAccepting(e.target.checked)}
          disabled={busy}
          className="rounded border-[#2b3245] bg-[#121622] text-indigo-600 focus:ring-0"
        />
        Allow prospective members to discover this workspace and submit join requests
      </label>
      <p className="text-[11px] text-[#9aa2be]">
        Only company name and the public description below are visible to prospective applicants. Member rosters and campaign datasets remain strictly confidential.
      </p>
      <label className="grid gap-1.5 text-xs text-[#9aa2be]">
        Public Workspace Description
        <Textarea
          maxLength={300}
          value={description}
          onChange={e => setDescription(e.target.value)}
          disabled={busy}
          placeholder="Brief description visible to prospective team members..."
          className="border-[#2b3245] bg-[#121622] text-white placeholder-[#68708c] focus:border-indigo-500"
        />
      </label>
      {error && <p role="alert" className="text-xs text-rose-400 font-medium">{error}</p>}
      <Button
        type="submit"
        disabled={busy}
        className="justify-self-start bg-emerald-600 text-white hover:bg-emerald-500 shadow-sm text-xs"
      >
        {busy ? 'Saving…' : 'Save Settings'}
      </Button>
    </form>
  )
}
