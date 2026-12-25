import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, closeTestDb, connectTestDb } from './helpers/testDb.js';

describe('Categories, Monthly Budgets & Alerts', () => {
  const app = createApp();
  let token;
  let bobId;
  let cashId;

  beforeAll(async () => {
    await connectTestDb('budgets');
  });

  beforeEach(async () => {
    await clearTestDb();
    const u = await request(app).post('/api/auth/register').send({
      name: 'Budget User',
      email: 'budget@example.com',
      password: 'Password123',
    });
    token = u.body.data.token;

    const bob = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'BOB', type: 'bank', openingBalancePaise: 1000000 });
    bobId = bob.body.data.account._id;

    const cash = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Cash', type: 'cash', openingBalancePaise: 200000 });
    cashId = cash.body.data.account._id;
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it('seeds default categories, supports custom subcategories, and preserves historical records on delete', async () => {
    const listRes = await request(app).get('/api/categories').set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    const names = listRes.body.data.categories.map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(['Food', 'Travel', 'Shopping', 'Healthcare', 'Investment', 'Other']));

    // Create custom category with subcategories
    const customRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Pets',
        type: 'expense',
        color: '#8B5CF6',
        subcategories: ['Vet', 'Pet Food'],
      });
    expect(customRes.status).toBe(201);
    const petsId = customRes.body.data.category._id;

    // Record transaction using Pets
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 50000,
        accountId: bobId,
        categoryId: petsId,
        categoryName: 'Pets',
        subcategory: 'Pet Food',
        paymentMethod: 'upi',
      });

    // Deleting Pets archives it instead to preserve historical transaction
    const delRes = await request(app)
      .delete(`/api/categories/${petsId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.archivedInstead).toBe(true);
    expect(delRes.body.data.category.isArchived).toBe(true);
  });

  it('calculates ₹2,000 budget, ₹1,250 spend (62.5%), excludes transfers, and triggers 75/90/100% alerts', async () => {
    const month = '2026-12';

    // Set ₹2,000 monthly budget (200,000 paise) + Food category cap ₹1,500
    const bRes = await request(app)
      .put(`/api/budgets/${month}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        totalLimitPaise: 200000,
        categoryLimits: [{ categoryName: 'Food', limitPaise: 150000 }],
      });
    expect(bRes.status).toBe(200);

    // Spend ₹1,250 (125,000 paise) on Food
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 125000,
        accountId: bobId,
        categoryName: 'Food',
        paymentMethod: 'upi',
        date: '2026-12-10T10:00:00.000Z',
      });

    // Transfer ₹1,000 (must NOT count toward budget spend!)
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'transfer',
        amountPaise: 100000,
        accountId: bobId,
        destinationAccountId: cashId,
        paymentMethod: 'bank_transfer',
        date: '2026-12-11T10:00:00.000Z',
      });

    const summaryRes = await request(app)
      .get(`/api/budgets/${month}`)
      .set('Authorization', `Bearer ${token}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.spentPaise).toBe(125000);
    expect(summaryRes.body.data.remainingPaise).toBe(75000);
    expect(summaryRes.body.data.utilizationPercent).toBe(62.5);

    // Spend another ₹600 -> total ₹1,850 (92.5%) -> triggers 75% and 90% alerts
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 60000,
        accountId: bobId,
        categoryName: 'Travel',
        paymentMethod: 'upi',
        date: '2026-12-15T10:00:00.000Z',
      });

    // Spend another ₹250 -> total ₹2,100 (105%) -> triggers 100% alert
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 25000,
        accountId: bobId,
        categoryName: 'Food',
        paymentMethod: 'cash',
        date: '2026-12-18T10:00:00.000Z',
      });

    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${token}`);
    expect(notifRes.status).toBe(200);
    const thresholds = notifRes.body.data.notifications.map((n) => n.metadata?.threshold);
    expect(thresholds).toEqual(expect.arrayContaining([75, 90, 100]));
  });
});
