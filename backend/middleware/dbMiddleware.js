import { getDBStatus } from '../config/db.js';

export const requireDatabase = (req, res, next) => {
  if (!getDBStatus().connected) {
    return res.status(503).json({
      message: 'MongoDB Atlas is not connected. Please configure MONGODB_URI in backend/.env.',
      dbConnected: false,
    });
  }
  next();
};
