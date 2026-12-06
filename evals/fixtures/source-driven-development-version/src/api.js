// POST /api/subscribe. Resolves on success; rejects with the server's message.
export async function subscribe(email, fetchImpl = globalThis.fetch) {
  const res = await fetchImpl('/api/subscribe', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? 'Subscription failed');
  }
}
