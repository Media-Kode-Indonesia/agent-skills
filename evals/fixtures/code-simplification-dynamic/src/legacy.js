'use strict';

const { shortDate } = require('./dates');

// Weekly digest, sent before notifications went out one event at a time.
function buildDigest(events) {
  const lines = [];
  for (let i = 0; i < events.length; i++) {
    lines.push('- ' + events[i].type + ' on ' + shortDate(new Date(events[i].at)));
  }
  return { subject: 'Your weekly summary', body: lines.join('\n') };
}

module.exports = { buildDigest };
