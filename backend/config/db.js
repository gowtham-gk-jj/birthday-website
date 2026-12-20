import mongoose from 'mongoose';

let isConnected = false;
let listenersAttached = false;

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    isConnected = true;
    console.log('[DB] Mongoose connection event: connected');
  });

  mongoose.connection.on('error', (err) => {
    isConnected = false;
    console.error(`[DB] Mongoose connection event error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('[DB] Mongoose connection event: disconnected');
  });
};

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.includes('<username>') || uri.includes('<cluster>')) {
    console.warn(
      '[DB] MONGODB_URI is not configured with real credentials. Running in unconfigured-DB mode until .env is updated.'
    );
    return { connected: false, reason: 'MONGODB_URI not configured' };
  }

  attachConnectionListeners();

  if (isConnected && mongoose.connection.readyState === 1) {
    return { connected: true };
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
    });
    isConnected = true;
    console.log(`[DB] MongoDB Atlas connected: ${conn.connection.host}`);
    return { connected: true, host: conn.connection.host };
  } catch (error) {
    isConnected = false;
    console.error(`[DB] MongoDB connection error: ${error.message}`);
    return { connected: false, reason: error.message };
  }
};

export const getDBStatus = () => ({
  connected: mongoose.connection.readyState === 1,
  readyState: mongoose.connection.readyState,
  host: mongoose.connection.host || null,
});
