import express, { Router } from 'express';
import { supabaseClient } from '../config/supabase.js';
import logger from '../config/logger.js';

const router = Router();

// Signup
router.post('/signup', async (req, res, next) => {
  try {
    const { email, password, companyName } = req.body;

    // Validate input
    if (!email || !password || !companyName) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const result = await supabaseClient.call('auth-signup', {
      email,
      password,
      companyName,
    });

    logger.info(`Company signed up: ${email}`);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

// Login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Missing email or password' });
    }

    const result = await supabaseClient.call('auth-login', {
      email,
      password,
    });

    logger.info(`Company logged in: ${email}`);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default router;
