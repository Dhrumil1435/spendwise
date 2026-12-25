# SpendWise Database Schema

> **Precision Rule**: All monetary amounts (`openingBalancePaise`, `currentBalancePaise`, `amountPaise`, `totalLimitPaise`, `rolloverAmountPaise`, `limitPaise`, `defaultMonthlyBudgetPaise`) are stored as **64-bit integer paise** (`1 INR = 100 paise`).
>
> **Isolation Rule**: Every user-owned collection includes an indexed `userId` (`ObjectId` referencing `Users`) enforced on every query and mutation.

---

## 1. `Users` (`server/src/models/User.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `name` | String | Required, 2–80 chars |
| `email` | String | Required, unique, lowercase, indexed |
| `passwordHash` | String | Required, bcrypt hash (`select: false`) |
| `currency` | String | Enum `['INR','USD','EUR','GBP']`, default `'INR'` |
| `themePreference` | String | Enum `['light','dark','system']`, default `'system'` |
| `defaultMonthlyBudgetPaise` | Integer | Default `200000` (₹2,000) |
| `emailVerified` | Boolean | Default `false` |
| `emailVerificationTokenHash` | String | SHA-256 hash (`select: false`) |
| `emailVerificationExpires` | Date | Expiry timestamp (`select: false`) |
| `resetPasswordTokenHash` | String | SHA-256 hash (`select: false`) |
| `resetPasswordExpires` | Date | Expiry timestamp (`select: false`) |
| `appLockEnabled` | Boolean | Default `false` |
| `appLockPinHash` | String | bcrypt PIN hash (`select: false`) |
| `notificationPreferences` | Object | `{ budgetAlerts, syncStatusAlerts, recurringReminders }` |
| `lastLoginAt` | Date | Updated on login |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps |

---

## 2. `Accounts` (`server/src/models/Account.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `userId` | ObjectId | Required, indexed |
| `name` | String | Required, 1–80 chars |
| `type` | String | Enum `['bank','cash','wallet','credit_card','investment','savings','other']` |
| `isInvestmentAccount` | Boolean | Forced `true` when `type === 'investment'`; separated from spending balance |
| `openingBalancePaise` | Integer | Required, default `0` |
| `currentBalancePaise` | Integer | Required, default `0`, updated atomically |
| `currency` | String | Default `'INR'` |
| `description` | String | Max 250 chars |
| `icon` | String | Icon key |
| `color` | String | Hex color |
| `isArchived` | Boolean | Default `false`, indexed |
| `clientId` | String | Optional client UUID |
| `syncVersion` | Integer | Optimistic concurrency version |

**Indexes**: `{ userId: 1, isArchived: 1, name: 1 }`, unique partial `{ userId: 1, clientId: 1 }`.

---

## 3. `Transactions` (`server/src/models/Transaction.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `userId` | ObjectId | Required, indexed |
| `type` | String | Enum `['income','expense','transfer']` |
| `amountPaise` | Integer | Required, `>= 1` |
| `accountId` | ObjectId | Required, ref `Account` |
| `destinationAccountId` | ObjectId | Required when `type === 'transfer'`, ref `Account` |
| `categoryId` | ObjectId | Nullable, ref `Category` |
| `categoryName` | String | Denormalized name (`'Transfer'` for transfers) |
| `subcategory` | String | Optional subcategory |
| `paymentMethod` | String | Enum `['cash','upi','debit_card','credit_card','net_banking','bank_transfer','other']` |
| `date` | Date | Required, indexed |
| `description` | String | Max 200 chars |
| `merchant` | String | Max 100 chars |
| `notes` | String | Max 500 chars |
| `isRecurring` | Boolean | Default `false` |
| `recurringRule` | Object | `{ frequency: 'daily'|'weekly'|'monthly'|'yearly', nextRunDate }` |
| `clientId` | String | Client UUID |
| `idempotencyKey` | String | Prevents duplicate creation on retries |
| `syncVersion` | Integer | Increments on updates |
| `isDeleted` | Boolean | Soft delete tombstone for multi-device sync |

**Indexes**: `{ userId: 1, isDeleted: 1, date: -1 }`, `{ userId: 1, accountId: 1, date: -1 }`, `{ userId: 1, categoryId: 1, date: -1 }`, unique partial `{ userId: 1, idempotencyKey: 1 }`, unique partial `{ userId: 1, clientId: 1 }`.

---

## 4. `Categories` (`server/src/models/Category.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `userId` | ObjectId | Required, indexed |
| `name` | String | Required, 1–60 chars |
| `type` | String | Enum `['expense','income','both']` |
| `icon`, `color` | String | Visual styling |
| `subcategories` | [String] | Custom user subcategories |
| `isDefault` | Boolean | True for seeded defaults |
| `isArchived` | Boolean | Preserves historical transactions |
| `clientId`, `syncVersion` | String / Int | Sync metadata |

**Indexes**: unique `{ userId: 1, name: 1 }`, unique partial `{ userId: 1, clientId: 1 }`.

---

## 5. `Budgets` (`server/src/models/Budget.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `userId` | ObjectId | Required, indexed |
| `month` | String | Format `YYYY-MM` |
| `totalLimitPaise` | Integer | Default `200000` (₹2,000) |
| `rolloverEnabled` | Boolean | Default `false` |
| `rolloverAmountPaise` | Integer | Unused remainder carried from prior month |
| `categoryLimits` | Array | `[{ categoryId, categoryName, limitPaise }]` |
| `alertsSent` | [Number] | Triggered thresholds (`75`, `90`, `100`) |
| `syncVersion` | Integer | Sync version |

**Indexes**: unique `{ userId: 1, month: 1 }`.

---

## 6. `SyncDevices` (`server/src/models/SyncDevice.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `userId` | ObjectId | Required, indexed |
| `deviceId` | String | Required client device UUID |
| `deviceName` | String | Browser / OS label |
| `platform` | String | Platform tag |
| `lastSyncAt` | Date | Last push/pull timestamp |
| `lastPullCursor` | Date | Last delta pull cursor |

**Indexes**: unique `{ userId: 1, deviceId: 1 }`.

---

## 7. `Notifications` (`server/src/models/Notification.js`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `userId` | ObjectId | Required, indexed |
| `type` | String | `'budget_alert' \| 'sync' \| 'recurring' \| 'security' \| 'system'` |
| `title`, `message` | String | Alert text |
| `severity` | String | `'info' \| 'warning' \| 'critical' \| 'success'` |
| `isRead` | Boolean | Default `false` |
| `dedupeKey` | String | Prevents duplicate alerts per threshold/month |
| `metadata` | Mixed | Structured details (`month`, `threshold`, `utilizationPercent`) |

**Indexes**: `{ userId: 1, createdAt: -1 }`, unique partial `{ userId: 1, dedupeKey: 1 }`.
