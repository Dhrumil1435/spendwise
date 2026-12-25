# SpendWise Offline & Cloud Synchronization Architecture

*(To be implemented in Milestones 8 and 9.)*

## Core Design Principles

1. **Local-First IndexedDB Store (Dexie.js)**: Caches accounts, categories, budgets, transactions, and pending mutations locally.
2. **Idempotent Sync Queue**: Every offline write carries a client-generated UUID (`clientId`) and unique `idempotencyKey` to prevent duplicate server records on retries.
3. **Conflict Resolution**: Timestamp + `syncVersion` comparison ensures newer server records are not silently overwritten.
4. **Honest Browser/PWA Limitations**:
   - Browser storage (`IndexedDB`) can be cleared if the user clears site data in browser settings.
   - Background Sync API support varies across Safari/Firefox; SpendWise triggers automatic sync on `online` events, app focus, and via a manual **Sync Now** control.
