// GET /healthz
export async function healthz(db) {
  await db.query('SELECT 1');
  return { status: 200, body: { ok: true } };
}
