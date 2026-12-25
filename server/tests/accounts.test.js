import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, closeTestDb, connectTestDb } from './helpers/testDb.js';

describe('Multi-Account Management & Atomic Transfers', () => {
  const app = createApp();
  let userAToken;
  let userBToken;

  beforeAll(async () => {
    await connectTestDb('accounts');
  });

  beforeEach(async () => {
    await clearTestDb();
    const resA = await request(app).post('/api/auth/register').send({
      name: 'User A',
      email: 'usera@example.com',
      password: 'Password123',
    });
    userAToken = resA.body.data.token;

    const resB = await request(app).post('/api/auth/register').send({
      name: 'User B',
      email: 'userb@example.com',
      password: 'Password123',
    });
    userBToken = resB.body.data.token;
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it('creates spending & investment accounts separately and transfers atomically', async () => {
    // Bank of Baroda = ₹10,000 (1,000,000 paise)
    const bobRes = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Bank of Baroda',
        type: 'bank',
        openingBalancePaise: 1000000,
      });
    expect(bobRes.status).toBe(201);
    const bobId = bobRes.body.data.account._id;

    // Bandhan Bank = ₹5,000 (500,000 paise)
    const bandhanRes = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Bandhan Bank',
        type: 'bank',
        openingBalancePaise: 500000,
      });
    expect(bandhanRes.status).toBe(201);
    const bandhanId = bandhanRes.body.data.account._id;

    // Zerodha Kite = ₹25,000 (investment account)
    const zerodhaRes = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Zerodha Kite',
        type: 'investment',
        openingBalancePaise: 2500000,
      });
    expect(zerodhaRes.status).toBe(201);
    expect(zerodhaRes.body.data.account.isInvestmentAccount).toBe(true);

    // Transfer ₹1,000 (100,000 paise) from BOB to Bandhan
    const txRes = await request(app)
      .post('/api/accounts/transfer')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        sourceAccountId: bobId,
        destinationAccountId: bandhanId,
        amountPaise: 100000,
        description: 'Monthly savings move',
      });
    expect(txRes.status).toBe(201);
    expect(txRes.body.data.sourceAccount.currentBalancePaise).toBe(900000);
    expect(txRes.body.data.destinationAccount.currentBalancePaise).toBe(600000);

    // Verify summary separates spending (₹15,000) from investment (₹25,000)
    const listRes = await request(app)
      .get('/api/accounts')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.summary.spendingBalancePaise).toBe(1500000);
    expect(listRes.body.data.summary.investmentBalancePaise).toBe(2500000);
    expect(listRes.body.data.summary.totalNetWorthPaise).toBe(4000000);

    // Account history includes the transfer and balance timeline
    const histRes = await request(app)
      .get(`/api/accounts/${bobId}/history`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.transactions.length).toBe(1);
    expect(histRes.body.data.balanceTimeline.at(-1).balancePaise).toBe(900000);
  });

  it('prevents cross-user account access and edits/archives accounts', async () => {
    const accRes = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Cash Wallet', type: 'cash', openingBalancePaise: 200000 });
    const accId = accRes.body.data.account._id;

    // User B cannot view, edit, or archive User A's account
    const bView = await request(app)
      .get(`/api/accounts/${accId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(bView.status).toBe(404);

    const bUpdate = await request(app)
      .put(`/api/accounts/${accId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ name: 'Hacked' });
    expect(bUpdate.status).toBe(404);

    // User A edits and archives
    const editRes = await request(app)
      .put(`/api/accounts/${accId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Primary Cash Wallet', openingBalancePaise: 250000 });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.account.currentBalancePaise).toBe(250000);

    const archRes = await request(app)
      .patch(`/api/accounts/${accId}/archive`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ isArchived: true });
    expect(archRes.status).toBe(200);
    expect(archRes.body.data.account.isArchived).toBe(true);
  });
});
