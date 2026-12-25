# SpendWise REST API Documentation

**Local Base URL**: `http://localhost:5000/api`

All endpoints return JSON envelopes:
```json
{ "success": true, "data": { ... } }
```
or on error:
```json
{ "success": false, "error": { "code": "ERROR_CODE", "message": "..." } }
```

Protected routes accept either `Authorization: Bearer <jwt>` or the HTTP-only `spendwise_token` cookie.

---

## Health
- `GET /api/health` — Returns API status and timestamp.

## Authentication (`/api/auth`)
- `POST /api/auth/register` — `{ name, email, password }`: Registers user, hashes password, seeds default categories, returns user + JWT.
- `POST /api/auth/login` — `{ email, password }`: Verifies credentials, sets cookie, returns user + JWT.
- `POST /api/auth/logout` — Clears auth cookie.
- `POST /api/auth/forgot-password` — `{ email }`: Issues password reset token.
- `POST /api/auth/reset-password` — `{ token, password }`: Resets password.
- `POST /api/auth/verify-email` — `{ token }`: Marks email verified.
- `GET /api/auth/me` *(Protected)* — Returns authenticated user profile.
- `PUT /api/auth/profile` *(Protected)* — Updates `name`, `currency`, `themePreference`, `defaultMonthlyBudgetPaise`, `notificationPreferences`, `appLockEnabled`, `appLockPin`.
- `PUT /api/auth/change-password` *(Protected)* — `{ currentPassword, newPassword }`.
- `POST /api/auth/resend-verification` *(Protected)* — Re-issues verification token.
- `POST /api/auth/verify-pin` *(Protected)* — `{ pin }`: Verifies app lock PIN.
- `DELETE /api/auth/account` *(Protected)* — `{ password }`: Permanently deletes user and all user-owned collections.

## Accounts (`/api/accounts`) *(Protected)*
- `GET /api/accounts?includeArchived=false` — Lists accounts plus `spendingBalancePaise`, `investmentBalancePaise`, `totalNetWorthPaise`.
- `POST /api/accounts` — Creates account with integer `openingBalancePaise`.
- `GET /api/accounts/:id` — Gets single user-owned account.
- `PUT /api/accounts/:id` — Updates account metadata and adjusts balance if `openingBalancePaise` changes.
- `PATCH /api/accounts/:id/archive` — Archives or restores an account.
- `GET /api/accounts/:id/history` — Returns account transactions and chronological `balanceTimeline`.
- `POST /api/accounts/transfer` — Atomically transfers `amountPaise` from `sourceAccountId` to `destinationAccountId` without affecting income or expense totals.

## Transactions (`/api/transactions`) *(Protected)*
- `GET /api/transactions` — Supports query params `type`, `accountId`, `categoryId`, `categoryName`, `paymentMethod`, `startDate`, `endDate`, `search`, `sortBy` (`date`|`amount`), `sortOrder` (`asc`|`desc`), `page`, `limit`.
- `POST /api/transactions` — Creates `income`, `expense`, or `transfer` transaction atomically (supports `idempotencyKey` and `clientId`), and triggers budget threshold checks for expenses.
- `GET /api/transactions/:id` — Fetches single transaction.
- `PUT /api/transactions/:id` — Updates transaction and applies net balance delta atomically.
- `DELETE /api/transactions/:id` — Soft-deletes transaction and reverses balance impact atomically.
- `POST /api/transactions/process-recurring` — Materializes due recurring transactions idempotently.

## Categories (`/api/categories`) *(Protected)*
- `GET /api/categories?includeArchived=false` — Lists user categories (auto-seeds defaults if empty).
- `POST /api/categories` — Creates custom category with `subcategories`, `icon`, `color`.
- `PUT /api/categories/:id` — Updates category & cascades category name changes to transactions.
- `PATCH /api/categories/:id/archive` — Archives or restores category.
- `DELETE /api/categories/:id` — Deletes unused category, or archives automatically if historical transactions reference it.

## Budgets (`/api/budgets`) *(Protected)*
- `GET /api/budgets/:month` — Computes spent (excluding transfers), remaining, utilization %, category breakdown, and rollover for `YYYY-MM`.
- `PUT /api/budgets/:month` — Creates/updates `totalLimitPaise`, `rolloverEnabled`, and `categoryLimits`.
- `GET /api/budgets/history` — Lists monthly budget history.

## Analytics (`/api/analytics`) *(Protected)*
- `GET /api/analytics/dashboard?month=YYYY-MM` — Returns summary cards, account overview, 6-month Income vs Expense chart, category expenses, daily trend, insights, and recent transactions.
- `GET /api/analytics/monthly?month=YYYY-MM` — Detailed monthly report (transfers excluded).
- `GET /api/analytics/yearly?year=YYYY` — Annual report with 12-month comparison, highest/lowest spending months, and annual category breakdown (transfers excluded).

## Notifications (`/api/notifications`) *(Protected)*
- `GET /api/notifications` — Lists user alerts (`75%`, `90%`, `100%` budget alerts, etc.) and `unreadCount`.
- `PATCH /api/notifications/:id/read` — Marks single notification read.
- `PATCH /api/notifications/read-all` — Marks all read.

## Cloud Sync & Backup (`/api/sync`) *(Protected)*
- `POST /api/sync/push` — Batch-applies offline mutations with `idempotencyKey` deduplication and optimistic `baseVersion` conflict detection.
- `GET /api/sync/pull?since=ISO&deviceId=...` — Registers device and returns full or delta user state for multi-device recovery.
- `GET /api/sync/devices` — Lists connected sync devices.
- `GET /api/sync/backup` — Exports user financial data as JSON.
- `POST /api/sync/restore` — Idempotently restores JSON backup for authenticated user.
