import mongoose from 'mongoose';

let isMongoConnected = false;

export function isUsingMongo(): boolean {
  return isMongoConnected && mongoose.connection.readyState === 1;
}

export async function connectDatabase(): Promise<{ mode: 'mongodb' | 'local-dev-store'; reason?: string }> {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri || uri.includes('<username>') || uri.includes('<cluster>')) {
    console.log(
      '[EcoTrack DB] MONGODB_URI not configured. Running with local JSON-backed development store (configure MONGODB_URI for MongoDB Atlas).'
    );
    isMongoConnected = false;
    return { mode: 'local-dev-store', reason: 'MONGODB_URI not configured' };
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    isMongoConnected = true;
    console.log('[EcoTrack DB] Connected to MongoDB via Mongoose.');
    return { mode: 'mongodb' };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[EcoTrack DB] MongoDB connection failed:', message);
    if (process.env.NODE_ENV === 'production') {
      throw err;
    }
    console.warn('[EcoTrack DB] Falling back to local development store in non-production mode.');
    isMongoConnected = false;
    return { mode: 'local-dev-store', reason: message };
  }
}
