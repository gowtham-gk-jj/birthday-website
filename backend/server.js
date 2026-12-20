import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import { connectDB, getDBStatus } from './config/db.js';
import { initCloudinary, verifyCloudinaryConnection } from './config/cloudinary.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

import bookRoutes from './routes/bookRoutes.js';
import pageRoutes from './routes/pageRoutes.js';
import imageRoutes from './routes/imageRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later' },
});

app.use('/api', apiLimiter);

app.get('/api/health', async (req, res) => {
  const cloudinaryStatus = await verifyCloudinaryConnection();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: getDBStatus(),
    cloudinary: cloudinaryStatus,
  });
});

app.use('/api/books', bookRoutes);
app.use('/api/pages', pageRoutes);
app.use('/api/images', imageRoutes);

app.use(notFound);
app.use(errorHandler);

const startServer = async () => {
  await connectDB();
  initCloudinary();

  app.listen(PORT, () => {
    console.log(`[Server] Birthday Comic Book API running on http://localhost:${PORT}`);
  });
};

startServer();
