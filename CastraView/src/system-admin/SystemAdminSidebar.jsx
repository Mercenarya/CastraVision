import React from 'react'
import { useLanguage } from '@/hooks/useLanguage'

/**
 * SystemAdminSidebar
 * Shared sidebar for all System Admin screens with strictly scoped platform navigation.
 */
export function SystemAdminSidebar({ activeTab, onNavigate, isDrawer = false, onClose }) {
  const { t, tx } = useLanguage()

  const navItems = [
    {
      id: 'sa-dashboard',
      label: t('navigation.dashboard'),
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
        </svg>
      ),
    },
    {
      id: 'sa-company-mgmt',
      label: t('navigation.companyManagement'),
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 21h18" />
          <path d="M9 8h1" />
          <path d="M9 12h1" />
          <path d="M9 16h1" />
          <path d="M14 8h1" />
          <path d="M14 12h1" />
          <path d="M14 16h1" />
          <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16" />
        </svg>
      ),
    },
    {
      id: 'sa-feedback',
      label: tx('Phản hồi người dùng', 'User Feedback'),
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          <path d="M8 10h8" />
          <path d="M8 14h5" />
        </svg>
      ),
    },
  ]

  // Map sub-screens to top-level sidebar highlight
  const isDashboardActive = activeTab === 'sa-dashboard'
  const isCompanyMgmtActive =
    activeTab === 'sa-company-mgmt' ||
    activeTab === 'sa-company-overview' ||
    activeTab === 'sa-create-company'
  const isFeedbackActive = activeTab === 'sa-feedback'

  return (
    <aside className={`sa-sidebar ${isDrawer ? 'sa-sidebar-drawer' : ''}`}>
      {/* Brand Header */}
      <div className="sa-sidebar-brand">
        <div className="sa-brand-row">
          <div className="sa-brand-logo">
            <span className="sa-brand-dot" />
            <span className="sa-brand-title">CastraVision</span>
          </div>
          <span className="sa-badge-purple">{t('roles.sysAdminBadge')}</span>
          {isDrawer && (
            <button
              type="button"
              className="sa-drawer-close-btn"
              onClick={onClose}
              aria-label={t('common.close')}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Navigation Section */}
      <div className="sa-nav-section">
        <div className="sa-nav-section-title">{t('navigation.infrastructureControl')}</div>
        <nav className="sa-nav-list">
          {navItems.map((item) => {
            const isActive =
              item.id === 'sa-dashboard'
                ? isDashboardActive
                : item.id === 'sa-feedback'
                  ? isFeedbackActive
                  : isCompanyMgmtActive

            return (
              <button
                key={item.id}
                type="button"
                className={`sa-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  onNavigate(item.id)
                  if (isDrawer && onClose) onClose()
                }}
              >
                <span className="sa-nav-icon">{item.icon}</span>
                <span className="sa-nav-text">{item.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Bottom Privacy Notice */}
      <div className="sa-sidebar-footer">
        <div className="sa-privacy-badge-box">
          <div className="sa-privacy-badge-header">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span className="sa-privacy-badge-title">Strict Tenant Privacy</span>
          </div>
          <div className="sa-privacy-badge-subtext">
            Quản trị metadata và số liệu tổng hợp; không cung cấp danh sách nhân viên.
          </div>
        </div>
      </div>
    </aside>
  )
}
