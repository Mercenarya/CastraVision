import fs from 'node:fs'
import path from 'node:path'

const filePath = path.resolve('CastraView/src/system-admin/screens/CreateCompanyScreen.jsx')
let code = fs.readFileSync(filePath, 'utf-8')

// Add useLanguage import
if (!code.includes("import { useLanguage }")) {
  code = code.replace(
    "import React, { useState, useId } from 'react'",
    "import React, { useState, useId } from 'react'\nimport { useLanguage } from '@/hooks/useLanguage'"
  )
}

// Add const { t } = useLanguage()
code = code.replace(
  "  onCreateCompany,\n}) {",
  "  onCreateCompany,\n}) {\n  const { t } = useLanguage()"
)

// Update getValidationAlert
code = code.replace(
  `          title: 'Validation Error: Invalid Company Account Email',
          tag: 'REJECTED',
          message: \`The domain \${emailDomain} is not a recognized corporate domain. Free email providers (@gmail.com, @yahoo.com) are strictly prohibited for tenant administration.\`,`,
  `          title: t('systemAdminScreen.alertInvalidEmailTitle'),
          tag: t('systemAdminScreen.alertInvalidEmailTag'),
          message: t('systemAdminScreen.alertInvalidEmailDesc', { domain: emailDomain }),`
)

code = code.replace(
  `          title: 'Duplicate Tenant Notice',
          tag: 'Collision Detected',
          message: \`An organization with identifier \${cleanSlug || cleanName} or domain \${cleanDomain || 'domain'} is already registered on cluster node us-east-core-01. Please specify a unique corporate domain.\`,`,
  `          title: t('systemAdminScreen.alertDuplicateTenantTitle'),
          tag: t('systemAdminScreen.alertDuplicateTenantTag'),
          message: t('systemAdminScreen.alertDuplicateTenantDesc', { id: cleanSlug || cleanName, domain: cleanDomain || 'domain' }),`
)

code = code.replace(
  `          title: 'Account Provisioning Ready',
          tag: 'Pre-Flight Passed',
          message: \`Namespace \${cleanSlug} validated. Ready for root tenant cluster initialization across physical NVMe volumes (Simulated Pre-Flight).\`,`,
  `          title: t('systemAdminScreen.alertReadyTitle'),
          tag: t('systemAdminScreen.alertReadyTag'),
          message: t('systemAdminScreen.alertReadyDesc', { slug: cleanSlug }),`
)

// Dev previews
code = code.replace(
  `        title: 'Validation Error: Invalid Company Account Email',
        tag: 'REJECTED',
        message:
          'The domain company@gmail.com is not a recognized corporate domain. Free email providers (@gmail.com, @yahoo.com) are strictly prohibited for tenant administration.',`,
  `        title: t('systemAdminScreen.alertInvalidEmailTitle'),
        tag: t('systemAdminScreen.alertInvalidEmailTag'),
        message: t('systemAdminScreen.alertInvalidEmailDesc', { domain: 'company@gmail.com' }),`
)

code = code.replace(
  `        title: 'Duplicate Tenant Notice',
        tag: 'Collision Detected',
        message:
          'An organization with identifier acmecorp or domain acmecorp.com is already registered on cluster node us-east-core-01. Please specify a unique corporate domain.',`,
  `        title: t('systemAdminScreen.alertDuplicateTenantTitle'),
        tag: t('systemAdminScreen.alertDuplicateTenantTag'),
        message: t('systemAdminScreen.alertDuplicateTenantDesc', { id: 'acmecorp', domain: 'acmecorp.com' }),`
)

code = code.replace(
  `        title: 'Account Provisioning Ready',
        tag: 'Pre-Flight Passed',
        message:
          'Namespace apex-logistics validated. Ready for root tenant cluster initialization across physical NVMe volumes (Simulated Pre-Flight).',`,
  `        title: t('systemAdminScreen.alertReadyTitle'),
        tag: t('systemAdminScreen.alertReadyTag'),
        message: t('systemAdminScreen.alertReadyDesc', { slug: 'apex-logistics' }),`
)

// Breadcrumbs & headings
code = code.replace(
  `            Company Management
          </button>
          <span className="sa-breadcrumb-sep">/</span>
          <span className="sa-breadcrumb-active">Create Company Account</span>`,
  `            {t('systemAdminScreen.companyManagementTitle')}
          </button>
          <span className="sa-breadcrumb-sep">/</span>
          <span className="sa-breadcrumb-active">{t('systemAdminScreen.createCompanyTitle')}</span>`
)

code = code.replace(
  `        <h1 className="sa-create-title">Create Company Account</h1>
        <p className="sa-create-subtitle">
          Provision a new isolated tenant organization on the CastraVision core cluster.
        </p>`,
  `        <h1 className="sa-create-title">{t('systemAdminScreen.createCompanyTitle')}</h1>
        <p className="sa-create-subtitle">
          {t('systemAdminScreen.createCompanySubtitle')}
        </p>`
)

