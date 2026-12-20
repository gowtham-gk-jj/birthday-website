import fs from 'fs';
import os from 'os';
import path from 'path';
import multer from 'multer';

const tempUploadDir = path.join(os.tmpdir(), 'birthday-comic-uploads');
if (!fs.existsSync(tempUploadDir)) {
  fs.mkdirSync(tempUploadDir, { recursive: true });
}

const maxZipSizeMB = Number(process.env.MAX_ZIP_SIZE_MB || 512);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, tempUploadDir);
  },
  filename: (req, file, cb) => {
    const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}.zip`;
    cb(null, safeName);
  },
});

const zipFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedMimes = [
    'application/zip',
    'application/x-zip-compressed',
    'multipart/x-zip',
    'application/octet-stream',
  ];

  if (ext !== '.zip' || !allowedMimes.includes(file.mimetype)) {
    return cb(new Error('Only valid .zip archives are accepted'), false);
  }
  cb(null, true);
};

export const uploadZipMiddleware = multer({
  storage,
  fileFilter: zipFileFilter,
  limits: {
    fileSize: maxZipSizeMB * 1024 * 1024,
    files: 1,
  },
});
