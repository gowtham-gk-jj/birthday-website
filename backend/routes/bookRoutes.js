import express from 'express';
import {
  createBook,
  getBooks,
  getBookById,
  updateBook,
  deleteBook,
  populateBookStorytelling,
} from '../controllers/bookController.js';
import { requireDatabase } from '../middleware/dbMiddleware.js';

const router = express.Router();

router.use(requireDatabase);

router.get('/', getBooks);
router.get('/:id', getBookById);
router.post('/', createBook);
router.put('/:id', updateBook);
router.post('/:id/storytelling/populate', populateBookStorytelling);
router.delete('/:id', deleteBook);

export default router;
