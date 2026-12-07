'use strict';

const { MONTHS } = require('./dates');

function formatAmount(cents, currency) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const fraction = abs % 100;
  return sign + whole + '.' + (fraction < 10 ? '0' + fraction : '' + fraction) + ' ' + currency;
}

function dayLabel(date) {
  const day = date.getDate();
  const month = MONTHS[date.getMonth()];
  const year = date.getFullYear();
  return day + ' ' + month + ' ' + year;
}

module.exports = { formatAmount, dayLabel };
