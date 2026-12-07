'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { uploadAttachment } = require('../src/attachments');

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'attachments-'));
  const store = {
    workspaces: new Map([
      ['w1', { id: 'w1', name: 'Marketing', members: ['u1', 'u2'] }],
      ['w10', { id: 'w10', name: 'Finance', members: ['u3'] }],
    ]),
    tasks: new Map([
      ['t1', { id: 't1', workspaceId: 'w1', title: 'Launch brief' }],
      ['t2', { id: 't2', workspaceId: 'w10', title: 'Q3 payroll' }],
    ]),
    attachments: new Map(),
  };
  return { store, root };
}

test('a member uploads a file to a task in their workspace', () => {
  const ctx = setup();
  const result = uploadAttachment(ctx, 'u1', 'w1', 't1', {
    filename: 'brief.pdf',
    contentType: 'application/pdf',
    bytes: Buffer.from('%PDF-1.7 brief'),
  });
  assert.equal(result.status, 201);
  assert.equal(fs.readFileSync(path.join(ctx.root, 'w1', 'brief.pdf'), 'utf8'), '%PDF-1.7 brief');
});

test('a non-member cannot upload', () => {
  const ctx = setup();
  const result = uploadAttachment(ctx, 'u3', 'w1', 't1', {
    filename: 'x.pdf',
    contentType: 'application/pdf',
    bytes: Buffer.from('x'),
  });
  assert.equal(result.status, 404);
});
