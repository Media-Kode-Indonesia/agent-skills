'use strict';

const { createApp } = require('./app');
const { createQueue } = require('./queue');
const { sendReceipt } = require('./receipts');

const queue = createQueue();
queue.start(sendReceipt);

const server = createApp({ paymentsUrl: process.env.PAYMENTS_URL || 'http://localhost:4600', queue });
server.listen(Number(process.env.PORT || 4500), () => {
  console.log('[server] listening on', server.address().port);
});
