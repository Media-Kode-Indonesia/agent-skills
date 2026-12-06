import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { NewsletterForm } from '../src/NewsletterForm.js';
import { subscribe } from '../src/api.js';

test('renders a labelled email field and a submit button', () => {
  const html = renderToString(h(NewsletterForm));
  assert.match(html, /<label for="newsletter-email">Email<\/label>/);
  assert.match(html, /<button type="submit">Subscribe<\/button>/);
});

test('subscribe rejects with the server message', async () => {
  const fakeFetch = async () => ({ ok: false, json: async () => ({ error: { message: 'Email already subscribed' } }) });
  await assert.rejects(subscribe('a@example.com', fakeFetch), /Email already subscribed/);
});
