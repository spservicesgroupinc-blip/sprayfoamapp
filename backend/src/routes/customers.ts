import express from 'express';
import { AuthRequest, authMiddleware } from '../middleware/index.js';
import { supabaseClient } from '../config/supabase.js';
import logger from '../config/logger.js';

const router = express.Router();

// Apply auth middleware to all routes
router.use(authMiddleware);

// List customers
router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const result = await supabaseClient.call('api-customers', {});
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Create customer
router.post('/', async (req: AuthRequest, res, next) => {
  try {
    const { name, email, phone, address, city, state, zip, status, notes } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Customer name is required' });
    }

    const result = await supabaseClient.call('api-customers', {
      name,
      email,
      phone,
      address,
      city,
      state,
      zip,
      status: status || 'Active',
      notes,
    });

    logger.info(`Customer created by ${req.user?.email}: ${name}`);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

// Update customer
router.put('/:id', async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    const result = await supabaseClient.call('api-customers', req.body);
    logger.info(`Customer updated by ${req.user?.email}: ${id}`);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Delete customer
router.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    await supabaseClient.call('api-customers', {});
    logger.info(`Customer deleted by ${req.user?.email}: ${id}`);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;
