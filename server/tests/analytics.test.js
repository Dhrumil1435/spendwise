import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, closeTestDb, connectTestDb } from './helpers/testDb.js';

describe('Dashboard, Monthly & Yearly Analytics Reports', () => {
  const app = createApp();
  let token;
  let bobId;
  let bandhanId;

  beforeAll(async () => {
    await connectTestDb('analytics');
  });

  beforeEach(async () => {
    await clearTestDb();
    const u = await request(app).post('/api/auth/register').send({
      name: 'Analytics User',
      email: 'analytics@example.com',
      password: 'Password123',
    });
    token = u.body.data.token;

    const bob = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'BOB', type: 'bank', openingBalancePaise: 1000000 });
    bobId = bob.body.data.account._id;

    const bandhan = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Bandhan', type: 'bank', openingBalancePaise: 500000 });
    bandhanId = bandhan.body.data.account._id;

    // Income in Dec 2026: ₹20,000
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'income',
        amountPaise: 2000000,
        accountId: bobId,
        categoryName: 'Other',
        paymentMethod: 'net_banking',
        date: '2026-12-01T10:00:00.000Z',
      });

    // Expense in Dec 2026: ₹1,250 (Food via UPI)
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 125000,
        accountId: bobId,
        categoryName: 'Food',
        paymentMethod: 'upi',
        date: '2026-12-05T10:00:00.000Z',
      });

    // Expense in Nov 2026: ₹500 (Travel via Cash)
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountPaise: 50000,
        accountId: bandhanId,
        categoryName: 'Travel',
        paymentMethod: 'cash',
        date: '2026-11-10T10:00:00.000Z',
      });

    // Transfer ₹1,000 in Dec 2026 -> MUST be excluded from all income/expense reports!
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'transfer',
        amountPaise: 100000,
        accountId: bobId,
        destinationAccountId: bandhanId,
        paymentMethod: 'bank_transfer',
        date: '2026-12-12T10:00:00.000Z',
      });
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it('computes dashboard summary, monthly report, and yearly report excluding transfers', async () => {
    const dash = await request(app)
      .get('/api/analytics/dashboard?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.summary.monthlyIncomePaise).toBe(2000000);
    expect(dash.body.data.summary.monthlyExpensesPaise).toBe(125000);
    expect(dash.body.data.summary.monthlySavingsPaise).toBe(1875000);
    expect(dash.body.data.summary.remainingBudgetPaise).toBe(75000);
    expect(dash.body.data.summary.budgetUtilizationPercent).toBe(62.5);

    const monthly = await request(app)
      .get('/api/analytics/monthly?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    expect(monthly.status).toBe(200);
    expect(monthly.body.data.totalIncomePaise).toBe(2000000);
    expect(monthly.body.data.totalExpensesPaise).toBe(125000);
    expect(monthly.body.data.categorySpending[0].category).toBe('Food');
    expect(monthly.body.data.paymentMethodBreakdown[0].method).toBe('upi');

    const yearly = await request(app)
      .get('/api/analytics/yearly?year=2026')
      .set('Authorization', `Bearer ${token}`);
    expect(yearly.status).toBe(200);
    expect(yearly.body.data.annualIncomePaise).toBe(2000000);
    expect(yearly.body.data.annualExpensesPaise).toBe(175000); // 1250 + 500 = 1750
    expect(yearly.body.data.annualSavingsPaise).toBe(1825000);
    expect(yearly.body.data.highestSpendingMonth.month).toBe('2026-12');
    expect(yearly.body.data.lowestSpendingMonth.month).toBe('2026-11');
  });
});
