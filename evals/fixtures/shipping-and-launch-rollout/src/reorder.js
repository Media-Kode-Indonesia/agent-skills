import { isEnabled } from './flags.js';

// POST /orders/:id/reorder: copies a past order's items into the user's cart.
export async function reorder(db, userId, orderId) {
  if (!isEnabled('one-click-reorder', userId)) {
    return { status: 404 };
  }
  const items = await db.orderItems(orderId, userId);
  if (items.length === 0) return { status: 404 };
  await db.addToCart(userId, items);
  return { status: 201, body: { added: items.length } };
}
