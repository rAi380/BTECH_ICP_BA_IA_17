import { Router } from 'express';
import {
  createBuild,
  listMyBuilds,
  getBuild,
  updateBuild,
  duplicateBuild,
  deleteBuild,
} from '../controllers/build.controller.js';
import { resolveBuildPreview } from '../controllers/generate.controller.js';
import { protect } from '../middlewares/auth.js';

const router = Router();

router.use(protect);

router.post('/', createBuild);
router.get('/mine', listMyBuilds);
router.get('/:id', getBuild);
router.patch('/:id', updateBuild);
router.post('/:id/duplicate', duplicateBuild);
router.delete('/:id', deleteBuild);
router.post('/:id/resolve', resolveBuildPreview);

export default router;
