# SpendWise Development Guide & Milestone Checklist

## Project Structure

```text
spendwise/
├── client/                 # Existing React + Vite PWA website
├── mobile/                 # Native React Native (Expo + TypeScript + Expo Router) app
│   ├── app/                # Expo Router routes ((auth), (tabs), accounts, modals)
│   ├── src/                # Components, config, context, SQLite database, hooks, offline, services, theme
│   └── tests/              # Mobile offline SQLite & logic tests
├── packages/
│   └── finance-core/       # Shared integer-paise, accounting, report & brand tokens
├── server/                 # Shared Express + Mongoose REST API backend
└── docs/                   # Architecture, schema, API, mobile, sync & testing docs
```

## Persistent Milestone Checklist

- [x] **Milestone 1**: Project foundation, branding, SVG logos, design tokens, Express/React setup, GitHub repo
- [x] **Milestone 2**: Authentication & user management (registration, login, logout, reset, profile, isolation)
- [x] **Milestone 3**: Multi-account management & atomic transfers
- [x] **Milestone 4**: Transaction management (income, expense, transfer, search/filter/sort)
- [x] **Milestone 5**: Categories & monthly budgets (custom categories, rollover, 75/90/100% alerts)
- [x] **Milestone 6**: Dashboard & financial analytics (monthly/yearly reports, charts, exports)
- [x] **Milestone 7**: Responsive desktop/mobile UI & dark/light themes
- [x] **Milestone 8**: Offline PWA, IndexedDB (Dexie.js), sync queue & idempotency
- [x] **Milestone 9**: Cloud synchronization, conflict resolution & multi-device recovery
- [x] **Milestone 10**: Full testing suite, security audit & final documentation
- [x] **Mobile Upgrade 1**: Shared `@spendwise/finance-core` + non-breaking sync delete/`clientId` resolution
- [x] **Mobile Upgrade 2**: Expo React Native TypeScript mobile app (`mobile/`) with SecureStore auth & Expo Router tabs
- [x] **Mobile Upgrade 3**: Mobile dashboard, accounts, transactions, budgets, categories & SVG analytics
- [x] **Mobile Upgrade 4**: SQLite offline storage, sync queue, NetInfo auto-sync, cross-platform tests & docs
