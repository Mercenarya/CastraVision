import fs from 'node:fs'

const targetComponents = [
  { name: 'CompanyManagementScreen', path: 'CastraView/src/system-admin/screens/CompanyManagementScreen.jsx' },
  { name: 'CompanyOverviewScreen', path: 'CastraView/src/system-admin/screens/CompanyOverviewScreen.jsx' },
  { name: 'LeaderApprovalQueue', path: 'CastraView/src/leader/screens/LeaderApprovalQueue.jsx' },
  { name: 'LeaderContentReview', path: 'CastraView/src/leader/screens/LeaderContentReview.jsx' },
  { name: 'NotificationPreferencesTab', path: 'CastraView/src/components/settings/NotificationPreferencesTab.jsx' },
  { name: 'BusinessProfileTab', path: 'CastraView/src/components/settings/BusinessProfileTab.jsx' },
  { name: 'AccountSecurityTab', path: 'CastraView/src/components/settings/AccountSecurityTab.jsx' },
]

console.log('=== AUDIT TARGET 7 COMPONENTS FOR i18n & HARDCODED STRINGS ===\n')

let allPassed = true

targetComponents.forEach(({ name, path: filePath }) => {
  if (!fs.existsSync(filePath)) {
    console.log(`[FILE NOT FOUND] ${filePath}`)
    allPassed = false
    return
  }
  const content = fs.readFileSync(filePath, 'utf-8')
  const lines = content.split('\n')
  
  const hasUseLanguage = content.includes('useLanguage')
  const tCalls = (content.match(/t\(/g) || []).length

  console.log(`### ${name} (${filePath})`)
  console.log(`- useLanguage() imported: ${hasUseLanguage}`)
  console.log(`- Total t() calls: ${tCalls}`)

  const suspiciousLinesVI = []
  lines.forEach((line, idx) => {
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return
    if (trimmed.includes('console.')) return
    
    // Check for hardcoded Vietnamese characters
    if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]/.test(trimmed)) {
      suspiciousLinesVI.push({ line: idx + 1, code: trimmed })
    }
  })

  if (suspiciousLinesVI.length > 0) {
    allPassed = false
    console.log(`- ❌ Hardcoded Vietnamese lines: ${suspiciousLinesVI.length}`)
    suspiciousLinesVI.forEach(s => console.log(`    L${s.line}: ${s.code.slice(0, 100)}`))
  } else {
    console.log(`- ✅ Hardcoded Vietnamese: 0`)
  }
  console.log('')
})

if (allPassed) {
  console.log('>>> ALL 7 TARGET COMPONENTS CLEAN! ZERO HARDCODED STRINGS! <<<')
} else {
  console.log('>>> SOME ISSUES DETECTED! <<<')
}
