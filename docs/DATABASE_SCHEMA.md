# SpendWise Database Schema

> Monetary amounts across all collections are stored as **integer paise** (`1 INR = 100 paise`) to ensure exact arithmetic without floating-point rounding errors.

## Planned & Implemented Collections

1. **Users**: Account credentials (`passwordHash`), profile, currency preference (`INR`), theme preference, notification settings, optional app lock PIN hash, email verification & password reset tokens.
2. **Accounts**: User-owned accounts (`bank`, `cash`, `wallet`, `credit_card`, `investment`, `savings`, `other`), separate `isInvestmentAccount` flag, `openingBalancePaise`, `currentBalancePaise`, icon, color, `isArchived`.
3. **Transactions**: `income`, `expense`, and `transfer` ledger records with `amountPaise`, `accountId`, `destinationAccountId`, `categoryId`, `paymentMethod`, `date`, `clientId`, and `idempotencyKey`.
4. **Categories**: User-owned categories with custom subcategories, icon, color, default flag, and `isArchived` (preserving historical transactions).
5. **Budgets**: Monthly budgets (`month: YYYY-MM`) with `totalLimitPaise` (default `200000` = ₹2,000), optional rollover, per-category limits, and triggered alert thresholds (`75`, `90`, `100`).
6. **SyncDevices**: Registered client devices per user (`deviceId`, `lastSyncAt`, `lastPullCursor`) for multi-device recovery and conflict resolution.
7. **Notifications**: User notifications for budget thresholds, sync conflicts/status, recurring reminders, and security events.

*(Detailed field-by-field Mongoose definitions and indexes are updated as each milestone models its collections.)*
