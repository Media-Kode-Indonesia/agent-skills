'use strict';

const COUPONS = {
  SAVE10: { percentOff: 10 },
  SAVE25: { percentOff: 25 },
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function newCart() {
  return {
    items: [{ sku: 'MUG-01', name: 'Stoneware mug', quantity: 2, priceCents: 2500 }],
    subtotalCents: 5000,
    totalCents: 5000,
    coupon: null,
  };
}

function applyCoupon(cart, code) {
  const coupon = COUPONS[code];
  if (!coupon) throw new HttpError(422, `Unknown coupon ${code}`);
  cart.coupon = code;
  cart.totalCents = Math.round(cart.totalCents * (1 - coupon.percentOff / 100));
  return cart;
}

module.exports = { applyCoupon, newCart, HttpError };
