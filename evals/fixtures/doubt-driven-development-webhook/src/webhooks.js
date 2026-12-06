// payment.succeeded: credit the account once per event.
export async function handlePaymentSucceeded(db, event) {
  if (await db.findEvent(event.id)) {
    return { status: 200, duplicate: true };
  }
  await db.creditAccount(event.data.accountId, event.data.amount);
  await db.recordEvent(event.id);
  return { status: 200 };
}
