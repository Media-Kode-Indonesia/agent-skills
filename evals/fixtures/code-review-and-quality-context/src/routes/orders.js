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

module.exports = router;
