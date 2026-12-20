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

// Allowed frontend origins
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'https://birthday-website-red-psi.vercel.app',
  process.env.CLIENT_URL,
].filter(Boolean);

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header (health checks, server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.warn(`[CORS] Blocked origin: ${origin}`);
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Security middleware
app.use(helmet());

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// API rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later' },
});

app.use('/api', apiLimiter);

// Health endpoint
app.get('/api/health', async (req, res, next) => {
  try {
    const cloudinaryStatus = await verifyCloudinaryConnection();

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: getDBStatus(),
      cloudinary: cloudinaryStatus,
      cors: 'configured',
    });
  } catch (error) {
    next(error);
  }
});

// API routes
app.use('/api/books', bookRoutes);
app.use('/api/pages', pageRoutes);
app.use('/api/images', imageRoutes);

// Error handling
app.use(notFound);
app.use(errorHandler);

// Start server
const startServer = async () => {
  try {
    await connectDB();
    initCloudinary();

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[Server] Birthday Comic Book API running on port ${PORT}`);
      console.log('[CORS] Allowed origins:', allowedOrigins);
    });
  } catch (error) {
    console.error('[Server] Startup failed:', error);
    process.exit(1);
  }
};

startServer();