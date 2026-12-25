import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { setMailTestHandler } from '../src/services/emailService.js';
import { clearTestDb, closeTestDb, connectTestDb } from './helpers/testDb.js';

describe('Authentication & User Isolation API', () => {
  const app = createApp();
  let capturedEmails = [];

  beforeAll(async () => {
    await connectTestDb('auth');
    setMailTestHandler((mail) => {
      capturedEmails.push(mail);
    });
  });

  beforeEach(async () => {
    capturedEmails = [];
    await clearTestDb();
  });

  afterAll(async () => {
    setMailTestHandler(null);
    await closeTestDb();
  });

  it('registers multiple users, hashes passwords, and enforces unique email', async () => {
    const res1 = await request(app).post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'Password123',
    });
    expect(res1.status).toBe(201);
    expect(res1.body.data.user.email).toBe('aarav@example.com');
    expect(res1.body.data.user.passwordHash).toBeUndefined();
    expect(res1.body.data.token).toBeTruthy();

    const res2 = await request(app).post('/api/auth/register').send({
      name: 'Meera Patel',
      email: 'meera@example.com',
      password: 'Password456',
    });
    expect(res2.status).toBe(201);
    expect(res2.body.data.user.id).not.toBe(res1.body.data.user.id);

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Duplicate',
      email: 'aarav@example.com',
      password: 'Password123',
    });
    expect(dup.status).toBe(409);
  });

  it('logs in, accesses /me, updates profile, changes password, and supports app lock PIN', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Riya Verma',
      email: 'riya@example.com',
      password: 'Password123',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'riya@example.com',
      password: 'Password123',
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.name).toBe('Riya Verma');

    const profileRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ themePreference: 'dark', appLockPin: '4829' });
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.user.themePreference).toBe('dark');
    expect(profileRes.body.data.user.appLockEnabled).toBe(true);

    const pinFail = await request(app)
      .post('/api/auth/verify-pin')
      .set('Authorization', `Bearer ${token}`)
      .send({ pin: '0000' });
    expect(pinFail.status).toBe(401);

    const pinOk = await request(app)
      .post('/api/auth/verify-pin')
      .set('Authorization', `Bearer ${token}`)
      .send({ pin: '4829' });
    expect(pinOk.status).toBe(200);
    expect(pinOk.body.data.unlocked).toBe(true);

    const changePw = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword789' });
    expect(changePw.status).toBe(200);

    const oldLogin = await request(app).post('/api/auth/login').send({
      email: 'riya@example.com',
      password: 'Password123',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: 'riya@example.com',
      password: 'NewPassword789',
    });
    expect(newLogin.status).toBe(200);
  });

  it('supports email verification, forgot/reset password, and account deletion', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Kabir Rao',
      email: 'kabir@example.com',
      password: 'Password123',
    });
    const token = reg.body.data.token;

    const verifyMail = capturedEmails.find((m) => m.type === 'verify-email');
    expect(verifyMail?.token).toBeTruthy();

    const verifyRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: verifyMail.token });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.emailVerified).toBe(true);

    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'kabir@example.com' });
    expect(forgotRes.status).toBe(200);

    const resetMail = capturedEmails.find((m) => m.type === 'reset-password');
    expect(resetMail?.token).toBeTruthy();

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: resetMail.token,
      password: 'ResetPassword99',
    });
    expect(resetRes.status).toBe(200);

    const loginAfterReset = await request(app).post('/api/auth/login').send({
      email: 'kabir@example.com',
      password: 'ResetPassword99',
    });
    expect(loginAfterReset.status).toBe(200);

    const delRes = await request(app)
      .delete('/api/auth/account')
      .set('Authorization', `Bearer ${token}`)
      .send({ password: 'ResetPassword99' });
    expect(delRes.status).toBe(200);

    const meAfterDelete = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meAfterDelete.status).toBe(401);
  });

  it('blocks unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
