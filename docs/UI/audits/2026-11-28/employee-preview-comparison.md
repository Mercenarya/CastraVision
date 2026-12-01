# Employee presentation remediation

## Reference and scope

Reference entry point: `preview/DashboardPreviewPage.jsx`, Employee branch. Overview renders `member/screens/MemberDashboard.jsx` → `MemberDashboardView`, the same view currently used by the live application. Consequently its empty preview is not an independent reference. The preserved screenshot `docs/UI/sidebar_screenshots/member_dashboard_initial_1794216614429.png` and the existing `member/ui/member.css` describe the original Overview arrangement. The screenshot is the additional visual reference; legacy CSS is read only, not imported into new code.

The remaining preview pages are inline illustrative panels. Preserve them unchanged. Live data must not be replaced with the preview's people, campaigns, AI claims or counts.

## Comparison before implementation

| Screen | Preview component/reference | Live component | Observed mismatch | Live source | Targeted files | Acceptance |
| --- | --- | --- | --- | --- | --- | --- |
| Shell | MemberLayout | EmployeeWorkspace + MemberLayout | Live nests outer padding, main padding and page padding, reducing usable width; inconsistent nested cards | Verified Auth/workspace | EmployeeWorkspace | One content gutter, same sidebar/header; no viewport overflow |
| Overview | Shared view; historical Overview screenshot | MemberDashboardView | Priority tasks full width instead of left column; studio/assistant below; campaign rows instead of cards; recent submissions lack table hierarchy | employeeOverview | New live-only Overview view | Five KPI positions, task/recent/campaign left column, 320px studio/checks/sprint right column; actual counts and unavailable sprint |
| Tasks | Inline task panel in DashboardPreviewPage | TaskBoard / TaskDetail | Missing eyebrow/subtitle/count, separator rows instead of individual inset task cards, loose filters | employee list/summary/task/update | Employee task presentation and optional TaskBoard presentation | Preview panel geometry and task cards; filters/paging/update retained |
| Content | Inline Content Studio panel | WorkflowStudio / WorkflowComposer / proposal review | Multiple nested bordered panels and padding; generic headings; composer workflow required beyond preview placeholder | leader workflow + Brand Safety | Employee content controller; optional shared presentation props | Single preview-style panel, clear form/template/safety regions; draft/review still functional |
| Campaigns | Sidebar has item; no matching preview body | EmployeeCampaigns / CampaignDetail | Existing plain rows do not match original Overview campaign cards | workflow campaigns/campaign | EmployeeCampaigns | Reference-style campaign cards and read-only details; explicitly no exact preview body available |
| Submissions | Inline individual inset cards | WorkflowInbox / LeaderApprovalQueue | Generic table and proposal/notification toggle replace the reference card list | workflow proposals/proposal/decide/revise | Live-only Employee submissions view | Cards show real title, ID/version/date/status and open exact proposal; filters/paging retained |
| Strategy | Inline read-only inset panel | EmployeeReferences / ReferenceDetail | Plain list and minimal detail hierarchy; repeated nested panels | approved strategy proposals | EmployeeReferences | Approved strategy cards, message/rationale/source fields, all existing draft functionality retained |
| Notifications | Inline update cards with badge | WorkflowInbox / WorkflowNotifications | Mixed proposals/notification tabs and nested cards rather than dedicated update page | workflow notifications/read_notification | Live-only Employee notifications view | Dedicated page, real unread count and timestamps, mark-read and exact record navigation |
| Settings | Inline identity panel | SettingsPage | Workspace-wide shared tab layout differs from compact identity reference; actual security actions must stay | existing Settings services | Employee identity header/frame, existing SettingsPage | Reference identity header and inset summary above functional settings; no role editing introduced |

Nested detail views include task editor, proposal revision/history/submit confirmation, strategy detail/draft, campaign detail, profile/security settings and Brand Safety results. They inherit the Employee frame while retaining their existing validation, version and permission checks.

## Fresh hosted inventory (read only)

See `employee-greenstep-preflight.json`. Primary Employee: 10 tasks (2 todo, 3 in progress, 1 blocked, 4 completed), all currently linked and with deadlines; 12 own proposals (3 draft, 4 pending, 4 approved, 1 rejected), no current revision-requested sample; 19 loaded notifications, 18 unread. These are actor-scoped counts, not tenant totals.

## Hosted addition plan — approved and executed

The user approved this plan in-session. The user subsequently approved one additional UI-created QA draft, bringing new content proposals to nine. Its read-back is recorded in `employee-ui-create-readback.json`; final verification is in `employee-remediation-report.md`.

Run `DEMO-EMPLOYEE-GREENSTEP-20261128` in project `oviqgptccjjdaaqxabwv`, workspace `42f901f0-39d5-443b-a951-a10f55e9cddc` only:

- One new Content Team demo campaign, no performance observations, preserving the five existing campaigns.
- One approved reference strategy: Marketing Manager creates/self-approves under the existing policy.
- Eight ad-content proposals authored by the existing primary Employee: two draft, two pending, one revision-requested, one approved, one rejected and one revised/resubmitted pending. Leader performs reviews. All text explicitly DEMO/SYNTHETIC.
- Six tasks assigned by the existing Leader: three to the primary Employee, two to existing Employee 3, one to existing Employee 4, all in Content; include no deadline, no proposal link, overdue, todo/in-progress/blocked/completed cases. Tasks link only to the assignee's own proposals.
- Notifications/audits generated by real operations. Mark one new run-related notification read using its recipient's JWT; do not fabricate either table.
- Verify a temporary own-profile display-name save and restore only after explicit hosted-write approval; no changes to email/password/role.

Use deterministic request IDs and an encrypted, Git-ignored run manifest. Record created IDs for manual cleanup planning; never delete automatically. No new identities, role changes, performance imports, external emails, provider calls or paid services. Existing Brand Safety rules remain unchanged.

Business writes go through existing user-scoped APIs/RPCs; identity reads/permission evidence use actual user JWTs. Cleanup would target only manifest IDs and must follow FK dependencies/business safeguards; no cleanup is authorized by this task.
