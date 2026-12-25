# SpendWise REST API Documentation

Base URL (local development): `http://localhost:5000/api`

All protected endpoints require `Authorization: Bearer <token>` (or secure HTTP-only cookie). Every user-owned resource is strictly scoped by `req.user.id`.

## Foundation Endpoints

### `GET /api/health`
Returns API status and server timestamp.

**Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "app": "SpendWise API",
    "status": "ok",
    "environment": "development",
    "timestamp": "2026-12-25T16:35:00.000Z"
  }
}
```

*(Authentication, Accounts, Transactions, Categories, Budgets, Analytics, Sync, and Notification endpoints are documented here as Milestones 2–9 are implemented.)*
