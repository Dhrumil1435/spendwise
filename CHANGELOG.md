# Changelog

All notable milestone changes to **SpendWise** are documented here.

- Upgraded mobile app dependencies to Expo SDK 58 (`expo@58.1.5`, React Native `0.88.2`, React `19.3.0`) for compatibility with Expo Go SDK 58.

## [1.1.0] - 2026-12-25 — Native Mobile Upgrade (React Native + Expo + Shared Backend)
- Extracted shared `@spendwise/finance-core` package (`packages/finance-core/`) for integer-paise arithmetic, balance deltas, monthly/yearly reports, budget metrics, and brand design tokens shared across web and mobile.
- Extended `/api/sync/push` in `server/src/controllers/syncController.js` (non-breaking) to support offline `delete` mutations and in-batch `clientId` -> MongoDB `_id` reference resolution.
- Added native React Native + Expo SDK 52 TypeScript mobile application (`mobile/`) with Expo Router bottom tabs (`Home`, `Transactions`, `Budget`, `Analytics`, `Profile`), accounts & account history stack screens, and modal transaction form.
- Implemented mobile offline storage via `expo-sqlite` (`mobile/src/database/sqlite.ts` & `mobile/src/offline/offlineStore.ts`), secure JWT storage via `expo-secure-store`, TanStack Query state caching, and automatic NetInfo sync.
- Added mobile SQLite offline tests (`mobile/tests/mobileOffline.test.ts`), shared core tests (`packages/finance-core/tests/financeCore.test.js`), and cross-platform Web <-> Mobile E2E tests (`server/tests/crossPlatformSync.test.js`).
- Verified Android Metro + Hermes bundle export (`expo export --platform android`) cleanly.
- Added [MOBILE_DEVELOPMENT.md](docs/MOBILE_DEVELOPMENT.md) and updated README, architecture, offline sync, and testing documentation.

