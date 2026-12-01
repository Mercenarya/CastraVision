# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working in this repository.

## Repository architecture

CastraVision is a full-stack marketing assistant:

- `CastraServices/` contains the Django REST API, models, authentication, permissions, campaign/business endpoints, background tasks, and migrations.
- `CastraVision/` contains Django project configuration and URL/WSGI/ASGI entry points.
- `CastraView/` is the React/Vite frontend. `src/main.jsx` mounts `App.jsx`.
- `Utils/`, `Datasources/`, `data/`, `docs/`, and `supabase/` hold supporting utilities, external-data integrations, sample data, documentation, and Supabase-related scripts.
- `.github/workflows/ci.yml` runs backend Ruff/pytest checks and frontend dependency installation, lint, and build checks.

The product flow is layered: users configure business and campaign data, the backend exposes authenticated API operations, AI-oriented services produce strategy/content/budget outputs, and the frontend presents those workflows with role-based access.

## Development commands

Frontend commands run from `CastraView/`:

```bash
npm install
npm run dev
npm run lint
npm run build
npm run preview
```

Vite proxies `/api` to `http://127.0.0.1:8000` by default. Override this with `VITE_API_PROXY_TARGET`. The Supabase-backed API helper also reads `VITE_API_URL`.

Backend commands run from the repository root:

```bash
python manage.py runserver
python manage.py migrate
pytest
pytest CastraServices/test_authentication.py
ruff check CastraVision CastraServices
```

`CastraView/package.json` currently has no `test` script and does not declare Vitest or Testing Library, although Vitest configuration and frontend test files are present. Do not install dependencies as part of ordinary changes or assume frontend tests run. If the repository's test dependencies are available in the environment, run one test file from `CastraView/` with:

```bash
npx vitest run src/auth/permissions.test.js
```

## Frontend data and role flow

`App.jsx` owns the active Django-session flow: session bootstrap, `/api/...` calls with same-origin credentials and CSRF headers, profile/campaign/strategy state, page selection, toast state, logout, and active platform/workspace rendering.

There is also a separate legacy/Supabase-oriented actor flow in `actor-ui/ActorPages.jsx`. Do not merge its authentication with `App.jsx`:

- `App.jsx` uses its local Django-session API helper.
- `lib/api.js` obtains a Supabase access token before calling the API.
- `auth/AuthProvider.jsx` resolves Supabase workspace membership and role.

Workspace role identifiers are `admin`, `manager`, and `member`. `manager` is displayed as **Leader** and `member` as **Member**; these are display labels only and must not replace stored/API values. Platform roles are `system_admin` and `company_admin`.

- `auth/permissions.js` defines workspace capabilities, default landing pages, role resolution, and FR04 approval-queue authorization.
- `navigation.js` defines platform/workspace navigation and capability filtering.
- `company-admin/` and `system-admin/` contain platform-role layouts and must remain independent of workspace dashboard changes.
- `member/screens/` and `leader/screens/` contain screen-level composition and interaction state; corresponding `ui/` directories contain presentational views and role-scoped styles.
- `actor-ui/ActorPages.jsx` owns shared actor primitives and compatibility exports. Preserve existing exports used by tests or callers.

Preserve onboarding gates, capability filtering, direct page authorization, role identifiers, session behavior, CSRF handling, API payloads, and unrelated platform-role behavior when changing frontend screens.

## Frontend styling and rules

The frontend uses global project styles and `--cv-*` design tokens in addition to role/platform styles. New role-specific selectors should be scoped with role-prefixed class names and should reuse existing tokens rather than changing broad global selectors.

The checked-in `.claude/rules/` files are authoritative. Their important project-specific requirements are focused functional React components, clear and testable code, CSS variables, accessible UI, input validation at API boundaries, and preservation of authentication/authorization contracts. Comments should explain constraints or reasons rather than restating code. Use the existing Conventional Commits format only when a commit is explicitly requested.

For Figma-based UI work, inspect the relevant design frame and existing project components/tokens first. If the design source is unavailable, implement only from confirmed repository behavior and state that visual fidelity is unverified.

---

## Manager / Leader Role — Complete Functional Specification

### Role Identity

