import mongoose from 'mongoose';
import { env } from './env.js';

let supportsTransactions = false;

export async function connectDatabase(uri = env.mongodbUri) {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri, {
    autoIndex: true,
  });

  try {
    const admin = conn.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }

  return conn;
}

export function isTransactionSupported() {
  return supportsTransactions;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
