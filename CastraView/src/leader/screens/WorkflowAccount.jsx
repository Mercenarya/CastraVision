import { useState } from 'react'
import { Button } from '@/components/ui/button'
import WorkflowPanel from '../components/WorkflowPanel'
import { useWorkflowAction } from '../../hooks/useLeaderWorkflow'
import { workflow } from '../../services/leaderWorkflow'
import SettingsPage from '../../pages/SettingsPage'
import AccountSecurityTab from '@/components/settings/AccountSecurityTab'
import UserAvatar from '@/components/UserAvatar'
import { useLanguage } from '@/hooks/useLanguage'

export default function WorkflowAccount({ context, onChanged }) {
  const { t } = useLanguage()
  const [fullName, setFullName] = useState(context.actor.fullName || '')
  const [avatarUrl, setAvatarUrl] = useState(context.actor.avatarUrl || '')
  const [saved, setSaved] = useState(false)
  const action = useWorkflowAction(onChanged)
  async function save(event) {
    event.preventDefault(); setSaved(false)
    if (await action.run(() => workflow('save_profile', { fullName: fullName.trim(), avatarUrl: avatarUrl.trim() }))) setSaved(true)
  }
  return <div className="p-6"><SettingsPage user={{ id: context.actor.id, email: context.actor.email, full_name: context.actor.fullName }} actorRole="leader" membership={{ workspaceId: context.workspace.id, role: context.role }} accountContent={<div className="space-y-6"><WorkflowPanel title={t('settings.accountSecurity.personalInfoTitle')} action={action}>
    <p>{context.actor.email} · Leader · {context.workspace.name}</p>
    <p className="text-sm text-muted-foreground">{t('leaderSettings.profileScope')}</p>
    <form className="space-y-4" onSubmit={save}>
      <label className="block">{t('leaderSettings.fullName')}<input className="block w-full rounded-lg border border-border bg-background p-3" required maxLength={100} value={fullName} onChange={e => setFullName(e.target.value)} /></label>
      <label className="block">{t('leaderSettings.avatarUrl')}<input className="block w-full rounded-lg border border-border bg-background p-3" type="url" pattern="https://.*" value={avatarUrl} onChange={e => setAvatarUrl(e.target.value)} /></label>
      <div className="flex items-center gap-3"><UserAvatar src={avatarUrl.trim()} name={fullName} alt={t('leaderSettings.avatarPreview')} className="size-16 text-lg" /><p className="text-xs text-muted-foreground">{t('leaderSettings.avatarHint')}</p></div>
      <Button disabled={action.busy}>{t('leaderSettings.saveProfile')}</Button>{saved && <p role="status" className="text-success">{t('leaderSettings.profileSaved')}</p>}
    </form>
  </WorkflowPanel><AccountSecurityTab passwordOnly user={{ id: context.actor.id, email: context.actor.email, full_name: context.actor.fullName }} role="leader" membership={{ workspaceId: context.workspace.id, role: context.role }} /></div>} /></div>
}
