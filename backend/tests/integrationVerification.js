import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import express from 'express';
import cors from 'cors';

import { connectDB, getDBStatus } from '../config/db.js';
import cloudinary, {
  initCloudinary,
  verifyCloudinaryConnection,
} from '../config/cloudinary.js';
import BirthdayBook from '../models/BirthdayBook.js';
import bookRoutes from '../routes/bookRoutes.js';
import pageRoutes from '../routes/pageRoutes.js';
import imageRoutes from '../routes/imageRoutes.js';
import { notFound, errorHandler } from '../middleware/errorMiddleware.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

// Minimal valid 1x1 transparent PNG
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const results = {
  mongodb: {
    environment: 'BLOCKED',
    connection: 'BLOCKED',
    create: 'BLOCKED',
    read: 'BLOCKED',
    update: 'BLOCKED',
    delete: 'BLOCKED',
    error: null,
  },
  dashboardApisNoAuth: {
    authRemoved: 'BLOCKED',
    listBooks: 'BLOCKED',
    createBook: 'BLOCKED',
    readBookAndPages: 'BLOCKED',
    updateBook: 'BLOCKED',
    listImages: 'BLOCKED',
    deleteBookCleanup: 'BLOCKED',
    error: null,
  },
  cloudinary: {
    configuration: 'BLOCKED',
    authentication: 'BLOCKED',
    upload: 'BLOCKED',
    urlVerification: 'BLOCKED',
    deletion: 'BLOCKED',
    error: null,
  },
  health: {
    status: 'BLOCKED',
    payload: null,
  },
};

const runMongoChecks = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri || uri.includes('<username>') || uri.includes('<cluster>')) {
    results.mongodb.error = 'MONGODB_URI is missing or still uses placeholder values.';
    return false;
  }
  results.mongodb.environment = 'PASS';

  const dbRes = await connectDB();
  if (!dbRes.connected) {
    results.mongodb.connection = 'FAIL';
    results.mongodb.error = dbRes.reason;
    return false;
  }
  results.mongodb.connection = 'PASS';

  let createdId = null;
  try {
    const doc = await BirthdayBook.create({
      title: '__INTEGRATION_TEST_BOOK__',
      birthdayPersonName: '',
      description: 'Temporary integration test record',
      status: 'draft',
    });
    createdId = doc._id;
    results.mongodb.create = 'PASS';

    const found = await BirthdayBook.findById(createdId);
    results.mongodb.read = found && found.title === '__INTEGRATION_TEST_BOOK__' ? 'PASS' : 'FAIL';

    const updated = await BirthdayBook.findByIdAndUpdate(
      createdId,
      { description: 'Updated integration test record' },
      { new: true }
    );
    results.mongodb.update =
      updated && updated.description === 'Updated integration test record' ? 'PASS' : 'FAIL';

    await BirthdayBook.findByIdAndDelete(createdId);
    const afterDelete = await BirthdayBook.findById(createdId);
    results.mongodb.delete = afterDelete === null ? 'PASS' : 'FAIL';
    createdId = null;
  } catch (err) {
    results.mongodb.error = err.message;
    if (createdId) {
      await BirthdayBook.findByIdAndDelete(createdId).catch(() => {});
    }
    return false;
  }

  return true;
};

