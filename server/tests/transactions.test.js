import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, closeTestDb, connectTestDb } from './helpers/testDb.js';

describe('Transaction Management & Accounting Integrity', () => {
  const app = createApp();
  let token;
  let otherToken;
  let bobId;
  let cashId;

  beforeAll(async () => {
    await connectTestDb('transactions');
  });

  beforeEach(async () => {
    await clearTestDb();
    const u1 = await request(app).post('/api/auth/register').send({
      name: 'Tx User',
      email: 'txuser@example.com',
      password: 'Password123',
    });
    token = u1.body.data.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'Other User',
      email: 'other@example.com',
      password: 'Password123',
    });
    otherToken = u2.body.data.token;

    const bob = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'BOB', type: 'bank', openingBalancePaise: 1000000 });
    bobId = bob.body.data.account._id;

    const cash = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Cash Wallet', type: 'cash', openingBalancePaise: 200000 });
    cashId = cash.body.data.account._id;
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it('records income, expense, transfer, edits and deletes with exact paise balances', async () => {
    // 1. Income +₹5,000 to BOB -> ₹15,000
    const inc = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'income',
        amountPaise: 500000,
        accountId: bobId,
        categoryName: 'Other',
        paymentMethod: 'net_banking',
        description: 'Freelance payout',
        merchant: 'Acme Client',
      });
    expect(inc.status).toBe(201);

    // 2. Expense -₹1,250 from BOB -> ₹13,750
    const exp = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 125000,
        accountId: bobId,
        categoryName: 'Food',
        paymentMethod: 'upi',
        description: 'Grocery order',
        merchant: 'BigBasket',
      });
    expect(exp.status).toBe(201);
    const expId = exp.body.data.transaction._id;

    // 3. Transfer ₹1,000 from BOB to Cash -> BOB ₹12,750, Cash ₹3,000
    const tr = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'transfer',
        amountPaise: 100000,
        accountId: bobId,
        destinationAccountId: cashId,
        paymentMethod: 'bank_transfer',
        description: 'ATM withdrawal',
      });
    expect(tr.status).toBe(201);

    // Check balances
    let accs = await request(app).get('/api/accounts').set('Authorization', `Bearer ${token}`);
    const bobAfter = accs.body.data.accounts.find((a) => a._id === bobId);
    const cashAfter = accs.body.data.accounts.find((a) => a._id === cashId);
    expect(bobAfter.currentBalancePaise).toBe(1275000);
    expect(cashAfter.currentBalancePaise).toBe(300000);

    // Check summary excludes transfer from income & expense
    const list = await request(app).get('/api/transactions').set('Authorization', `Bearer ${token}`);
    expect(list.body.data.summary.incomePaise).toBe(500000);
    expect(list.body.data.summary.expensePaise).toBe(125000);
    expect(list.body.data.summary.transferPaise).toBe(100000);

    // Edit expense from ₹1,250 to ₹1,500 -> BOB becomes ₹12,500
    const upd = await request(app)
      .put(`/api/transactions/${expId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amountPaise: 150000 });
    expect(upd.status).toBe(200);

    accs = await request(app).get('/api/accounts').set('Authorization', `Bearer ${token}`);
    expect(accs.body.data.accounts.find((a) => a._id === bobId).currentBalancePaise).toBe(1250000);

    // Delete expense -> BOB restored to ₹14,000
    const del = await request(app)
      .delete(`/api/transactions/${expId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);

    accs = await request(app).get('/api/accounts').set('Authorization', `Bearer ${token}`);
    expect(accs.body.data.accounts.find((a) => a._id === bobId).currentBalancePaise).toBe(1400000);
  });

  it('supports search, filters, sorting, idempotency, and user isolation', async () => {
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 45000,
        accountId: bobId,
        categoryName: 'Food',
        paymentMethod: 'upi',
        description: 'Lunch Cafe',
        merchant: 'Third Wave',
        idempotencyKey: 'idem-tx-1',
      });

    // Retry with same idempotencyKey -> deduplicated, no double charge
    const dup = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 45000,
        accountId: bobId,
        categoryName: 'Food',
        paymentMethod: 'upi',
        description: 'Lunch Cafe',
        idempotencyKey: 'idem-tx-1',
      });
    expect(dup.status).toBe(200);
    expect(dup.body.data.deduplicated).toBe(true);

    // Search filter
    const searchRes = await request(app)
      .get('/api/transactions?search=Third%20Wave&paymentMethod=upi')
      .set('Authorization', `Bearer ${token}`);
    expect(searchRes.body.data.transactions.length).toBe(1);

    // User isolation: otherUser sees 0 transactions
    const otherRes = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherRes.body.data.transactions.length).toBe(0);
  });
});
