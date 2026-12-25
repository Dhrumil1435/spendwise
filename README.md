# SpendWise

**Track Smart. Spend Wise.**

SpendWise is a complete, offline-first personal finance management system with a **React PWA website** (`client/`), a **React Native + Expo mobile app** for Android & iOS (`mobile/`), a **shared financial core** (`packages/finance-core/`), and a **single Node.js + MongoDB backend** (`server/`).

> **Note:** This repository is configured for **local development and testing only**. Do not deploy or publish to app stores without reviewing production configuration.

---

## Key Capabilities

- **Multi-Platform Shared Ledger**: Website (`client/`) and native Android/iOS mobile app (`mobile/`) connect to the same backend API and MongoDB database with private per-user data isolation.
- **Shared Accounting Core (`@spendwise/finance-core`)**: Integer-paise (`1 INR = 100 paise`) arithmetic, account balance deltas, investment separation, budget utilization, and transfer-excluding monthly/yearly reports shared across web and mobile.
- **User Isolation & Security**: Email/password authentication with bcrypt hashing, JWT sessions (`Expo SecureStore` on mobile, HTTP-only cookie/storage on web), password reset, app lock, rate limiting, CORS restrictions, and strict `userId` isolation.
- **Multi-Account Management**: Unlimited bank, cash, wallet, credit card, and separate investment accounts with real-time balances and atomic transfers.
- **Transaction Ledger**: Income, expense, and transfer tracking where transfers never distort spending budgets or income/expense reports.
- **Categories & Monthly Budgets**: Custom categories/subcategories, customizable monthly budgets (default ₹2,000), category caps, optional rollover, and 75% / 90% / 100% alerts.
- **Analytics & Exports**: Monthly and yearly reports, interactive Recharts (web) and native SVG charts (mobile), CSV / Excel / PDF exports, and JSON backup & restore.
- **Offline-First & Cloud Sync**: Web PWA (`Dexie.js` IndexedDB) and Mobile (`expo-sqlite`) with idempotent sync queues, version-based conflict detection, and multi-device recovery.

---

## Tech Stack

- **Website (`client/`)**: React 18, Vite, Tailwind CSS, React Router, Recharts, Lucide React, Dexie.js, `vite-plugin-pwa`
- **Mobile (`mobile/`)**: React Native, Expo SDK 58, TypeScript, Expo Router, `expo-sqlite`, `expo-secure-store`, TanStack Query, NetInfo, `react-native-svg`
- **Shared Package (`packages/finance-core/`)**: Pure JS + TypeScript definitions for paise math, reports, and brand tokens
- **Backend (`server/`)**: Node.js, Express.js, Mongoose, Zod, bcryptjs, jsonwebtoken, Helmet, express-rate-limit
- **Database**: MongoDB (Local MongoDB or MongoDB Atlas development cluster)
- **Testing**: Vitest, Supertest, React Testing Library, `fake-indexeddb`, SQLite adapter tests

---

## Local Setup & Running

### Prerequisites

- Node.js `>= 20`
- npm `>= 10`
- MongoDB running locally on `mongodb://127.0.0.1:27017`
- Expo Go app (for physical Android/iOS testing) or Android Studio Emulator / macOS Xcode Simulator

### 1. Configure Environment Variables

Copy `.env.example` to `server/.env` and `client/.env`, and `mobile/.env.example` to `mobile/.env`:

```bash
cp .env.example server/.env
cp .env.example client/.env
cp mobile/.env.example mobile/.env
```

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Run Locally

Start the backend API (`http://localhost:5000`), website (`http://localhost:5173`), and Expo mobile app in separate terminals:

```bash
# Terminal 1 — Shared Backend
npm run dev:server

# Terminal 2 — Website (React + Vite)
npm run dev:client

# Terminal 3 — Mobile (Expo)
npm run dev:mobile
```

- **Android Emulator**: `npm --prefix mobile run android` (uses `http://10.0.2.2:5000/api`)
- **Physical Android / iOS Device**: Scan the Expo QR code on the same Wi-Fi LAN (auto-detects your PC LAN IP via Metro `hostUri`, or set `EXPO_PUBLIC_API_URL` in `mobile/.env`)
- **iOS Simulator**: Requires macOS with Xcode — run `npm --prefix mobile run ios` (uses `http://localhost:5000/api`)

### 4. Run All Automated Tests

```bash
npm test
```

---

## Documentation

- [Mobile Development & Setup Guide](docs/MOBILE_DEVELOPMENT.md)
- [Development & Milestone Tracker](docs/DEVELOPMENT.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Offline & Cloud Sync Architecture](docs/OFFLINE_SYNC.md)
- [Testing Guide](docs/TESTING.md)
- [Changelog](CHANGELOG.md)
