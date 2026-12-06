'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const orders = require('../orders');

const router = express.Router();
router.use(requireAuth);

// GET /orders: the signed-in user's most recent orders.
router.get('/orders', async (req, res) => {
  res.json({ orders: await orders.listOrders(req.db, req.user.id) });
});

// GET /orders/export?page=N: the signed-in user's full order history, 500 per page.
router.get('/orders/export', async (req, res) => {
  const page = Number(req.query.page) || 1;
  res.json({ page, orders: await orders.exportOrders(req.db, req.user.id, page) });
});

module.exports = router;
