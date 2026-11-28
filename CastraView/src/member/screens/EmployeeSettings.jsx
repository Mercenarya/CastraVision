import { useState } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import { Button } from '@/components/ui/button'
import AccountSecurityTab from '@/components/settings/AccountSecurityTab'
import BusinessProfileTab from '@/components/settings/BusinessProfileTab'
import NotificationPreferencesTab from '@/components/settings/NotificationPreferencesTab'
import BrandSafetyRules from '@/components/BrandSafetyRules'
import EmployeePage from '../components/EmployeePage'

export default function EmployeeSettings({ user,profile,membership,context,onBack }) {
  const {t}=useLanguage()
  const [tab,setTab]=useState('security')
  const workspaceId=membership?.workspaceId || context?.workspace?.id
  return <EmployeePage eyebrow="USER PROFILE // EMPLOYEE" title={user.full_name || user.email} description={profile?.business_name} onBack={onBack}>
    <div className="space-y-2 rounded-lg border border-border bg-background p-4 text-sm"><p>Email: <span className="break-all font-semibold">{user.email}</span></p><p className="text-info">Employee · {context?.teams?.map(team=>team.name).join(' · ')}</p></div>
    <div className="flex flex-wrap gap-2 border-b border-border pb-4">{[['security',t('settings.tabs.security')],['business',t('settings.tabs.businessReadOnly')],['notifications',t('settings.tabs.notifications')]].map(([key,label])=><Button key={key} variant={tab===key?'default':'outline'} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</Button>)}</div>
    {tab==='security' && <AccountSecurityTab user={user} role="member" membership={membership}/>}
    {tab==='business' && <><BusinessProfileTab user={user} actorRole="member" membership={membership} profile={profile}/><BrandSafetyRules scopeKey={workspaceId?`${user.id}:${workspaceId}`:''} allowEdit={false}/></>}
    {tab==='notifications' && <NotificationPreferencesTab user={user}/>}
  </EmployeePage>
}
