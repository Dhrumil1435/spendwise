import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';

export async function connectTestDb(suiteName = 'default') {
  const dbName = `spendwise_test_${suiteName}_${process.pid}`;
  const uri = `mongodb://127.0.0.1:27017/${dbName}`;
  await connectDatabase(uri);
  return dbName;
}

export async function clearTestDb() {
  const collections = mongoose.connection.collections;
  for (const collection of Object.values(collections)) {
    await collection.deleteMany({});
  }
}

export async function closeTestDb() {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  }
}
