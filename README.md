# SpendWise

**Track Smart. Spend Wise.**

SpendWise is a complete, offline-first personal finance management application built for multi-account tracking, integer-paise INR budgeting, account-to-account transfers, financial analytics, and multi-device cloud synchronization.

> **Note:** This repository is configured for **local development and testing only**. Do not deploy without reviewing production security and environment configuration.

---

## Key Capabilities

- **Brand & Design System**: Custom SpendWise fintech SVG visual identity, light & dark themes, responsive desktop sidebar and mobile bottom-bar navigation.
- **User Isolation & Security**: Email/password authentication with bcrypt hashing, JWT sessions, password reset, app lock, rate limiting, CORS restrictions, and strict `userId` data isolation.
- **Multi-Account Management**: Unlimited bank, cash, wallet, credit card, and separate investment accounts with real-time balances and atomic transfers.
- **Transaction Ledger**: Income, expense, and transfer tracking stored in integer paise (`1 INR = 100 paise`) so transfers never distort spending budgets or income/expense reports.
- **Categories & Monthly Budgets**: Custom categories/subcategories, customizable monthly budgets (default ₹2,000), category caps, optional rollover, and 75% / 90% / 100% alerts.
- **Analytics & Exports**: Monthly and yearly reports, Recharts visualizations, CSV / Excel / PDF exports, and JSON backup & restore.
- **Offline PWA & Cloud Sync**: Installable PWA backed by IndexedDB (Dexie.js), idempotent sync queue, conflict resolution, and MongoDB cloud recovery across devices.

---

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Recharts, Lucide React, Dexie.js, vite-plugin-pwa
- **Backend**: Node.js, Express.js, Mongoose, Zod, bcryptjs, jsonwebtoken, Helmet, express-rate-limit
- **Database**: MongoDB (Local MongoDB or MongoDB Atlas development cluster)
- **Testing**: Vitest, Supertest, React Testing Library, fake-indexeddb, mongodb-memory-server

---

## Local Setup & Running

### Prerequisites

- Node.js `>= 20`
- npm `>= 10`
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas dev URI)

### 1. Configure Environment Variables

Copy `.env.example` to `server/.env` and `client/.env` and fill in your local values:

```bash
cp .env.example server/.env
cp .env.example client/.env
```

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Run Locally

Start the backend API (`http://localhost:5000`) and frontend (`http://localhost:5173`) in two terminals:

```bash
# Terminal 1 — Backend
npm run dev:server

# Terminal 2 — Frontend
npm run dev:client
```

### 4. Run Tests

```bash
npm test
```

---

## Documentation

- [Development & Milestone Tracker](docs/DEVELOPMENT.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Offline & Cloud Sync Architecture](docs/OFFLINE_SYNC.md)
- [Testing Guide](docs/TESTING.md)
- [Changelog](CHANGELOG.md)
