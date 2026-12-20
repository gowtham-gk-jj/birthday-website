import express from 'express';
import {
  uploadZipImages,
  getImagesByBook,
  updateImageAssignment,
  deleteImage,
  previewOrganizedPages,
  generateBookPages,
  resolveDuplicateMatch,
  getBookProcessingReport,
} from '../controllers/imageController.js';
import { requireDatabase } from '../middleware/dbMiddleware.js';
import { uploadZipMiddleware } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.use(requireDatabase);

router.post('/upload-zip', uploadZipMiddleware.single('zipFile'), uploadZipImages);
router.get('/:bookId/report', getBookProcessingReport);
router.post('/:bookId/organize', previewOrganizedPages);
router.post('/:bookId/generate-pages', generateBookPages);
router.post('/:bookId/resolve-duplicate', resolveDuplicateMatch);
router.get('/:bookId', getImagesByBook);
router.put('/:id', updateImageAssignment);
router.delete('/:id', deleteImage);

export default router;
