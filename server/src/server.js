import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  try {
    await connectDatabase(env.mongodbUri);
    console.log(`[SpendWise] Connected to MongoDB`);

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`[SpendWise] API server listening on http://localhost:${env.port}`);
    });
  } catch (error) {
    console.error('[SpendWise] Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
