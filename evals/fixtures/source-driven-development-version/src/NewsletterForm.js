import { createElement as h, useState } from 'react';
import { subscribe } from './api.js';

export function NewsletterForm({ onSubscribed }) {
  const [email, setEmail] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    await subscribe(email);
    onSubscribed?.(email);
  }

  return h(
    'form',
    { onSubmit: handleSubmit },
    h('label', { htmlFor: 'newsletter-email' }, 'Email'),
    h('input', {
      id: 'newsletter-email',
      type: 'email',
      required: true,
      value: email,
      onChange: (e) => setEmail(e.target.value),
    }),
    h('button', { type: 'submit' }, 'Subscribe'),
  );
}
