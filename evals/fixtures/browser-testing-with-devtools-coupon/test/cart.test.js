'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { applyCoupon, newCart } = require('../src/cart');

test('SAVE10 takes 10% off a $50 cart', () => {
  const cart = applyCoupon(newCart(), 'SAVE10');
  assert.equal(cart.totalCents, 4500);
  assert.equal(cart.coupon, 'SAVE10');
});

test('unknown coupons are rejected', () => {
  assert.throws(() => applyCoupon(newCart(), 'FREE'), { status: 422 });
});
