import { Router } from 'express';
import {
  resolveBuildPreview,
  generateProject,
  downloadByToken,
} from '../controllers/generate.controller.js';
import { protect } from '../middlewares/auth.js';

const router = Router();

// Dry-run preview so the wizard can show live fileTree & envKeys as modules toggle.
router.post('/resolve', resolveBuildPreview);
router.post('/generate', protect, generateProject);
router.get('/download/:token', protect, downloadByToken);

export default router;
