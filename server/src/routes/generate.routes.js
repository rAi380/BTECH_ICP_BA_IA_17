import { Router } from 'express';
import { resolveBuildPreview, generateProject } from '../controllers/generate.controller.js';
import { protect } from '../middlewares/auth.js';

const router = Router();

// Public dry-run preview so the wizard can show live fileTree & envKeys before login if needed.
router.post('/resolve', resolveBuildPreview);
router.post('/generate', protect, generateProject);

export default router;
