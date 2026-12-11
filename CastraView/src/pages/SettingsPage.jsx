import BrandSafetyRules from '@/components/BrandSafetyRules'
import React, { useState, useMemo } from 'react'
import PropTypes from 'prop-types'
import { Building2, ShieldCheck, Bell, KeyRound } from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import SettingsHeader from '@/components/settings/SettingsHeader'
import BusinessProfileTab from '@/components/settings/BusinessProfileTab'
import AccountSecurityTab from '@/components/settings/AccountSecurityTab'
import NotificationPreferencesTab from '@/components/settings/NotificationPreferencesTab'
import EnvSettingsTab from '@/components/settings/EnvSettingsTab'

/**
 * SettingsPage
 * Master role-aware Settings container for all four CastraVision actors.
 * - Marketing Manager: Full access to Business Profile (edit), Account & Security, Notification Preferences.
 * - Leader: Read-only access to Business Profile, Account & Security, Notification Preferences.
 * - Employee: Read-only access to Business Profile, Account & Security, Notification Preferences.
 * - System Admin: Account & Security, Notification Preferences only (Business Profile strictly excluded).
 */
export function SettingsPage({
  user,
  actorRole = 'member',
  membership,
  profile,
  saveProfile,
  busy = false,
  error = '',
  notify,
  onUserUpdate,
  onProfileUpdated,
  accountContent,
}) {
  const { t, tx } = useLanguage()

  // Normalize role key
  const normalizedRole = useMemo(() => {
    if (!actorRole) return 'member'
    const roleKey = actorRole.toLowerCase().trim()
    if (roleKey === 'admin' || roleKey === 'company_admin' || roleKey === 'manager') {
      return 'manager'
    }
    if (roleKey === 'leader') return 'leader'
    if (roleKey === 'system_admin') return 'system_admin'
    return 'member'
  }, [actorRole])

  // Build role-specific tab configuration
  const availableTabs = useMemo(() => {
    // System Admin is outside workspace -> Business Profile is strictly hidden
    if (normalizedRole === 'system_admin') {
      return [
        {
          id: 'security',
          label: t('settings.tabs.security'),
          icon: ShieldCheck,
        },
        {
          id: 'notifications',
          label: t('settings.tabs.notifications'),
          icon: Bell,
        },
      ]
    }

    // Workspace actors (Manager, Leader, Member) have shared tabs;
    // Manager also has Env & Token Vault tab backed by encrypted Supabase storage
    const workspaceTabs = [
      {
        id: 'business',
        label: normalizedRole === 'manager' ? t('settings.tabs.business') : t('settings.tabs.businessReadOnly'),
        icon: Building2,
      },
      {
        id: 'security',
        label: t('settings.tabs.security'),
        icon: ShieldCheck,
      },
      {
        id: 'notifications',
        label: t('settings.tabs.notifications'),
        icon: Bell,
      },
    ]
    if (normalizedRole !== 'system_admin') {
      workspaceTabs.push({
        id: 'integrations',
        label: tx('Cấu hình .env & Token', '.env & Token Settings'),
        icon: KeyRound,
      })
    }
    return workspaceTabs
  }, [normalizedRole, t, tx])

  // Default active tab: 'business' for Manager, 'security' for other roles
  const defaultTab = normalizedRole === 'manager' ? 'business' : 'security'
  const [selectedTab, setSelectedTab] = useState(defaultTab)

  // Derive valid tab (guarantee role cannot access invalid tabs like business profile for system_admin)
  const isTabValid = availableTabs.some((t) => t.id === selectedTab)
  const activeTab = isTabValid ? selectedTab : defaultTab

  return (
    <div className="w-full space-y-6">
      {/* Shared Header with Breadcrumb and Tab Pills */}
      <SettingsHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        tabs={availableTabs}
        activeTab={activeTab}
        onTabChange={setSelectedTab}
      />

      {/* Role-Guarded Tab Content Area */}
      <main className="w-full">
        {/* TAB 1: Business Profile (Workspace actors only; strictly forbidden for System Admin) */}
        {activeTab === 'business' && normalizedRole !== 'system_admin' && (
          <> <BusinessProfileTab
            user={user}
            actorRole={normalizedRole}
            membership={membership}
            profile={profile}
            saveProfile={saveProfile}
            busy={busy}
            error={error}
            notify={notify}
            onProfileUpdated={onProfileUpdated}
          />{normalizedRole !== 'leader' && <BrandSafetyRules key={String(user?.id) + ':' + membership?.workspaceId} scopeKey={/^[0-9a-f-]{36}$/i.test(user?.id || '') && /^[0-9a-f-]{36}$/i.test(membership?.workspaceId || '') ? user.id + ':' + membership.workspaceId : ''} allowEdit={normalizedRole === 'manager'} />}</>
        )}

        {/* TAB 2: Account & Security (All 4 roles) */}
        {activeTab === 'security' && (
          accountContent || <AccountSecurityTab
            user={user}
            role={normalizedRole}
            membership={membership}
            notify={notify}
            onUserUpdate={onUserUpdate}
          />
        )}

        {/* TAB 3: Notification Preferences (All 4 roles) */}
        {activeTab === 'notifications' && (
          <NotificationPreferencesTab
            user={user}
            notify={notify}
          />
        )}

        {/* TAB 4: Encrypted .env & Token Vault (Manager full, Leader/Employee scoped, System Admin excluded) */}
        {activeTab === 'integrations' && normalizedRole !== 'system_admin' && (
          <EnvSettingsTab notify={notify} actorRole={normalizedRole} />
        )}
      </main>
    </div>
  )
}

SettingsPage.propTypes = {
  user: PropTypes.object,
  actorRole: PropTypes.string,
  membership: PropTypes.object,
  profile: PropTypes.object,
  saveProfile: PropTypes.func,
  busy: PropTypes.bool,
  error: PropTypes.string,
  notify: PropTypes.func,
  onUserUpdate: PropTypes.func,
  onProfileUpdated: PropTypes.func,
  accountContent: PropTypes.node,
}

export default SettingsPage
