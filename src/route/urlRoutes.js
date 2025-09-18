import express from 'express';
import { createShortUrl, redirectToUrl } from '../controller/urlController.js';
import { getUrlStatistics } from '../controller/statsController.js';

const router = express.Router();

router.post('/shorturls', createShortUrl);
router.get('/shorturls/:shortcode', getUrlStatistics);
router.get('/:shortcode', redirectToUrl);

export default router;
