import React, { useState, useMemo } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import {
  MetricCard,
  StatusBadge,
  CompanyAvatar,
  TenantPrivacyNotice,
} from '../ui/Primitives'

/**
 * Screen 2: Company Management
 * Reference: companymanagement—systemadmin.png
 */
export function CompanyManagementScreen({
  companies,
  metrics,
  onNavigate,
  onSelectCompany,
  onRefresh,
}) {
  const { t } = useLanguage()
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL') // 'ALL' | 'ACTIVE' | 'INACTIVE'
  const [sortBy, setSortBy] = useState('newest') // 'newest' | 'oldest' | 'name-asc' | 'name-desc' | 'emp-desc'
  const [currentPage, setCurrentPage] = useState(1)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const pageSize = 8

  // Calculate filtered totals
  const totalCount = companies.length
  const activeCount = companies.filter((c) => c.status === 'Active').length
  const inactiveCount = companies.filter((c) => c.status !== 'Active').length

  // Calculate operational rate
  const operationalRate = useMemo(() => {
    if (!metrics.totalRegistered) return '0.0'
    return ((metrics.activeTenants / metrics.totalRegistered) * 100).toFixed(1)
  }, [metrics.totalRegistered, metrics.activeTenants])

  // Filter & Sort
  const processedCompanies = useMemo(() => {
    let result = [...companies]

    // Status filter
    if (statusFilter === 'ACTIVE') {
      result = result.filter((c) => c.status === 'Active')
    } else if (statusFilter === 'INACTIVE') {
      result = result.filter((c) => c.status !== 'Active')
    }

    // Search filter
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase()
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(term) ||
          (c.accountEmail && c.accountEmail.toLowerCase().includes(term)) ||
          (c.adminEmail && c.adminEmail.toLowerCase().includes(term)) ||
          (c.id && c.id.toLowerCase().includes(term)) ||
          (c.domain && c.domain.toLowerCase().includes(term)) ||
          (c.internalDomain && c.internalDomain.toLowerCase().includes(term))
      )
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name)
      if (sortBy === 'name-desc') return b.name.localeCompare(a.name)
      if (sortBy === 'emp-desc') return (b.employeeCount || 0) - (a.employeeCount || 0)
      if (sortBy === 'oldest') {
        return new Date(a.provisionedOn || 0) - new Date(b.provisionedOn || 0)
      }
      // default: newest
      return new Date(b.provisionedOn || 0) - new Date(a.provisionedOn || 0)
    })

    return result
  }, [companies, statusFilter, searchTerm, sortBy])

  // Pagination
  const totalFiltered = processedCompanies.length
  const totalPages = Math.ceil(totalFiltered / pageSize) || 1
  const paginatedCompanies = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return processedCompanies.slice(start, start + pageSize)
  }, [processedCompanies, currentPage, pageSize])

  const startIndex = totalFiltered === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const endIndex = Math.min(currentPage * pageSize, totalFiltered)

  const handleRefreshClick = () => {
    setIsRefreshing(true)
    if (onRefresh) onRefresh()
    setTimeout(() => setIsRefreshing(false), 500)
  }

  return (
    <div className="sa-page-container">
      {/* Page Header with Blue Accent Bar */}
      <div className="sa-page-header">
        <div className="sa-page-header-text">
          <div className="sa-page-title-row">
            <span className="sa-title-bar" />
            <h1 className="sa-page-title">{t('systemAdminScreen.managementTitle')}</h1>
          </div>
          <p className="sa-page-desc">
            {t('systemAdminScreen.managementSubtitle')}
          </p>
        </div>
        <div className="sa-page-actions">
          <button
            type="button"
            className="sa-btn sa-btn-secondary"
            onClick={handleRefreshClick}
            disabled={isRefreshing}
          >
            <svg
              className={`sa-btn-icon ${isRefreshing ? 'sa-spin' : ''}`}
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            {t('systemAdminScreen.refreshBtn')}
          </button>
          <button
            type="button"
            className="sa-btn sa-btn-primary"
            onClick={() => onNavigate('sa-create-company')}
          >
            <svg
              className="sa-btn-icon"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            {t('systemAdminScreen.createCompanyBtn')}
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="sa-kpi-grid">
        <MetricCard
          label={t('systemAdminScreen.kpiTotalTenants')}
          value={metrics.totalRegistered}
          unit={t('systemAdminScreen.kpiOrganizations')}
          subtext={t('systemAdminScreen.kpiCoverage')}
          dotColor="cyan"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
          }
        />
        <MetricCard
          label={t('systemAdminScreen.kpiActiveRouting')}
          value={metrics.activeTenants}
          badge={t('systemAdminScreen.kpiOperational', { rate: operationalRate })}
          badgeType="green-solid"
          subtext={t('systemAdminScreen.kpiRoutingNominal')}
          dotColor="green"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2">
              <path d="M6 3v12" />
              <circle cx="18" cy="6" r="3" />
              <circle cx="6" cy="18" r="3" />
              <path d="M18 9a9 9 0 0 1-9 9" />
            </svg>
          }
        />
        <MetricCard
          label={t('systemAdminScreen.kpiInactiveSuspended')}
          value={metrics.inactiveTenants}
          unit={t('systemAdminScreen.kpiNonEmittingNodes')}
          subtext={t('systemAdminScreen.kpiAwaitingReactivation')}
          dotColor="slate"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="10" y1="15" x2="10" y2="9" />
              <line x1="14" y1="15" x2="14" y2="9" />
            </svg>
          }
        />
        <MetricCard
          label={t('systemAdminScreen.kpiAllocatedSeats')}
          value={
            metrics.allocatedSeats !== null && metrics.allocatedSeats !== undefined
              ? metrics.allocatedSeats.toLocaleString()
              : t('systemAdminScreen.kpiUnavailable')
          }
          unit={
            metrics.allocatedSeats !== null && metrics.allocatedSeats !== undefined
              ? `${t('systemAdminScreen.kpiDemoSeats')}${metrics.isPartialSeats ? t('systemAdminScreen.kpiPartial') : ''}`
              : ''
          }
          subtext={
            metrics.allocatedSeats !== null && metrics.allocatedSeats !== undefined
              ? t('systemAdminScreen.kpiCapacityLedger', {
                  reporting: metrics.seatReportingCount,
                  total: metrics.totalRegistered,
                })
              : t('systemAdminScreen.kpiNoAllocationData')
          }
          dotColor={metrics.allocatedSeats !== null ? 'purple' : 'slate'}
          highlight={true}
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#c084fc" strokeWidth="2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <rect x="16" y="8" width="6" height="4" rx="1" />
            </svg>
          }
        />
      </div>

      {/* Filter and Search Toolbar */}
      <div className="sa-card sa-filter-card">
        <div className="sa-filter-toolbar">
          {/* Search */}
          <div className="sa-search-wrapper">
            <svg
              className="sa-search-icon"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="sa-input-search"
              placeholder={t('systemAdminScreen.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setCurrentPage(1)
              }}
            />
          </div>

          {/* Right Controls: Segmented Group + Sort */}
          <div className="sa-filter-controls-right">
            {/* Status Segmented Buttons */}
            <div className="sa-filter-segmented-group">
              <button
                type="button"
                className={`sa-filter-pill ${statusFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter('ALL')
                  setCurrentPage(1)
                }}
              >
                {t('systemAdminScreen.allCompaniesFilter', { count: totalCount })}
              </button>
              <button
                type="button"
                className={`sa-filter-pill ${statusFilter === 'ACTIVE' ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter('ACTIVE')
                  setCurrentPage(1)
                }}
              >
                {t('systemAdminScreen.activeFilter', { count: activeCount })}
              </button>
              <button
                type="button"
                className={`sa-filter-pill ${statusFilter === 'INACTIVE' ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter('INACTIVE')
                  setCurrentPage(1)
                }}
              >
                {t('systemAdminScreen.inactiveFilter', { count: inactiveCount })}
              </button>
            </div>

            {/* Sort Selector */}
            <div className="sa-sort-row">
              <div className="sa-sort-wrapper">
                <svg
                  className="sa-sort-icon"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="12" x2="14" y2="12" />
                  <line x1="4" y1="18" x2="8" y2="18" />
                </svg>
                <select
                  id="sa-sort-select"
                  className="sa-sort-select"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value)
                    setCurrentPage(1)
                  }}
                >
                  <option value="newest">{t('systemAdminScreen.sortNewest')}</option>
                  <option value="oldest">{t('systemAdminScreen.sortOldest')}</option>
                  <option value="name-asc">{t('systemAdminScreen.sortNameAsc')}</option>
                  <option value="name-desc">{t('systemAdminScreen.sortNameDesc')}</option>
                  <option value="emp-desc">{t('systemAdminScreen.sortEmpDesc')}</option>
                </select>
                <svg
                  className="sa-sort-chevron"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Company Table */}
      <div className="sa-card sa-table-card">
        <div className="sa-table-responsive">
          <table className="sa-table">
            <thead>
              <tr>
                <th>{t('systemAdminScreen.colCompanyName')}</th>
                <th>{t('systemAdminScreen.colAccountEmail')}</th>
                <th>{t('systemAdminScreen.colRoutingStatus')}</th>
                <th>{t('systemAdminScreen.colEmployeeCount')}</th>
                <th>{t('systemAdminScreen.colProvisionedOn')}</th>
                <th style={{ textAlign: 'right' }}>{t('systemAdminScreen.colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {paginatedCompanies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="sa-table-empty">
                    <div className="sa-empty-state">
                      <div className="sa-empty-icon">🔍</div>
                      <div className="sa-empty-title">{t('systemAdminScreen.noCompaniesFound')}</div>
                      <p className="sa-empty-desc">
                        {t('systemAdminScreen.noCompaniesFoundDesc')}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedCompanies.map((company) => (
                  <tr key={company.id}>
                    <td>
                      <div className="sa-company-cell">
                        <CompanyAvatar
                          initials={company.name.charAt(0).toUpperCase()}
                          bg={company.avatarBg}
                          size={36}
                          rounded="square"
                        />
                        <div className="sa-company-cell-info">
                          <span className="sa-company-name">{company.name}</span>
                          <span className="sa-company-subid">ID: {company.id}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="sa-text-mono">{company.accountEmail || company.email}</span>
                    </td>
                    <td>
                      <StatusBadge status={company.status} />
                    </td>
                    <td>
                      <div className="sa-headcount-cell">
                        <span className="sa-headcount-val">
                          {company.employeeCount ?? 0}
                        </span>
                        <span className="sa-headcount-sub">{t('systemAdminScreen.rosterMembers')}</span>
                      </div>
                    </td>
                    <td>
                      <span className="sa-text-muted">{company.provisionedOn}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="sa-btn-link"
                        onClick={() => {
                          onSelectCompany(company)
                          onNavigate('sa-company-overview')
                        }}
                      >
                        {t('systemAdminScreen.viewOverviewLink')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="sa-pagination-bar">
          <div className="sa-pagination-info">
            {t('systemAdminScreen.showingRecords', {
              start: startIndex,
              end: endIndex,
              total: totalFiltered,
            })}
          </div>
          <div className="sa-pagination-actions">
            <button
              type="button"
              className="sa-btn sa-btn-pagination"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              aria-label={t('systemAdminScreen.prevPage')}
            >
              ‹
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                className={`sa-pagination-page-btn ${currentPage === pageNum ? 'active' : ''}`}
                onClick={() => setCurrentPage(pageNum)}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              className="sa-btn sa-btn-pagination"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              aria-label={t('systemAdminScreen.nextPage')}
            >
              ›
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Privacy Notice (Management Variant) */}
      <TenantPrivacyNotice variant="management" />
    </div>
  )
}
