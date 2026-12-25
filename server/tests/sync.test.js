import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, closeTestDb, connectTestDb } from './helpers/testDb.js';

describe('Cloud Synchronization, Conflict Handling & Multi-Device Recovery', () => {
  const app = createApp();
  let token;
  let bobId;

  beforeAll(async () => {
    await connectTestDb('sync');
  });

  beforeEach(async () => {
    await clearTestDb();
    const u = await request(app).post('/api/auth/register').send({
      name: 'Cloud User',
      email: 'cloud@example.com',
      password: 'Password123',
    });
    token = u.body.data.token;

    const bob = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'BOB', type: 'bank', openingBalancePaise: 1000000 });
    bobId = bob.body.data.account._id;
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it('pushes offline mutations idempotently without duplicate transactions', async () => {
    const mutationPayload = {
      deviceId: 'device-phone-1',
      deviceName: 'Pixel Phone',
      platform: 'android',
      mutations: [
        {
          queueId: 1,
          entityType: 'category',
          action: 'create',
          clientId: 'cl_cat_1',
          payload: { name: 'Coffee', type: 'expense', color: '#8B5CF6', clientId: 'cl_cat_1' },
        },
        {
          queueId: 2,
          entityType: 'transaction',
          action: 'create',
          clientId: 'cl_tx_1',
          idempotencyKey: 'idem_offline_1',
          payload: {
            type: 'expense',
            amountPaise: 25000,
            accountId: bobId,
            categoryName: 'Coffee',
            paymentMethod: 'upi',
            description: 'Cappuccino',
            clientId: 'cl_tx_1',
            idempotencyKey: 'idem_offline_1',
          },
        },
      ],
    };

    const push1 = await request(app)
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send(mutationPayload);
    expect(push1.status).toBe(200);
    expect(push1.body.data.results.map((r) => r.status)).toEqual(['applied', 'applied']);

    // Retry same push -> deduplicated cleanly, balance only debited once!
    const push2 = await request(app)
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send(mutationPayload);
    expect(push2.status).toBe(200);
    expect(push2.body.data.results.map((r) => r.status)).toEqual(['deduplicated', 'deduplicated']);

    const accRes = await request(app).get(`/api/accounts/${bobId}`).set('Authorization', `Bearer ${token}`);
    expect(accRes.body.data.account.currentBalancePaise).toBe(975000);
  });

  it('detects version conflicts instead of silently overwriting newer records', async () => {
    const txRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 50000,
        accountId: bobId,
        categoryName: 'Food',
        description: 'Initial Dinner',
      });
    const txId = txRes.body.data.transaction._id;

    // Device A updates online -> version becomes 2
    await request(app)
      .put(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Updated Online v2', amountPaise: 60000 });

    // Device B pushes stale offline edit with baseVersion = 1 -> conflict!
    const conflictPush = await request(app)
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        deviceId: 'device-laptop-2',
        mutations: [
          {
            queueId: 10,
            entityType: 'transaction',
            action: 'update',
            entityId: txId,
            baseVersion: 1,
            payload: { description: 'Stale Offline Edit', amountPaise: 70000 },
          },
        ],
      });

    expect(conflictPush.status).toBe(200);
    expect(conflictPush.body.data.results[0].status).toBe('conflict');

    // Confirm server record was NOT overwritten
    const checkTx = await request(app).get(`/api/transactions/${txId}`).set('Authorization', `Bearer ${token}`);
    expect(checkTx.body.data.transaction.description).toBe('Updated Online v2');
    expect(checkTx.body.data.transaction.amountPaise).toBe(60000);
  });

  it('restores cloud data on another device login and supports backup/restore', async () => {
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 40000,
        accountId: bobId,
        categoryName: 'Food',
        description: 'Cloud Synced Lunch',
      });

    // Simulate logging in on a fresh second device
    const login2 = await request(app).post('/api/auth/login').send({
      email: 'cloud@example.com',
      password: 'Password123',
    });
    const device2Token = login2.body.data.token;

    const pullRes = await request(app)
      .get('/api/sync/pull?deviceId=device-tablet-9&deviceName=iPad')
      .set('Authorization', `Bearer ${device2Token}`);

    expect(pullRes.status).toBe(200);
    expect(pullRes.body.data.accounts.length).toBe(1);
    expect(pullRes.body.data.transactions.length).toBe(1);
    expect(pullRes.body.data.transactions[0].description).toBe('Cloud Synced Lunch');

    const devicesRes = await request(app).get('/api/sync/devices').set('Authorization', `Bearer ${device2Token}`);
    expect(devicesRes.body.data.devices.some((d) => d.deviceId === 'device-tablet-9')).toBe(true);

    // Backup export
    const backupRes = await request(app).get('/api/sync/backup').set('Authorization', `Bearer ${device2Token}`);
    expect(backupRes.status).toBe(200);
    expect(backupRes.body.data.accounts.length).toBe(1);
    expect(backupRes.body.data.transactions.length).toBe(1);
  });
});
