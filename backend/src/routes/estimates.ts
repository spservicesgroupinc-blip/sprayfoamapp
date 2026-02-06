import express from 'express';
import { AuthRequest, authMiddleware } from '../middleware/index.js';
import { supabaseClient } from '../config/supabase.js';
import logger from '../config/logger.js';

const router = express.Router();

// Apply auth middleware to all routes
router.use(authMiddleware);

// List estimates
router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const result = await supabaseClient.call('api-estimates', {});
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Create estimate
router.post('/', async (req: AuthRequest, res, next) => {
  try {
    const { customerId, estimateNumber, totalValue, ...data } = req.body;

    const result = await supabaseClient.call('api-estimates', {
      customer_id: customerId,
      estimate_number: estimateNumber,
      total_value: totalValue,
      data,
    });

    logger.info(`Estimate created by ${req.user?.email}: ${estimateNumber}`);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

// Update estimate
router.put('/:id', async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    const result = await supabaseClient.call('api-estimates', req.body);
    logger.info(`Estimate updated by ${req.user?.email}: ${id}`);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Mark as paid
router.post('/:id/mark-paid', async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    const result = await supabaseClient.call('api-estimates', {
      id,
      status: 'Paid',
    });
    logger.info(`Estimate marked as paid by ${req.user?.email}: ${id}`);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
