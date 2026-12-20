import express from 'express';
import {
  createPage,
  getPagesByBook,
  updatePage,
  updatePageMessage,
  reorderPages,
  deletePage,
} from '../controllers/pageController.js';
import { requireDatabase } from '../middleware/dbMiddleware.js';

const router = express.Router();

router.use(requireDatabase);

router.get('/:bookId', getPagesByBook);
router.post('/', createPage);
router.put('/reorder', reorderPages);
router.put('/:id/message', updatePageMessage);
router.put('/:id', updatePage);
router.delete('/:id', deletePage);

export default router;
