# SpendWise Development Guide & Milestone Checklist

## Project Structure

```text
spendwise/
├── client/
│   ├── public/          # Favicon, SVG logos, PWA icons
│   ├── src/
│   │   ├── assets/      # Brand SVG assets
│   │   ├── components/  # Reusable UI components
│   │   ├── context/     # Auth, Theme, Sync contexts
│   │   ├── hooks/       # Custom React hooks
│   │   ├── offline/     # Dexie IndexedDB & sync queue
│   │   ├── pages/       # Route pages
│   │   ├── services/    # API client services
│   │   ├── styles/      # Design system tokens
│   │   └── utils/       # Integer currency & formatting helpers
│   └── tests/           # Vitest + RTL tests
├── server/
│   ├── src/
│   │   ├── config/      # Env & MongoDB connection
│   │   ├── controllers/ # Route handlers
│   │   ├── middleware/  # Auth, validation, security, errors
│   │   ├── models/      # Mongoose schemas
│   │   ├── routes/      # Express routers
│   │   ├── services/    # Domain & atomic financial services
│   │   └── utils/       # Helpers & transaction wrapper
│   └── tests/           # Vitest + Supertest integration tests
└── docs/                # Architecture, schema, API, sync & testing docs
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