// Dev Preview toolbar
code = code.replace(
  `              Auto (Form Input)
            </button>
            <button
              type="button"
              className={\`sa-dev-btn \${devPreviewState === 'invalid-email' ? 'active' : ''}\`}
              onClick={() => setDevPreviewState('invalid-email')}
            >
              Preview 1: Invalid Email
            </button>
            <button
              type="button"
              className={\`sa-dev-btn \${devPreviewState === 'duplicate-tenant' ? 'active' : ''}\`}
              onClick={() => setDevPreviewState('duplicate-tenant')}
            >
              Preview 2: Duplicate Tenant
            </button>
            <button
              type="button"
              className={\`sa-dev-btn \${devPreviewState === 'provisioning-ready' ? 'active' : ''}\`}
              onClick={() => setDevPreviewState('provisioning-ready')}
            >
              Preview 3: Provisioning Ready`,
  `              {t('systemAdminScreen.devPreviewAuto')}
            </button>
            <button
              type="button"
              className={\`sa-dev-btn \${devPreviewState === 'invalid-email' ? 'active' : ''}\`}
              onClick={() => setDevPreviewState('invalid-email')}
            >
              {t('systemAdminScreen.devPreviewInvalid')}
            </button>
            <button
              type="button"
              className={\`sa-dev-btn \${devPreviewState === 'duplicate-tenant' ? 'active' : ''}\`}
              onClick={() => setDevPreviewState('duplicate-tenant')}
            >
              {t('systemAdminScreen.devPreviewDuplicate')}
            </button>
            <button
              type="button"
              className={\`sa-dev-btn \${devPreviewState === 'provisioning-ready' ? 'active' : ''}\`}
              onClick={() => setDevPreviewState('provisioning-ready')}
            >
              {t('systemAdminScreen.devPreviewReady')}`
)

// Form labels & placeholders
code = code.replace(
  `                <label htmlFor={nameInputId} className="sa-form-label">
                  COMPANY NAME
                </label>
                <input
                  id={nameInputId}
                  type="text"
                  className="sa-input"
                  placeholder="Apex Logistics Global"`,
  `                <label htmlFor={nameInputId} className="sa-form-label">
                  {t('systemAdminScreen.formCompanyName')}
                </label>
                <input
                  id={nameInputId}
                  type="text"
                  className="sa-input"
                  placeholder={t('systemAdminScreen.formCompanyNamePlaceholder')} `
)

code = code.replace(
  `                  <label htmlFor={emailInputId} className="sa-form-label">
                    COMPANY ACCOUNT EMAIL
                  </label>
                  <input
                    id={emailInputId}
                    type="email"
                    className="sa-input"
                    placeholder="admin@apexlogistics.io"`,
  `                  <label htmlFor={emailInputId} className="sa-form-label">
                    {t('systemAdminScreen.formAccountEmail')}
                  </label>
                  <input
                    id={emailInputId}
                    type="email"
                    className="sa-input"
                    placeholder={t('systemAdminScreen.formAccountEmailPlaceholder')}`
)

code = code.replace(
  `                  <label htmlFor={domainInputId} className="sa-form-label">
                    AUTHORIZED BUSINESS DOMAIN
                  </label>
                  <input
                    id={domainInputId}
                    type="text"
                    className="sa-input"
                    placeholder="apexlogistics.io"`,
  `                  <label htmlFor={domainInputId} className="sa-form-label">
                    {t('systemAdminScreen.formDomain')}
                  </label>
                  <input
                    id={domainInputId}
                    type="text"
                    className="sa-input"
                    placeholder={t('systemAdminScreen.formDomainPlaceholder')}`
)

code = code.replace(
  `                <label htmlFor={slugInputId} className="sa-form-label">
                  ORGANIZATION IDENTIFIER (SLUG)
                </label>
                <div className="sa-slug-input-wrap">
                  <span className="sa-slug-prefix">castra.io/</span>
                  <input
                    id={slugInputId}
                    type="text"
                    className="sa-slug-input"
                    placeholder="apex-logistics"`,
  `                <label htmlFor={slugInputId} className="sa-form-label">
                  {t('systemAdminScreen.formSlug')}
                </label>
                <div className="sa-slug-input-wrap">
                  <span className="sa-slug-prefix">castra.io/</span>
                  <input
                    id={slugInputId}
                    type="text"
                    className="sa-slug-input"
                    placeholder={t('systemAdminScreen.formSlugPlaceholder')}`
)

// Status selector
code = code.replace(
  `                <span className="sa-form-label">INITIAL PROVISIONING STATUS</span>`,
  `                <span className="sa-form-label">{t('systemAdminScreen.formInitialStatus')}</span>`
)

code = code.replace(
  `<span className="sa-option-title">Active Tenant</span>`,
  `<span className="sa-option-title">{t('systemAdminScreen.statusActive')}</span>`
)

code = code.replace(
  `<span className="sa-option-title">Inactive (Pending Setup)</span>`,
  `<span className="sa-option-title">{t('systemAdminScreen.statusInactive')}</span>`
)

// Notes
code = code.replace(
  `                <label htmlFor={notesInputId} className="sa-form-label">
                  ACCOUNT NOTES (OPTIONAL)
                </label>
                <textarea
                  id={notesInputId}
                  className="sa-textarea"
                  rows={2}
                  placeholder="Initial enterprise pilot provisioning."`,
  `                <label htmlFor={notesInputId} className="sa-form-label">
                  {t('systemAdminScreen.formNotes')}
                </label>
                <textarea
                  id={notesInputId}
                  className="sa-textarea"
                  rows={2}
                  placeholder={t('systemAdminScreen.formNotesPlaceholder')}`
)

// Bottom bar buttons
code = code.replace(
  `          <button
            type="button"
            className="sa-btn sa-btn-cancel"
            onClick={() => onNavigate('sa-company-mgmt')}
          >
            Cancel
          </button>`,
  `          <button
            type="button"
            className="sa-btn sa-btn-cancel"
            onClick={() => onNavigate('sa-company-mgmt')}
          >
            {t('common.cancel')}
          </button>`
)

code = code.replace(
  `            Reset Fields
          </button>`,
  `            {t('common.reset')}
          </button>`
)

code = code.replace(
  `                Creating Account...
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Create Account`,
  `                {t('systemAdminScreen.btnProvisioningTenant')}
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                {t('systemAdminScreen.btnProvisionTenant')}`
)

fs.writeFileSync(filePath, code, 'utf-8')
console.log('CreateCompanyScreen updated!')
