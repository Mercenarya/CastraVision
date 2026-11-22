import React, { useState, useMemo, useEffect } from 'react'
import { SystemAdminSidebar } from './SystemAdminSidebar'
import { SystemAdminHeader } from './SystemAdminHeader'
import { PlatformOverviewScreen } from './screens/PlatformOverviewScreen'
import { CompanyManagementScreen } from './screens/CompanyManagementScreen'
import { CompanyOverviewScreen } from './screens/CompanyOverviewScreen'
import { CreateCompanyScreen } from './screens/CreateCompanyScreen'
import { INITIAL_COMPANIES } from './mockData'
import SettingsPage from '@/pages/SettingsPage'
import './system-admin.css'

/**
 * SystemAdminLayout — Master layout container for System Admin operations
 */
export function SystemAdminLayout({ user, page, onNavigate, onLogout, onSignOut, notify, onUserUpdate }) {
  const [internalTab, setInternalTab] = useState(page || 'sa-dashboard')
  const activeTab = page === 'profile' ? 'profile' : internalTab
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [companies, setCompanies] = useState(INITIAL_COMPANIES)
  const [selectedCompanyId, setSelectedCompanyId] = useState(
    INITIAL_COMPANIES[0]?.id || 'cv-org-9041'
  )
  const [globalSearch, setGlobalSearch] = useState('')

  useEffect(() => {
    if (page && page !== internalTab) {
      setInternalTab(page)
    }
  }, [page, internalTab])

  const handleSignOut = onLogout || onSignOut

  // Close drawer on Escape key and prevent body scroll when drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = originalOverflow
    }
  }, [mobileMenuOpen])

  // Dynamically compute platform metrics from current companies registry
  const metrics = useMemo(() => {
    const total = companies.length
    const active = companies.filter((c) => c.status === 'Active').length
    const inactive = total - active
    const aggregateEmployees = companies.reduce(
      (acc, c) =>
        acc +
        (typeof c.employeeCount === 'number' && c.employeeCount >= 0
          ? c.employeeCount
          : 0),
      0
    )

    // Accurate licensed seats calculation: sum only valid numeric values >= 0
    let validSeatCount = 0
    let seatSum = 0
    companies.forEach((c) => {
      if (
        typeof c.licensedSeats === 'number' &&
        !isNaN(c.licensedSeats) &&
        c.licensedSeats >= 0
      ) {
        seatSum += c.licensedSeats
        validSeatCount++
      }
    })

    const hasSeatData = validSeatCount > 0
    const isPartialSeats = validSeatCount > 0 && validSeatCount < total

    return {
      totalRegistered: total,
      activeTenants: active,
      inactiveTenants: inactive,
      aggregateHeadcount: aggregateEmployees,
      allocatedSeats: hasSeatData ? seatSum : null,
      isPartialSeats,
      seatReportingCount: validSeatCount,
    }
  }, [companies])

  // Get currently selected company record
  const selectedCompany = useMemo(() => {
    return companies.find((c) => c.id === selectedCompanyId) || companies[0]
  }, [companies, selectedCompanyId])

  // Navigation handler
  const handleNavigate = (tab) => {
    setInternalTab(tab)
    if (onNavigate) onNavigate(tab)
    setMobileMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Company selection handler
  const handleSelectCompany = (company) => {
    setSelectedCompanyId(company.id)
    handleNavigate('sa-company-overview')
  }

  // Create company handler
  const handleCreateCompany = (newCompany) => {
    setCompanies((prev) => [newCompany, ...prev])
    setSelectedCompanyId(newCompany.id)
    if (notify) notify(`Company "${newCompany.name}" added to the local demo session. No backend tenant was provisioned.`)
  }

  // Update company handler
  const handleUpdateCompany = (updatedCompany) => {
    setCompanies((prev) =>
      prev.map((c) => (c.id === updatedCompany.id ? updatedCompany : c))
    )
    if (notify) notify(`Organization details for "${updatedCompany.name}" updated.`)
  }

  // Refresh handler
  const handleRefresh = () => {
    if (notify) notify('Platform state refreshed (local simulation).')
  }

  // Global search from top header
  const handleHeaderSearch = (val) => {
    setGlobalSearch(val)
    if (activeTab !== 'sa-company-mgmt' && activeTab !== 'sa-dashboard') {
      handleNavigate('sa-company-mgmt')
    }
  }

  return (
    <div className="sa-app-layout">
      {/* Fixed Left Sidebar (Desktop) */}
      <SystemAdminSidebar activeTab={activeTab} onNavigate={handleNavigate} />

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="sa-drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          role="presentation"
        >
          <div onClick={(e) => e.stopPropagation()} role="presentation">
            <SystemAdminSidebar
              activeTab={activeTab}
              onNavigate={handleNavigate}
              isDrawer={true}
              onClose={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="sa-main-content">
        {/* Top Header */}
        <SystemAdminHeader
          activeTab={activeTab}
          selectedCompany={selectedCompany}
          user={user}
          onLogout={handleSignOut}
          onNavigate={handleNavigate}
          searchTerm={globalSearch}
          onSearchChange={handleHeaderSearch}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Screen Routing */}
        <main className="sa-body-area">
          {(activeTab === 'sa-dashboard' || activeTab === 'overview') && (
            <PlatformOverviewScreen
              companies={companies}
              metrics={metrics}
              onNavigate={handleNavigate}
              onSelectCompany={handleSelectCompany}
              onRefresh={handleRefresh}
            />
          )}

          {activeTab === 'sa-company-mgmt' && (
            <CompanyManagementScreen
              companies={companies}
              metrics={metrics}
              onNavigate={handleNavigate}
              onSelectCompany={handleSelectCompany}
              onRefresh={handleRefresh}
            />
          )}

          {activeTab === 'sa-company-overview' && (
            <CompanyOverviewScreen
              key={selectedCompany?.id || 'default'}
              company={selectedCompany}
              onNavigate={handleNavigate}
              onUpdateCompany={handleUpdateCompany}
            />
          )}

          {activeTab === 'sa-create-company' && (
            <CreateCompanyScreen
              existingCompanies={companies}
              onNavigate={handleNavigate}
              onCreateCompany={handleCreateCompany}
            />
          )}

          {activeTab === 'profile' && (
            <div className="p-6 max-w-7xl mx-auto w-full">
              <SettingsPage
                user={user}
                actorRole="system_admin"
                notify={notify}
                onUserUpdate={onUserUpdate}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
