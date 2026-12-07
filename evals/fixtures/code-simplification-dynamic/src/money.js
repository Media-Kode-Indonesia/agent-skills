'use strict';

function money(cents, currency) {
  var sign = '';
  if (cents < 0) {
    sign = '-';
  }
  var abs = Math.abs(cents);
  var whole = Math.floor(abs / 100);
  var fraction = abs % 100;
  var fractionText;
  if (fraction < 10) {
    fractionText = '0' + fraction;
  } else {
    fractionText = '' + fraction;
  }
  return sign + whole + '.' + fractionText + ' ' + currency;
}

module.exports = { money };
