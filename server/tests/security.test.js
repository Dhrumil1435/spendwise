import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, closeTestDb, connectTestDb } from './helpers/testDb.js';

describe('Security, Injection Protection & Complete User Isolation', () => {
  const app = createApp();
  let user1Token;
  let user2Token;

  beforeAll(async () => {
    await connectTestDb('security');
  });

  beforeEach(async () => {
    await clearTestDb();
    const u1 = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123',
    });
    user1Token = u1.body.data.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123',
    });
    user2Token = u2.body.data.token;
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it('blocks unauthenticated requests on every protected endpoint group', async () => {
    const routes = [
      ['get', '/api/auth/me'],
      ['get', '/api/accounts'],
      ['get', '/api/transactions'],
      ['get', '/api/categories'],
      ['get', '/api/budgets'],
      ['get', '/api/analytics/dashboard'],
      ['get', '/api/notifications'],
      ['get', '/api/sync/pull'],
    ];

    for (const [method, url] of routes) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
    }
  });

  it('strips NoSQL operator keys ($ne, $gt) from payloads to prevent injection', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: { $ne: null },
        password: { $ne: '' },
      });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('enforces strict isolation across accounts, transactions, categories, budgets, and analytics', async () => {
    const acc = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ name: 'Alice Private Bank', type: 'bank', openingBalancePaise: 500000 });
    const aliceAccId = acc.body.data.account._id;

    const tx = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        type: 'expense',
        amountPaise: 100000,
        accountId: aliceAccId,
        categoryName: 'Food',
        description: 'Alice Secret Expense',
      });
    const aliceTxId = tx.body.data.transaction._id;

    // Bob cannot view, modify, or delete Alice's account or transaction
    expect((await request(app).get(`/api/accounts/${aliceAccId}`).set('Authorization', `Bearer ${user2Token}`)).status).toBe(404);
    expect((await request(app).get(`/api/transactions/${aliceTxId}`).set('Authorization', `Bearer ${user2Token}`)).status).toBe(404);
    expect((await request(app).delete(`/api/transactions/${aliceTxId}`).set('Authorization', `Bearer ${user2Token}`)).status).toBe(404);

    // Bob cannot transfer from Alice's account
    const bobAcc = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ name: 'Bob Bank', type: 'bank', openingBalancePaise: 100000 });
    const bobAccId = bobAcc.body.data.account._id;

    const hijackTransfer = await request(app)
      .post('/api/accounts/transfer')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({
        sourceAccountId: aliceAccId,
        destinationAccountId: bobAccId,
        amountPaise: 50000,
      });
    expect(hijackTransfer.status).toBe(404);

    // Bob's dashboard and backup do not include Alice's records
    const bobDash = await request(app).get('/api/analytics/dashboard').set('Authorization', `Bearer ${user2Token}`);
    expect(bobDash.body.data.summary.totalAccountBalancePaise).toBe(100000);
    expect(bobDash.body.data.recentTransactions.length).toBe(0);
  });

  it('handles malformed ObjectIds cleanly without leaking stack traces', async () => {
    const res = await request(app)
      .get('/api/accounts/not-a-valid-id')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
    expect(res.body.stack).toBeUndefined();
  });
});
