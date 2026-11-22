import fs from 'node:fs'
import path from 'node:path'
import en from '../CastraView/src/i18n/locales/en.js'
import vi from '../CastraView/src/i18n/locales/vi.js'

// 1. Check dictionary parity
function collectKeys(obj, prefix = '') {
  let keys = []
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v, fullKey))
    } else {
      keys.push(fullKey)
    }
  }
  return keys
}

const enKeys = collectKeys(en)
const viKeys = collectKeys(vi)

const enKeySet = new Set(enKeys)
const viKeySet = new Set(viKeys)

const missingInVi = enKeys.filter(k => !viKeySet.has(k))
const missingInEn = viKeys.filter(k => !enKeySet.has(k))

console.log('=== 1. DICTIONARY PARITY ===')
console.log(`Total EN keys: ${enKeys.length}`)
console.log(`Total VI keys: ${viKeys.length}`)
console.log(`Missing in VI: ${missingInVi.length}`, missingInVi)
console.log(`Missing in EN: ${missingInEn.length}`, missingInEn)

// 2. Scan all files in src/ for usage of t() and potential hardcoded UI strings
const srcDir = path.resolve('CastraView/src')

function getAllFiles(dir, exts = ['.jsx', '.js']) {
  let results = []
  const list = fs.readdirSync(dir)
  for (const file of list) {
    const filePath = path.join(dir, file)
    const stat = fs.statSync(filePath)
    if (stat.isDirectory()) {
      if (file !== 'node_modules' && file !== '.git' && file !== 'dist') {
        results.push(...getAllFiles(filePath, exts))
      }
    } else {
      if (exts.includes(path.extname(file))) {
        results.push(filePath)
      }
    }
  }
  return results
}

const allSrcFiles = getAllFiles(srcDir)
console.log(`\n=== 2. CODEBASE AUDIT (${allSrcFiles.length} files scanned) ===`)

const keyUsage = new Map()
for (const k of enKeys) {
  keyUsage.set(k, 0)
}

const filesUsingT = []
const filesWithHardcodedVi = []

// Regex for Vietnamese characters
const vietnameseRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]/

for (const file of allSrcFiles) {
  const relPath = path.relative(srcDir, file).replace(/\\/g, '/')
  // Skip locales themselves
  if (relPath.startsWith('i18n/locales/')) continue

  const content = fs.readFileSync(file, 'utf-8')
  
  // Check if file uses useLanguage or t(
  if (content.includes('useLanguage') || content.includes('t(')) {
    filesUsingT.push(relPath)
  }

  // Count key usages: matches t('key') or t("key")
  const tMatches = content.matchAll(/t\(\s*['"]([a-zA-Z0-9_.]+)['"]/g)
  for (const match of tMatches) {
    const k = match[1]
    if (keyUsage.has(k)) {
      keyUsage.set(k, (keyUsage.get(k) || 0) + 1)
    }
  }

  // Check for hardcoded Vietnamese text outside comments
  const lines = content.split('\n')
  const viLines = []
  lines.forEach((line, idx) => {
    const trimmed = line.trim()
    // Skip single-line comments or console logs
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return
    if (trimmed.includes('console.log') || trimmed.includes('console.warn')) return
    if (vietnameseRegex.test(trimmed)) {
      viLines.push({ lineNum: idx + 1, text: trimmed })
    }
  })

  if (viLines.length > 0) {
    filesWithHardcodedVi.push({ file: relPath, count: viLines.length, samples: viLines.slice(0, 5) })
  }
}

console.log(`Files using i18n / t(): ${filesUsingT.length}`)
filesUsingT.forEach(f => console.log('  - ' + f))

console.log(`\nFiles with potentially hardcoded Vietnamese strings: ${filesWithHardcodedVi.length}`)
filesWithHardcodedVi.forEach(item => {
  console.log(`\n[${item.file}] (${item.count} lines)`)
  item.samples.forEach(s => console.log(`   L${s.lineNum}: ${s.text.slice(0, 100)}`))
})

// Unused keys in dictionaries
const unusedKeys = []
for (const [k, count] of keyUsage.entries()) {
  if (count === 0) {
    unusedKeys.push(k)
  }
}

console.log(`\n=== 3. DICTIONARY KEYS USAGE ===`)
console.log(`Total defined keys: ${enKeys.length}`)
console.log(`Keys directly matched with t('...'): ${enKeys.length - unusedKeys.length}`)
console.log(`Keys with 0 direct t('...') matches (may be dynamically accessed): ${unusedKeys.length}`)
console.log('Sample unused keys (first 25):', unusedKeys.slice(0, 25))
