'use strict';

const util = require('node:util');
const events = require('../config/events.json');
const handlers = require('./handlers');

function handlerName(type) {
  return 'on' + type.split('_').map((word) => word[0].toUpperCase() + word.slice(1)).join('');
}

async function dispatch(event, transport) {
  if (!events.includes(event.type)) {
    throw new Error(`unknown event type: ${event.type}`);
  }
  const handler = handlers[handlerName(event.type)];
  if (!handler) {
    throw new Error(`no handler for ${event.type}`);
  }
  const message = handler(event);
  await transport.send(message);
  return message;
}

module.exports = { dispatch };
