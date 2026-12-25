# SpendWise Testing Guide

## Test Commands

```bash
# Run all server and client tests
npm test

# Server unit & integration tests (Vitest + Supertest + mongodb-memory-server)
npm run test:server

# Client component & offline tests (Vitest + React Testing Library + fake-indexeddb)
npm run test:client
```

## Milestone 1 Verification
- `server/tests/health.test.js`: Verifies `/api/health` and 404 JSON error formatting.
- `client/tests/brand.test.jsx`: Verifies `BrandLogo` SVG rendering and integer-paise currency conversions.
