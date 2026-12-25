# SpendWise Testing Verification Report

## Automated Test Commands

```bash
# Run all tests (finance-core + server + client + mobile)
npm test

# Shared financial core tests
npm run test:core

# Backend integration, security & cross-platform sync tests (Vitest + Supertest + Local MongoDB)
npm run test:server

# Frontend component, theme, export & offline IndexedDB tests (Vitest + RTL + fake-indexeddb)
npm run test:client

# Mobile SQLite offline & logic tests (Vitest)
npm run test:mobile

# Mobile TypeScript check
npm --prefix mobile run typecheck
```

> **Note**: Server integration tests connect to isolated per-process test databases on local MongoDB (`mongodb://127.0.0.1:27017/spendwise_test_<suite>_<pid>`) and drop them in `afterAll`.

---

## Requirements Verification Matrix (Section 21)

| # | Requirement | Verified By |
| --- | --- | --- |
| 1 | Multiple users can register | `server/tests/auth.test.js` |
| 2 | Users cannot access each other's records | `server/tests/security.test.js`, `accounts.test.js`, `transactions.test.js` |
| 3 | Multiple accounts can be created (incl. investment separation) | `server/tests/accounts.test.js` |
| 4 | Income and expenses update balances correctly (integer paise) | `server/tests/transactions.test.js` |
| 5 | Transfers do not count as expenses or income | `server/tests/accounts.test.js`, `transactions.test.js`, `budgetsCategories.test.js`, `analytics.test.js` |
| 6 | Budget calculations are correct (₹2,000 / ₹1,250 = ₹750 / 62.5%, 75/90/100% alerts) | `server/tests/budgetsCategories.test.js` |
| 7 | Category calculations & historical preservation are correct | `server/tests/budgetsCategories.test.js`, `analytics.test.js` |
| 8 | Monthly reports are correct | `server/tests/analytics.test.js` |
| 9 | Yearly reports are correct (annual totals, highest/lowest months) | `server/tests/analytics.test.js` |
| 10 | Offline transactions are saved to IndexedDB & sync queue | `client/tests/offlineQueue.test.js` |
| 11 | Closing and reopening offline does not lose pending records | `client/tests/exportAndPersistence.test.js` |
| 12 | Reconnection synchronizes queued records | `server/tests/sync.test.js` |
| 13 | No duplicate transactions occur (idempotency keys & clientIds) | `server/tests/transactions.test.js`, `sync.test.js` |
| 14 | Logging in from another device restores cloud records | `server/tests/sync.test.js` (`/api/sync/pull`) |
| 15 | Dark and light themes work and persist | `client/tests/themeAndResponsive.test.jsx` |
| 16 | Mobile and desktop interfaces render properly | `client/tests/themeAndResponsive.test.jsx` |
| 17 | Exported reports contain accurate values | `client/tests/exportAndPersistence.test.js` & `client/src/utils/exportReports.js` |
