import fs from 'node:fs'
import path from 'node:path'

// 1. Fix RoleManagementScreen.jsx
{
  const p = path.resolve('CastraView/src/company-admin/screens/RoleManagementScreen.jsx')
  let code = fs.readFileSync(p, 'utf-8')

  code = code.replace(
    'Role Management & Permissions',
    "{t('marketingManager.roles.title')}"
  )
  code = code.replace(
    'Review official role definitions and RBAC permissions across Marketing Manager, Leader, and Employee.',
    "{t('marketingManager.roles.subtitle')}"
  )
  code = code.replace(
    'ACTION / CAPABILITY\n                </th>',
    "{t('marketingManager.roles.colCapability')}\n                </th>"
  )
  code = code.replace(
    'MARKETING MANAGER\n                </th>',
    "{t('marketingManager.roles.colManager')}\n                </th>"
  )
  code = code.replace(
    'LEADER\n                </th>',
    "{t('marketingManager.roles.colLeader')}\n                </th>"
  )
  code = code.replace(
    'EMPLOYEE\n                </th>',
    "{t('marketingManager.roles.colEmployee')}\n                </th>"
  )

  fs.writeFileSync(p, code, 'utf-8')
  console.log('RoleManagementScreen.jsx fixed!')
}

// 2. Fix MemberDashboardView.jsx
{
  const p = path.resolve('CastraView/src/member/ui/MemberDashboardView.jsx')
  let code = fs.readFileSync(p, 'utf-8')

  // Add const { t } = useLanguage() to PriorityTasksSection
  code = code.replace(
    'function PriorityTasksSection({ onOpenPage }) {',
    'function PriorityTasksSection({ onOpenPage }) {\n  const { t } = useLanguage()'
  )

  // Add const { t } = useLanguage() to MemberDashboardView
  code = code.replace(
    'export function MemberDashboardView({ profile, _imports, _strategy, onOpenPage, notify }) {',
    'export function MemberDashboardView({ profile, _imports, _strategy, onOpenPage, notify }) {\n  const { t } = useLanguage()'
  )

  // Replace static headers in MemberDashboardView
  code = code.replace(
    '≡ View My Tasks (5)',
    "≡ {t('sharedPages.inlined.myTasksTitle')}"
  )
  code = code.replace(
    '+ Create Content',
    "+ {t('memberPages.dashboard.contentStudio')}"
  )

  fs.writeFileSync(p, code, 'utf-8')
  console.log('MemberDashboardView.jsx fixed!')
}

// 3. Fix ActorPages.jsx (remove unused useLanguage import or use it in the functions)
{
  const p = path.resolve('CastraView/src/actor-ui/ActorPages.jsx')
  let code = fs.readFileSync(p, 'utf-8')

  code = code.replace("import { useLanguage } from '@/hooks/useLanguage'\n", "")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('ActorPages.jsx fixed!')
}
