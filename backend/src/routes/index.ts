import express from 'express';
import authRoutes from './auth.js';
import customersRoutes from './customers.js';
import estimatesRoutes from './estimates.js';

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/customers', customersRoutes);
router.use('/estimates', estimatesRoutes);

export default router;
