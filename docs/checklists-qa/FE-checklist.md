# Frontend Testing Checklist (CastraVision)

## 1. Functional Testing
- [ ] **Core Features**: Verify all user flows (Login, Dashboard, Camera Management, Alerts, Settings) work per requirements.
- [ ] **Form Validation**: Check required fields, format validation (email, IP, RTSP URL), max lengths, and error messages.
- [ ] **CRUD Operations**: Create, Read, Update, Delete for Cameras, Users, Zones, Alert Rules.
- [ ] **Real-time Updates**: Verify WebSocket/SSE updates for camera status, alert notifications, PTZ control feedback.
- [ ] **Permissions/RBAC**: Test Admin vs. Operator vs. Viewer access control on UI elements and API calls.

## 2. UI/UX & Visual Regression
- [ ] **Design System**: Colors, typography, spacing, icons match Figma/Zeplin specs.
- [ ] **Responsive Layout**: Test breakpoints: Mobile (<768px), Tablet (768-1024px), Desktop (>1024px), Ultra-wide (>1920px).
- [ ] **State Handling**: Loading skeletons, Empty states, Error boundaries, Success toasts.
- [ ] **Dark/Light Mode**: Toggle persistence (localStorage), no flash on refresh, correct variable mapping.
- [ ] **Accessibility (a11y)**: Semantic HTML, ARIA labels, Focus traps (modals), Color contrast (WCAG AA), Keyboard navigation.

## 3. Cross-Browser & Device
- [ ] **Chrome** (Latest Stable)
- [ ] **Firefox** (Latest Stable)
- [ ] **Edge** (Latest Stable)
- [ ] **Safari** (Latest / macOS & iOS) - *Critical for video playback*
- [ ] **Mobile Safari / Chrome Android**: Touch gestures (pinch zoom on stream, swipe), viewport handling.

## 4. Video Streaming & Media (Critical for CastraVision)
- [ ] **Stream Formats**: H.264/H.265 via MSE (Media Source Extensions), WebRTC, HLS (fallback).
- [ ] **Latency**: Measure glass-to-glass latency (Target: < 2s WebRTC, < 5s MSE/HLS).
- [ ] **Multi-stream**: Grid view performance (4x4, 8x8) - CPU/GPU/Memory profiling.
- [ ] **PTZ Control**: Preset accuracy, continuous move speed, focus/iris control, latency feedback.
- [ ] **Playback/Export**: Timeline scrubbing, date/time search, clip export (MP4), watermarking.
- [ ] **Error Handling**: Stream disconnect -> Auto-reconnect logic, "No Signal" overlay, codec not supported fallback.

## 5. Performance (Core Web Vitals)
- [ ] **LCP** < 2.5s (Initial Dashboard/Stream load).
- [ ] **INP** < 200ms (Interactions: PTZ, Filtering, Modal opens).
- [ ] **CLS** < 0.1 (No layout shift on stream load/sidebar toggle).
- [ ] **Bundle Size**: Check `gzip`/`brotli` size (Target JS < 200KB initial).
- [ ] **Memory Leaks**: Long-running session (1hr+) on Grid View -> Check Chrome DevTools Memory tab.

## 6. Security
- [ ] **XSS**: Sanitize all user inputs (Camera names, Alert messages) - DOMPurify usage.
- [ ] **CSP**: Strict Content Security Policy headers verified (nonces/hashes for inline scripts).
- [ ] **Auth**: JWT storage (HttpOnly Cookie vs Memory), Refresh token rotation, Logout revocation.
- [ ] **Sensitive Data**: No tokens/PII in LocalStorage, Console logs, or Network payloads.

## 7. API Integration & Contract
- [ ] **OpenAPI/Swagger**: FE types generated from BE schema (`openapi-typescript-codegen` or similar).
- [ ] **Error Handling**: Unified error interceptor (401->refresh, 403->forbidden UI, 5xx->toast + retry).
- [ ] **Request Deduplication**: Prevent duplicate GETs for same resource (React Query / SWR / TanStack Query).
- [ ] **Offline/Resilience**: Service Worker caching for static assets, optimistic updates for mutations.

## 8. Developer Experience & CI/CD
- [ ] **Lint/Format**: ESLint + Prettier + Stylelint pass in CI.
- [ ] **Type Safety**: `tsc --noEmit` passes (strict mode).
- [ ] **Unit Tests**: Coverage > 80% for utils, hooks, stores (Vitest/Jest).
- [ ] **Component Tests**: Storybook + Chromatic / Playwright Component Tests for critical UI.
- [ ] **E2E Tests**: Critical paths (Login -> Stream -> PTZ -> Alert) in Playwright/Cypress.
- [ ] **Visual Regression**: Percy/Chromatic snapshots for key pages.

---
*Generated for CastraVision Frontend - Update per sprint definition of done.*