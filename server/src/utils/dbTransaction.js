import { isTransactionSupported } from '../config/db.js';
import mongoose from 'mongoose';

/**
 * Executes an async database operation inside a MongoDB transaction when running on a
 * replica set / Atlas cluster, or runs safely without a session on standalone local MongoDB.
 */
export async function withOptionalTransaction(work) {
  if (!isTransactionSupported()) {
    return work(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
