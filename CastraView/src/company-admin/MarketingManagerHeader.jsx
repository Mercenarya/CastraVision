/**
 * MarketingManagerHeader.jsx — Shared top header across all Marketing Manager screens
 * Matches the approved Figma layout, typography, breadcrumbs, and system indicators.
 */

import { useState, useRef, useEffect } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import { LanguageDropdownSubmenu } from '@/components/LanguageDropdownSubmenu'
import {
  IconSearch,
  IconSignOut,
  IconUser,
} from './ui/Icons'

export default function MarketingManagerHeader({
  workspaceName = 'Workspace',
  currentPageTitle = 'Marketing Manager Console',
  user,
  searchValue = '',
  onSearchChange,
  onSignOut,
  onOpenMobileMenu,
  notifications,
  onNavigate,
}) {
  const { t, isVietnamese } = useLanguage()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  // Use authenticated user info if present, with graceful fallback
  const displayName =
    user?.full_name ||
    (user?.email ? user.email.split('@')[0].replace(/[._]/g, ' ') : null) ||
    'Sarah Jenkins'

  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'SJ'

  const displayRole =
    user?.role === 'admin'
      ? 'Marketing Manager'
      : user?.role === 'manager'
        ? 'Leader'
        : user?.role === 'member'
          ? 'Employee'
          : 'Marketing Manager'

  // Close profile dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false)
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [menuOpen])

  return (
    <header
      className="h-16 min-w-0 bg-card border-b border-border px-3 sm:px-6 flex items-center justify-between flex-shrink-0 z-20"
      aria-label="Marketing Manager Header"
    >
      {/* Left side: Mobile hamburger & Breadcrumbs */}
      <div className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden">
        <button
          type="button"
          className="lg:hidden p-1.5 text-[#c7c4d7] hover:text-[#dfe2f1] hover:bg-[#262a35] rounded-md transition-colors cursor-pointer shrink-0"
          onClick={onOpenMobileMenu}
          aria-label="Mở menu điều hướng"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] font-medium text-[#c7c4d7] min-w-0">
          <span
            className="hover:text-[#dfe2f1] cursor-pointer transition-colors truncate max-w-[140px] sm:max-w-[200px]"
            onClick={() => onNavigate?.('overview')}
          >
            {workspaceName === 'Workspace'
              ? (isVietnamese ? 'Không gian làm việc' : 'Workspace')
              : workspaceName}
          </span>
          <svg
            className="w-3.5 h-3.5 text-[#464554] shrink-0"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2.5"
            viewBox="0 0 24 24"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
          <span className="text-[#dfe2f1] font-semibold truncate max-w-[160px] sm:max-w-[240px]">{currentPageTitle}</span>
        </nav>
      </div>

      {/* Header Actions & Utilities */}
      <div className="flex items-center gap-3 sm:gap-5 shrink-0">
        {/* Global Search Field (optional) */}
        {onSearchChange && (
          <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/60 text-xs text-on-surface-variant w-44 2xl:w-64 shrink-0">
            <IconSearch size={14} className="text-[#908fa0] shrink-0" />
            <input
              type="search"
              className="bg-transparent border-0 outline-none text-[#dfe2f1] placeholder-[#908fa0] w-full text-xs"
              placeholder="Tìm chiến dịch, đề xuất…"
              maxLength={120}
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Global search"
            />
          </div>
        )}
        {/* System Status Indicator */}
        <div
          className="hidden 2xl:flex flex-row flex-nowrap items-center gap-2 px-3 py-1.5 rounded-full bg-[#0a0e18] border border-[#464554]/60 shrink-0 whitespace-nowrap select-none"
          style={{
            whiteSpace: 'nowrap',
            width: 'max-content',
            minWidth: 'max-content',
            flexShrink: 0,
            flexDirection: 'row',
            wordBreak: 'keep-all',
            overflowWrap: 'normal',
          }}
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#03b5d3] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#03b5d3]" />
          </span>
          <span
            className="text-[12px] font-medium text-[#c7c4d7] whitespace-nowrap inline-block shrink-0"
            style={{
              whiteSpace: 'nowrap',
              width: 'max-content',
              wordBreak: 'keep-all',
              overflowWrap: 'normal',
            }}
          >
            {t('header.allSystemsNominal')}
          </span>
        </div>

        <div className="hidden 2xl:block h-5 w-px bg-[#464554] shrink-0" />

        {/* Notifications Icon Button */}
        {notifications}

        <div className="h-5 w-px bg-[#464554] shrink-0" />

        {/* User Profile Widget: Sarah Jenkins (Manager) */}
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            className="flex items-center gap-3 pl-1 cursor-pointer focus:outline-none shrink-0"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="true"
            title={`Signed in as ${displayName} (${displayRole})`}
          >
            <div className="relative shrink-0">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#6366f1] to-[#8083ff] text-white flex items-center justify-center font-bold text-xs shadow-md shadow-[#8083ff]/10">
                {initials}
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[#03b5d3] rounded-full ring-2 ring-[#171b26]" />
            </div>
            <div className="hidden md:flex flex-col text-left shrink-0">
              <div className="flex items-center gap-1.5 leading-none">
                <span className="max-w-44 truncate text-[13px] font-semibold text-foreground">{displayName}</span>
                <span className="px-1.5 py-0.5 rounded bg-[#8083ff]/15 border border-[#8083ff]/30 text-[9px] font-mono font-bold text-[#8083ff] uppercase leading-none shrink-0">
                  {t('roles.managerBadge')}
                </span>
              </div>
              <span className="text-[11px] text-[#c7c4d7]/70 font-mono mt-1 truncate max-w-[150px]">
                {user?.email || 's.jenkins@acmecorp.com'}
              </span>
            </div>
          </button>

          {/* User Profile Dropdown Menu */}
          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#171b26] border border-[#464554] shadow-2xl py-2 z-50 text-[13px]">
              <div className="px-3 py-2 border-b border-[#464554]/60">
                <div className="font-semibold text-[#dfe2f1] truncate">{displayName}</div>
                <div className="text-[11px] text-[#c7c4d7]/70 truncate font-mono">
                  {user?.email || 's.jenkins@acmecorp.com'}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-[#8083ff]/15 border border-[#8083ff]/30 text-[9px] font-mono font-bold text-[#8083ff] uppercase">
                    {t('roles.managerBadge')}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#03b5d3]/15 text-[#4cd7f6] text-[9px] font-mono">
                    {t('header.tenantIsolation')}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-[#c7c4d7] hover:text-[#dfe2f1] hover:bg-[#262a35] transition-colors flex items-center gap-2 cursor-pointer"
                onClick={() => {
                  setMenuOpen(false)
                  onNavigate?.('profile')
                }}
              >
                <IconUser size={15} />
                <span>{t('navigation.accountProfileSettings')}</span>
              </button>
              <div className="my-1 border-t border-[#464554]/60" />
              <LanguageDropdownSubmenu />
              <div className="my-1 border-t border-[#464554]/60" />
              {onSignOut && (
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 text-[#ffb4ab] hover:bg-[#262a35] transition-colors flex items-center gap-2 cursor-pointer"
                  onClick={() => {
                    setMenuOpen(false)
                    onSignOut()
                  }}
                >
                  <IconSignOut size={15} />
                  <span>{t('header.signOut')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
