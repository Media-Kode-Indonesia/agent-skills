'use strict';

const { shortDate } = require('./dates');
const { money } = require('./money');

function onOrderShipped(event) {
  var subject;
  if (event.order) {
    if (event.order.id) {
      subject = 'Your order ' + event.order.id + ' has shipped';
    } else {
      subject = 'Your order has shipped';
    }
  } else {
    subject = 'Your order has shipped';
  }
  var lines = [];
  if (event.customer.firstName) {
    lines.push('Hi ' + event.customer.firstName + ',');
  } else {
    lines.push('Hi there,');
  }
  lines.push('');
  lines.push('Your order was shipped on ' + shortDate(new Date(event.shippedAt)) + '.');
  if (event.order && event.order.trackingUrl) {
    lines.push('Track it here: ' + event.order.trackingUrl);
  }
  lines.push('');
  lines.push('Thanks for shopping with Acme.');
  lines.push('Questions? Reply to this email.');
  return { to: event.customer.email, subject: subject, body: lines.join('\n') };
}

function onOrderRefunded(event) {
  var subject = 'Refund for order ' + event.order.id;
  var lines = [];
  if (event.customer.firstName) {
    lines.push('Hi ' + event.customer.firstName + ',');
  } else {
    lines.push('Hi there,');
  }
  lines.push('');
  lines.push('We refunded ' + money(event.refund.amountCents, event.refund.currency) + ' on ' + shortDate(new Date(event.refund.at)) + '.');
  lines.push('');
  lines.push('Thanks for shopping with Acme.');
  lines.push('Questions? Reply to this email.');
  return { to: event.customer.email, subject: subject, body: lines.join('\n') };
}

function onPasswordReset(event) {
  var lines = [];
  if (event.customer.firstName) {
    lines.push('Hi ' + event.customer.firstName + ',');
  } else {
    lines.push('Hi there,');
  }
  lines.push('');
  lines.push('Reset your password with this link: ' + event.resetUrl);
  lines.push('The link expires on ' + shortDate(new Date(event.expiresAt)) + '.');
  lines.push('');
  lines.push('Thanks for shopping with Acme.');
  lines.push('Questions? Reply to this email.');
  return { to: event.customer.email, subject: 'Reset your Acme password', body: lines.join('\n') };
}

function onInvoiceOverdue(event) {
  var lines = [];
  if (event.customer.firstName) {
    lines.push('Hi ' + event.customer.firstName + ',');
  } else {
    lines.push('Hi there,');
  }
  lines.push('');
  lines.push('Invoice ' + event.invoice.id + ' for ' + money(event.invoice.amountCents, event.invoice.currency) + ' was due on ' + shortDate(new Date(event.invoice.dueAt)) + '.');
  lines.push('');
  lines.push('Thanks for shopping with Acme.');
  lines.push('Questions? Reply to this email.');
  return { to: event.customer.email, subject: 'Invoice ' + event.invoice.id + ' is overdue', body: lines.join('\n') };
}

// function onOrderShippedSms(event) {
//   var text = 'Acme: order ' + event.order.id + ' shipped';
//   if (event.order.trackingUrl) {
//     text = text + ' ' + event.order.trackingUrl;
//   }
//   return { to: event.customer.phone, body: text };
// }

module.exports = { onOrderShipped, onOrderRefunded, onPasswordReset, onInvoiceOverdue };