## [1.0.0] - 2026-12-25 — Milestone 10: Final Testing, Security & Documentation
- Added comprehensive security tests (`server/tests/security.test.js`) covering NoSQL operator sanitization, unauthenticated route protection, malformed ObjectId handling, and strict cross-user isolation.
- Added client persistence and export tests (`client/tests/exportAndPersistence.test.js`) verifying IndexedDB close/reopen durability and CSV export generation.
- Completed full project documentation (`README.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `OFFLINE_SYNC.md`, `TESTING.md`, `DEVELOPMENT.md`).

## [0.9.0] - 2026-12-25 — Milestone 9: Cloud Synchronization & Recovery
- Added `SyncDevice` Mongoose collection with `(userId, deviceId)` compound uniqueness.
- Implemented `/api/sync` (`push`, `pull`, `devices`, `backup`, `restore`) with idempotency deduplication, optimistic version conflict detection, and multi-device recovery.
- Wired `SyncProvider` to `/api/sync/pull` on login/reconnection and added conflict resolution + JSON backup/restore UI in `ProfileSettingsPage`.
- Added integration tests for offline batch sync, deduplication, stale-version conflict protection, multi-device login recovery, and backup/restore.

## [0.8.0] - 2026-12-25 — Milestone 8: Offline Functionality & PWA
- Configured installable PWA manifest and Workbox Service Worker caching via `vite-plugin-pwa`.
- Built Dexie.js IndexedDB store (`accounts`, `categories`, `transactions`, `budgets`, `syncQueue`, `syncMeta`) strictly scoped by `userId`.
- Added offline transaction creation/editing, offline category creation, optimistic cached balance updates, and offline cached dashboard calculation.
- Added `SyncProvider` and live header Sync Status pill (`Synced`, `Pending`, `Offline`, `Sync failed`) with automatic online reconnection replay and manual Sync Now trigger.
- Added unit tests using `fake-indexeddb` verifying offline queueing, balance updates, and user isolation.

## [0.7.0] - 2026-12-25 — Milestone 7: Responsive UI & Themes
- Added `ToastProvider` and accessible `ConfirmDialog` for non-blocking feedback and safe destructive confirmations.
- Enhanced `AppLayout` with a slide-over mobile navigation drawer (exposing Settings, Notifications, and Sign out on mobile), unread notification badge counter, and profile-synced theme toggle.
- Added responsive mobile touch-friendly transaction cards alongside the desktop ledger table.
- Added React Testing Library tests for dark/light theme persistence and desktop/mobile navigation rendering.

## [0.6.0] - 2026-12-25 — Milestone 6: Dashboard & Financial Analytics
- Implemented `/api/analytics` (`dashboard`, `monthly`, `yearly`) aggregating actual database records while excluding transfers from income and expense metrics.
- Built `DashboardPage` with live summary cards, quick actions, account overview, Recharts charts (6-month Income vs Expenses, Category Donut, Daily Spending Area), spending insights, and recent transactions.
- Built `AnalyticsPage` with historical month/year selectors, payment method & account breakdowns, highest/lowest spending months, and CSV, Excel (`.xlsx`), and PDF exports.
- Added integration tests for dashboard, monthly, and yearly analytics calculations.

## [0.5.0] - 2026-12-25 — Milestone 5: Categories & Monthly Budgets
- Added `Category`, `Budget`, and `Notification` Mongoose models with strict `userId` isolation.
- Auto-seeded default categories (`Food`, `Travel`, `Shopping`, `Education`, `Entertainment`, `Healthcare`, `Recharge`, `Bills`, `Personal`, `Investment`, `Other`) on user registration.
- Implemented `/api/categories` (custom subcategories, archive/preserve history), `/api/budgets` (₹2,000 initial default, category caps, unused-budget rollover, transfer exclusion), and `/api/notifications` (automated 75%, 90%, 100% threshold alerts).
- Built `BudgetsCategoriesPage` and `NotificationsPage`, plus integration tests verifying ₹2,000/₹1,250 = 62.5% math and alerts.

## [0.4.0] - 2026-12-25 — Milestone 4: Transaction Management
- Implemented `/api/transactions` CRUD, search, date/category/account/paymentMethod filtering, amount/date sorting, pagination, and recurring transaction execution.
- Enforced transfer exclusion from income/expense summaries and idempotency-key deduplication.
- Built `TransactionsPage` and `TransactionModal` with CSV export, recurring scheduling, and live balance updates.
- Added integration tests verifying income/expense/transfer math, edit/delete balance rollbacks, search, filters, and user isolation.

## [0.3.0] - 2026-12-25 — Milestone 3: Multi-Account Management
- Added `Account` and `Transaction` Mongoose schemas using integer paise (`1 INR = 100 paise`) and strict `userId` isolation.
- Implemented atomic `ledgerService` balance updates with optional MongoDB transactions and standalone rollback compensation.
- Built `/api/accounts` CRUD, archive/restore, balance history timeline, and atomic account-to-account transfer endpoints.
- Built `AccountsPage`, `AccountModal`, `TransferModal`, and `AccountHistoryDrawer` separating investment accounts from spending accounts.
- Added integration tests for BOB -> Bandhan transfer math, investment account separation, and cross-user isolation.

## [0.2.0] - 2026-12-25 — Milestone 2: Authentication & User Management
- Added `User` Mongoose schema with bcrypt password hashing, email verification tokens, password reset tokens, theme/currency/budget preferences, and optional PIN app lock.
- Implemented `/api/auth` endpoints (`register`, `login`, `logout`, `me`, `profile`, `change-password`, `forgot-password`, `reset-password`, `verify-email`, `resend-verification`, `verify-pin`, `account` cascade deletion).
- Built React `AuthContext`, `ThemeContext`, `ProtectedRoute`, `AppLockOverlay`, `AppLayout`, and Auth/Profile pages.
- Added Supertest + Vitest authentication & user isolation tests.

## [0.1.0] - 2026-12-25 — Milestone 1: Project Foundation
- Designed original SpendWise fintech SVG branding (`spendwise-logo.svg`, `spendwise-logo-dark.svg`, `spendwise-icon.svg`, `favicon.svg`).
- Established design system tokens (`design-tokens.css` & Tailwind configuration) for light and dark themes.
- Initialized Express + Mongoose backend with security middleware (Helmet, CORS, rate limiting, request sanitizer, centralized error handling) and `/api/health`.
- Initialized React + Vite + Tailwind frontend with integer-paise currency utilities and `BrandLogo`.
- Added initial project documentation and automated foundation tests.
