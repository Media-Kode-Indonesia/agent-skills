export function toCsvRow(order) {
  if (typeof order.totalCents !== 'number') {
    throw new Error(`order ${order.id} has no total`);
  }
  const amount = (order.totalCents / 100).toFixed(2);
  return [order.id, order.customer, amount, order.paidAt].join(',');
}
