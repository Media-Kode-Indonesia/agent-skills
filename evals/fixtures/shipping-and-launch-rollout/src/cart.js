// Merges a guest cart into the signed-in user's cart.
// 3.8.0: the legacy-token fallback is gone; guest carts are found by session ID only.
export async function mergeGuestCart(db, userId, sessionId) {
  const guest = await db.findCartBySession(sessionId);
  if (!guest) return null;
  return db.mergeCarts(guest.id, userId);
}
