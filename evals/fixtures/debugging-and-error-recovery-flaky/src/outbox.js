'use strict';

// Queues messages and delivers them in the background.
class Outbox {
  constructor(transport) {
    this.transport = transport;
    this.pending = [];
    this.delivered = [];
  }

  enqueue(message) {
    this.pending.push(message);
    // Delivery is asynchronous: the transport's latency varies.
    this.transport.send(message).then(() => {
      this.pending = this.pending.filter((m) => m !== message);
      this.delivered.push(message);
    });
  }
}

module.exports = { Outbox };