- **Stored/API role identifier**: `manager`
- **Display label in UI**: "Leader" (shown in sidebar badge, role label)
- **Platform context**: Workspace role (inside a company's workspace)
- **Navigation section caption**: "WORKSPACE"
- **Default landing page**: `emp-dashboard` (shared with admin/member, filtered by capabilities)

### Capability Matrix (from `auth/permissions.js`)

| Capability | Manager | Admin | Member |
|---|---|---|---|
| `overview` | ✅ | ✅ | ✅ |
| `business:read` | ✅ | ✅ | ✅ |
| `business:write` | ❌ | ✅ | ❌ |
| `campaign:read` | ✅ | ✅ | ✅ |
| `campaign:import` | ✅ | ✅ | ✅ |
| `strategy:read` | ✅ | ✅ | ✅ |
| `strategy:generate` | ✅ | ✅ | ✅ |
| `content:write` | ✅ | ✅ | ✅ |
| `budget:write` | ✅ | ✅ | ❌ (read only) |
| `budget:read` | ✅ | ✅ | ✅ |
| `approval:write` | ✅ | ✅ | ❌ |
| `reports:write` | ✅ | ✅ | ❌ (read only) |
| `reports:read` | ✅ | ✅ | ✅ |
| `members:manage` | ❌ | ✅ | ❌ |
| `audit:read` | ❌ | ✅ | ❌ |
| `notifications:read` | ✅ | ✅ | ✅ |
| `competitor:read` | ✅ | ✅ | ✅ |

**Key differentiators for Manager vs Member:**
- `budget:write` — Can propose and approve budget reallocations
- `approval:write` — Access to approval queue (FR04 governance)
- `reports:write` — Can generate/export reports
- `strategy:generate` — Can trigger AI strategy generation

**Manager vs Admin:**
- Cannot `business:write`, `members:manage`, `audit:read`

### Navigation Items Available to Manager (from `navigation.js`)

Filtered by capabilities above:

1. **Dashboard** (`emp-dashboard`) — Always visible
2. **Strategy Creation** (`emp-strategy`) — `strategy:read`
3. **Content Generation** (`emp-content`) — `content:write`
4. **Campaign Data Import** (`emp-import`) — `campaign:import`
5. **Performance Monitoring** (`emp-performance`) — `campaign:read`
6. **Budget Optimization** (`emp-budget`) — `budget:write` ⚡ Manager-exclusive
7. **Competitor Analysis** (`emp-competitor`) — `competitor:read`
8. **Reports** (`emp-reports`) — `reports:write` ⚡ Manager-exclusive
9. **Approval Queue** (`emp-approvals`) — `approval:write` ⚡ Manager-exclusive (FR04)
10. **Notifications** (`emp-notifications`) — `notifications:read`
11. **My Profile** (`emp-profile`) — Always visible

### Core Screens in `CastraView/src/leader/screens/`

| Screen | File | Primary Function |
|---|---|---|
| **Dashboard** | `LeaderDashboard.jsx` + `ui/LeaderDashboardView.jsx` | Real-time squad telemetry: KPIs, campaign performance charts (CPA/ROAS by channel), team execution tracking, pending content reviews, assigned campaigns overview, AI campaign insights with budget reallocation proposals |
| **Content Review** | `LeaderContentReview.jsx` | Review/approve/reject/escalate creative proposals (hook, headline, body, CTA, visual notes) with brand governance checks (prohibited claims, tone alignment, discount verification) |
| **Budget Review** | `LeaderBudgetReview.jsx` | Review AI-proposed budget reallocations across channels; enforces ±20% variance threshold (FR04) — auto-locks direct approval if exceeded, requires escalation to Marketing Manager |
| **Performance** | `LeaderPerformance.jsx` | Cross-channel analytics (spend, ROAS, CPA), AI recommendations (budget shifts, creative fatigue), team output table with approval rates and review times |
| **Strategy Studio** | `LeaderStrategyStudio.jsx` | Macro strategy oversight: active pipelines, Monte Carlo ROAS vs risk scatter, global inference constraints (brand safety, budget reallocation, audience expansion toggles), tactical channel allocation, pending strategy directives review |
| **Approval Queue** | `LeaderApprovalQueue.jsx` | Central queue for content/budget/strategy proposals awaiting Leader decision |
| **Campaigns** | `LeaderCampaigns.jsx` | Campaign list and management |
| **Workflow Composer** | `WorkflowComposer.jsx` | Strategy/content creation workflows |
| **Workflow Account** | `WorkflowAccount.jsx` | Account/profile settings |
| **Workflow Import** | `WorkflowImport.jsx` | Campaign data import |
| **Workflow Notifications** | `WorkflowNotifications.jsx` | Notification center |
| **Workflow Performance** | `WorkflowPerformance.jsx` | Shared performance component |

### FR04 Human-in-the-Loop Governance (Critical)

The Manager/Leader role is the **Tier 1 gatekeeper** for automated AI decisions:

1. **Budget Reallocation Threshold**: ±20% variance on any channel
   - Within threshold → Leader can directly approve
   - Exceeds threshold → **Approve button locked**, must "Escalate to Marketing Manager" (Tier 2)

2. **Content Proposals**: All AI-generated creative assets require Leader sign-off before dispatch to execution pool

3. **Strategy Directives**: Algorithmic proposals from growth squads require Leader authorization

4. **Audit Trail**: Every decision (approve/reject/escalate/modify) logged under FR11

### Key UI Components in `CastraView/src/leader/`

| Component | Purpose |
|---|---|
| `LeaderLayout.jsx` | Sidebar + header shell for Leader workspace |
| `LeaderSidebar.jsx` | Navigation rail with capability-filtered items |
| `WorkflowPanel.jsx` | Shared loading/error/empty state panel |
| `LeaderModals.jsx` | Reject/Revision/Escalate/Approve/History modals |
| `LeaderProposalReview.jsx` | Shared proposal detail view |
| `WorkflowInbox.jsx` | Inbox-style list for approvals |
| `WorkflowStudio.jsx` | Composer studio layout |
| `components/WorkflowBudgetForm.jsx` | Budget allocation form |
| `components/WorkflowCampaignSelect.jsx` | Campaign selector |
| `components/WorkflowPanel.jsx` | Panel wrapper |
| `components/WorkflowRecommendation.jsx` | AI recommendation card |

### Manager's Marketing Project Value Proposition

**What the Manager role enables for marketing teams:**

1. **Governance & Control** — Prevents runaway AI budget shifts; enforces human sign-off on spend reallocations (>20% triggers escalation)

2. **Quality Assurance** — Reviews every AI-generated creative asset (hooks, headlines, body copy, CTAs) against brand safety checks (prohibited claims, tone alignment, discount verification)

3. **Performance Optimization** — Real-time cross-channel dashboards (CPA, ROAS by Meta/Google/TikTok); AI recommendations for budget shifts and creative fatigue detection

4. **Team Coordination** — Squad workload visualization, task completion tracking, approval rate monitoring, average review time metrics

5. **Strategic Oversight** — Monte Carlo simulation views (ROAS vs risk exposure), global inference constraint toggles (brand safety, autonomous budget reallocation, audience expansion locks), tactical channel allocation targets

6. **Audit & Compliance** — Full decision trail (FR11) for every approval/rejection/escalation with justification

### Data Flow for Manager Actions

```
AI Engine (Autonomous Pipeline)
    │
    ├─► Content Proposal → LeaderContentReview → Approve/Request Revision/Reject/Escalate
    ├─► Budget Proposal → LeaderBudgetReview → Approve (if ≤20%) / Escalate to Marketing Manager (if >20%)
    └─► Strategy Directive → LeaderStrategyStudio → Review & Approve / Inspect Model
```

All actions route through `LeaderApprovalQueue` as the central hub.

### Integration Points with Backend (CastraServices)

- **API endpoints**: `/api/...` with same-origin credentials + CSRF headers (via `App.jsx` flow) or Supabase token (via `lib/api.js`)
- **Permissions enforced server-side**: `auth/permissions.js` mirrors backend RBAC
- **FR04 approval queue**: Backend holds proposals in pre-flight staging until Leader sign-off
- **Real-time sync**: Dashboard shows "Synchronized X mins ago" — polls backend for campaign performance, team metrics, pending counts

### Rules for Modifying Manager/Leader Screens

1. **Preserve role identifiers**: Use `manager` in code, `Leader` only in display (`ROLE_LABELS` in permissions.js)
2. **Capability gating**: Never hardcode visibility — use `can(role, capability)` from `auth/permissions.js`
3. **FR04 compliance**: Budget variance threshold (±20%) and escalation flow must remain intact
4. **Audit logging**: Every decision action must trigger `notify` callback for audit trail
5. **Navigation independence**: `company-admin/` and `system-admin/` layouts must not be affected
6. **Styling scope**: Use `ldr-` prefixed classes (e.g., `ldr-kpi-card`, `ldr-panel`, `ldr-channel-badge`) and `--cv-*` tokens
7. **Component separation**: Screen components (`screens/`) handle composition/state; `ui/` components are presentational only