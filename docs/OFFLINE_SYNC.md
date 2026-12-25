# SpendWise Offline & Cloud Synchronization Architecture

## Overview

SpendWise uses an **offline-first architecture** combining:
1. **Web PWA (`client/`)**: Uses `vite-plugin-pwa` + Workbox (`dist/sw.js`) and **IndexedDB (`Dexie.js`)**.
2. **Native Mobile (`mobile/`)**: Uses **SQLite (`expo-sqlite`)** (`accounts`, `categories`, `transactions`, `budgets`, `notifications`, `sync_queue`, `sync_meta`), **Expo SecureStore** for JWT credentials, and **NetInfo** for connection monitoring.
3. **MongoDB Cloud Sync (`/api/sync/push`, `/api/sync/pull`)**: Replays queued mutations (including `create`, `update`, `delete`, and in-batch `clientId` resolution) and restores user state across web and mobile devices.

---

## Sync Queue Lifecycle

1. **Offline Mutation**:
   - When `navigator.onLine === false`, creating or editing a transaction or creating a category writes immediately to IndexedDB, updates cached local account balances optimistically, and inserts an entry into `syncQueue` with a client-generated `clientId` and `idempotencyKey`.
2. **Persistence Across Reload/Close**:
   - Because `syncQueue` and cached collections live in IndexedDB (not `sessionStorage` or memory), closing and reopening the browser offline preserves all pending records.
3. **Reconnection & Replay**:
   - `SyncProvider` listens for the browser `online` event (and offers a manual **Sync Now** button in the header and Settings).
   - Pending items are batched to `POST /api/sync/push`.
   - The server checks `idempotencyKey` and `clientId` to ensure retries never create duplicate transactions.
4. **Conflict Detection**:
   - Updates include `baseVersion` (`syncVersion` at the time the client cached the record).
   - If the cloud record's `syncVersion` is newer (`existing.syncVersion > baseVersion`), the server returns `status: 'conflict'` along with `serverRecord` and `clientRecord` without overwriting the cloud record.
   - The user can resolve conflicts in **Settings → Cloud Sync & Backup** by choosing **Keep Cloud Version** or **Overwrite with My Edit**.
5. **Multi-Device Recovery**:
   - Logging in on a second device triggers `GET /api/sync/pull`, downloading all accounts, categories, transactions, and budgets from MongoDB into the new device's IndexedDB.

---

## Honest Browser & PWA Limitations

- **Clearing Site Data**: If a user clears browser site data/IndexedDB before syncing pending offline mutations, un-synced local queue items are lost.
- **Background Sync API Variance**: Silent background sync while the tab is completely closed is only supported in Chromium-based browsers under specific OS conditions; Safari and Firefox sync when the app is opened or focused while online.
- **Offline Account Creation / Transfers**: Currently optimized for offline transaction creation/editing and category creation; full account creation and multi-account backup/restore require connectivity or JSON backup import.
- **JWT Session Expiry Offline**: If the user logs out or their JWT expires while offline, cached data remains in IndexedDB until re-authentication, but cloud sync requires signing back in.
