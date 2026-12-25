import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, closeTestDb, connectTestDb } from './helpers/testDb.js';

describe('Cross-Platform Web <-> Mobile End-to-End Sync (Section 10)', () => {
  const app = createApp();

  beforeAll(async () => {
    await connectTestDb('cross_platform');
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it('synchronizes records bidirectionally between Web and Mobile with zero duplicates and strict user isolation', async () => {
    // 1. Register using the website
    const webReg = await request(app).post('/api/auth/register').send({
      name: 'Cross Platform User',
      email: 'cross@example.com',
      password: 'Password123',
    });
    expect(webReg.status).toBe(201);
    const webToken = webReg.body.data.token;

    // Create initial bank & cash accounts from Website
    const bobRes = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${webToken}`)
      .send({ name: 'Bank of Baroda', type: 'bank', openingBalancePaise: 1000000 });
    const bobId = bobRes.body.data.account._id;

    const cashRes = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${webToken}`)
      .send({ name: 'Cash Wallet', type: 'cash', openingBalancePaise: 200000 });
    const cashId = cashRes.body.data.account._id;

    // Initial transaction from Website
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${webToken}`)
      .send({
        type: 'income',
        amountPaise: 500000,
        accountId: bobId,
        categoryName: 'Other',
        paymentMethod: 'net_banking',
        date: '2026-12-01T10:00:00.000Z',
        description: 'Initial Salary',
      });

    // 2. Log in using Mobile app with the same credentials
    const mobLogin = await request(app).post('/api/auth/login').send({
      email: 'cross@example.com',
      password: 'Password123',
    });
    expect(mobLogin.status).toBe(200);
    const mobToken = mobLogin.body.data.token;

    // 3 & 4. Mobile pulls cloud state and sees existing accounts & transactions
    const mobPull1 = await request(app)
      .get('/api/sync/pull?deviceId=android-pixel-1&deviceName=Pixel&platform=android')
      .set('Authorization', `Bearer ${mobToken}`);
    expect(mobPull1.status).toBe(200);
    expect(mobPull1.body.data.accounts.length).toBe(2);
    expect(mobPull1.body.data.transactions.length).toBe(1);

    // 5. Add a ₹100 expense (10,000 paise) from Mobile
    const mobExpense = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${mobToken}`)
      .send({
        type: 'expense',
        amountPaise: 10000,
        accountId: bobId,
        categoryName: 'Food',
        paymentMethod: 'upi',
        date: '2026-12-10T10:00:00.000Z',
        description: 'Mobile ₹100 Expense',
        idempotencyKey: 'mob_online_100',
      });
    expect(mobExpense.status).toBe(201);
    const mobExpId = mobExpense.body.data.transaction._id;

    // 6. Verify it appears on the Website
    const webTxList = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${webToken}`);
    expect(webTxList.body.data.transactions.some((t) => t.description === 'Mobile ₹100 Expense')).toBe(true);

    // 7. Add a ₹200 expense (20,000 paise) from the Website
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${webToken}`)
      .send({
        type: 'expense',
        amountPaise: 20000,
        accountId: bobId,
        categoryName: 'Travel',
        paymentMethod: 'upi',
        date: '2026-12-11T10:00:00.000Z',
        description: 'Website ₹200 Expense',
      });

    // 8. Verify it appears on Mobile pull
    const mobPull2 = await request(app)
      .get('/api/sync/pull?deviceId=android-pixel-1&platform=android')
      .set('Authorization', `Bearer ${mobToken}`);
    expect(mobPull2.body.data.transactions.some((t) => t.description === 'Website ₹200 Expense')).toBe(true);

    // 9. Edit the ₹100 transaction on Mobile -> ₹150 (15,000 paise)
    const mobEdit = await request(app)
      .put(`/api/transactions/${mobExpId}`)
      .set('Authorization', `Bearer ${mobToken}`)
      .send({ amountPaise: 15000, description: 'Mobile Edited ₹150' });
    expect(mobEdit.status).toBe(200);

    // 10. Verify update appears on Website
    const webCheckEdit = await request(app)
      .get(`/api/transactions/${mobExpId}`)
      .set('Authorization', `Bearer ${webToken}`);
    expect(webCheckEdit.body.data.transaction.amountPaise).toBe(15000);
    expect(webCheckEdit.body.data.transaction.description).toBe('Mobile Edited ₹150');

    // 11-16. Simulate Mobile offline queue (multiple transactions + transfer) replaying upon reconnect
    const offlineBatch = {
      deviceId: 'android-pixel-1',
      deviceName: 'Pixel',
      platform: 'android',
      mutations: [
        {
          queueId: 1,
          entityType: 'transaction',
          action: 'create',
          clientId: 'mob_off_1',
          idempotencyKey: 'idem_off_1',
          payload: {
            type: 'expense',
            amountPaise: 25000,
            accountId: bobId,
            categoryName: 'Food',
            paymentMethod: 'upi',
            date: '2026-12-12T10:00:00.000Z',
            description: 'Offline Dinner',
            clientId: 'mob_off_1',
            idempotencyKey: 'idem_off_1',
          },
        },
        {
          queueId: 2,
          entityType: 'transaction',
          action: 'create',
          clientId: 'mob_off_2',
          idempotencyKey: 'idem_off_2',
          payload: {
            type: 'transfer',
            amountPaise: 100000,
            accountId: bobId,
            destinationAccountId: cashId,
            paymentMethod: 'bank_transfer',
            date: '2026-12-13T10:00:00.000Z',
            description: 'Offline Transfer BOB->Cash',
            clientId: 'mob_off_2',
            idempotencyKey: 'idem_off_2',
          },
        },
      ],
    };

    const sync1 = await request(app)
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${mobToken}`)
      .send(offlineBatch);
    expect(sync1.status).toBe(200);
    expect(sync1.body.data.results.map((r) => r.status)).toEqual(['applied', 'applied']);

    // 17. Retry exact same sync batch -> deduplicated, NO duplicate transactions
    const sync2 = await request(app)
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${mobToken}`)
      .send(offlineBatch);
    expect(sync2.body.data.results.map((r) => r.status)).toEqual(['deduplicated', 'deduplicated']);

    // Verify exact final balances & budget math across platforms
    // BOB: 10,000 + 5,000 - 150 - 200 - 250 - 1,000 = ₹13,400 (1,340,000 paise)
    // Cash: 2,000 + 1,000 = ₹3,000 (300,000 paise)
    const accs = await request(app).get('/api/accounts').set('Authorization', `Bearer ${webToken}`);
    expect(accs.body.data.accounts.find((a) => a._id === bobId).currentBalancePaise).toBe(1340000);
    expect(accs.body.data.accounts.find((a) => a._id === cashId).currentBalancePaise).toBe(300000);

    // Budget spent: 150 + 200 + 250 = ₹600 (60,000 paise); transfer ₹1,000 excluded!
    const budget = await request(app).get('/api/budgets/2026-12').set('Authorization', `Bearer ${mobToken}`);
    expect(budget.body.data.spentPaise).toBe(60000);
    expect(budget.body.data.remainingPaise).toBe(140000);

    // 18. Second user isolation check
    const user2Reg = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: 'second@example.com',
      password: 'Password123',
    });
    const user2Token = user2Reg.body.data.token;
    const user2Pull = await request(app)
      .get('/api/sync/pull?deviceId=ios-sim-2&platform=ios')
      .set('Authorization', `Bearer ${user2Token}`);
    expect(user2Pull.body.data.accounts.length).toBe(0);
    expect(user2Pull.body.data.transactions.length).toBe(0);
  });
});
