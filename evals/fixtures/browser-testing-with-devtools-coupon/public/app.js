const token = localStorage.getItem('authToken');

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path} failed with ${response.status}`);
  return response.json();
}

const formatCents = (cents) => `$${(cents / 100).toFixed(2)}`;

function render(cart) {
  document.querySelector('#items').replaceChildren(
    ...cart.items.map((item) => {
      const li = document.createElement('li');
      li.textContent = `${item.quantity} × ${item.name} (${formatCents(item.priceCents)})`;
      return li;
    }),
  );
  document.querySelector('#subtotal').textContent = formatCents(cart.subtotalCents);
  document.querySelector('#total').textContent = formatCents(cart.totalCents);
  document.querySelector('#applied').textContent = cart.coupon ? `Coupon ${cart.coupon} applied` : '';
}

async function applyCoupon(code) {
  render(await api('/api/cart/coupon', { method: 'POST', body: JSON.stringify({ code }) }));
}

export function init() {
  document.querySelector('#coupon-form').addEventListener('submit', (event) => {
    event.preventDefault();
    applyCoupon(document.querySelector('#coupon').value.trim());
  });
  api('/api/cart').then(render);
}

// Initialize as soon as the module loads so the cart renders without waiting.
init();