const runDashboardApiChecks = async (dbConnected) => {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
  app.use(express.json());
  app.get('/api/health', async (req, res) => {
    const cloud = await verifyCloudinaryConnection();
    res.json({
      status: 'ok',
      database: getDBStatus(),
      cloudinary: cloud,
    });
  });
  app.use('/api/books', bookRoutes);
  app.use('/api/pages', pageRoutes);
  app.use('/api/images', imageRoutes);
  app.use(notFound);
  app.use(errorHandler);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;
  let tempBookId = null;

  try {
    // Health endpoint check
    const healthRes = await fetch(`${baseUrl}/health`);
    const healthJson = await healthRes.json();
    results.health.payload = healthJson;
    results.health.status = healthRes.ok ? 'PASS' : 'FAIL';

    // Confirm /api/auth/login is removed (404)
    const authRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', password: '123' }),
    });
    results.dashboardApisNoAuth.authRemoved = authRes.status === 404 ? 'PASS' : 'FAIL';

    if (!dbConnected) {
      results.dashboardApisNoAuth.error = 'Blocked because MongoDB Atlas is not connected.';
      return;
    }

    // List books without auth
    const listRes = await fetch(`${baseUrl}/books`);
    results.dashboardApisNoAuth.listBooks = listRes.status === 200 ? 'PASS' : 'FAIL';

    // Create temporary book without auth
    const createRes = await fetch(`${baseUrl}/books`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '__DASHBOARD_API_TEST_BOOK__',
        initializeStarterPages: true,
      }),
    });
    const createdBook = await createRes.json();
    tempBookId = createdBook?._id;
    results.dashboardApisNoAuth.createBook =
      createRes.status === 201 && Boolean(tempBookId) ? 'PASS' : 'FAIL';

    // Read book & pages without auth
    const getBookRes = await fetch(`${baseUrl}/books/${tempBookId}`);
    const getBookJson = await getBookRes.json();
    const getPagesRes = await fetch(`${baseUrl}/pages/${tempBookId}`);
    const getPagesJson = await getPagesRes.json();
    results.dashboardApisNoAuth.readBookAndPages =
      getBookRes.status === 200 &&
      getPagesRes.status === 200 &&
      Array.isArray(getPagesJson) &&
      getPagesJson.length === 5 &&
      getBookJson.book?.title === '__DASHBOARD_API_TEST_BOOK__'
        ? 'PASS'
        : 'FAIL';

    // Update book without auth
    const updateRes = await fetch(`${baseUrl}/books/${tempBookId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'Updated without auth' }),
    });
    const updatedJson = await updateRes.json();
    results.dashboardApisNoAuth.updateBook =
      updateRes.status === 200 && updatedJson.description === 'Updated without auth'
        ? 'PASS'
        : 'FAIL';

    // List images without auth
    const imagesRes = await fetch(`${baseUrl}/images/${tempBookId}`);
    results.dashboardApisNoAuth.listImages = imagesRes.status === 200 ? 'PASS' : 'FAIL';

    // Clean up temporary book
    const delRes = await fetch(`${baseUrl}/books/${tempBookId}`, { method: 'DELETE' });
    results.dashboardApisNoAuth.deleteBookCleanup = delRes.status === 200 ? 'PASS' : 'FAIL';
    tempBookId = null;
  } catch (err) {
    results.dashboardApisNoAuth.error = err.message;
    if (tempBookId) {
      await fetch(`${baseUrl}/books/${tempBookId}`, { method: 'DELETE' }).catch(() => {});
    }
  } finally {
    server.close();
  }
};

const runCloudinaryChecks = async () => {
  const configured = initCloudinary();
  if (!configured) {
    results.cloudinary.error = 'Cloudinary environment variables are missing or placeholders.';
    return;
  }
  results.cloudinary.configuration = 'PASS';

  const verification = await verifyCloudinaryConnection();
  if (!verification.verified) {
    results.cloudinary.authentication = 'FAIL';
    results.cloudinary.error = 'Cloudinary API ping failed.';
    return;
  }
  results.cloudinary.authentication = 'PASS';

  const tempFile = path.join(os.tmpdir(), `cloudinary-verify-${Date.now()}.png`);
  let uploadedPublicId = null;

  try {
    await fs.writeFile(tempFile, Buffer.from(TINY_PNG_BASE64, 'base64'));
    const uploadRes = await cloudinary.uploader.upload(tempFile, {
      folder: `${process.env.CLOUDINARY_UPLOAD_FOLDER || 'birthday-comic'}/__integration_test__`,
      resource_type: 'image',
    });

    uploadedPublicId = uploadRes.public_id;
    const uploadOk =
      Boolean(uploadRes.secure_url) &&
      Boolean(uploadRes.public_id) &&
      uploadRes.format === 'png' &&
      uploadRes.width === 1 &&
      uploadRes.height === 1;

    results.cloudinary.upload = uploadOk ? 'PASS' : 'FAIL';

    const urlRes = await fetch(uploadRes.secure_url, { method: 'HEAD' });
    results.cloudinary.urlVerification = urlRes.ok ? 'PASS' : 'FAIL';

    const delRes = await cloudinary.uploader.destroy(uploadedPublicId);
    results.cloudinary.deletion = delRes?.result === 'ok' ? 'PASS' : 'FAIL';
    uploadedPublicId = null;
  } catch (err) {
    results.cloudinary.error = err.message;
    if (uploadedPublicId) {
      await cloudinary.uploader.destroy(uploadedPublicId).catch(() => {});
    }
  } finally {
    await fs.rm(tempFile, { force: true }).catch(() => {});
  }
};

const main = async () => {
  const dbConnected = await runMongoChecks();
  await runCloudinaryChecks();
  await runDashboardApiChecks(dbConnected);

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  console.log('\n=== INTEGRATION VERIFICATION RESULTS ===');
  console.log(JSON.stringify(results, null, 2));
};

main().catch((err) => {
  console.error('Verification runner crashed:', err.message);
  process.exit(1);
});
