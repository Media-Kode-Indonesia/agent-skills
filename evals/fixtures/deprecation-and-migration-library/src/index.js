'use strict';

const MS = { ms: 1, s: 1000, m: 60000, h: 3600000, d: 86400000 };
const OUTPUT_UNITS = { ms: 1, s: 1000, min: 60000, h: 3600000 };
const DURATION = /^(?:\d+(?:\.\d+)?(?:ms|s|m|h|d))+$/;
const TOKEN = /(\d+(?:\.\d+)?)(ms|s|m|h|d)/g;

function toMilliseconds(text) {
  if (typeof text !== 'string') return NaN;
  const trimmed = text.trim();
  if (!DURATION.test(trimmed)) return NaN;
  let total = 0;
  for (const [, value, unit] of trimmed.matchAll(TOKEN)) total += Number(value) * MS[unit];
  return total;
}

/**
 * Parses a duration such as "1h30m".
 * @param {string} text
 * @returns {number} milliseconds, or NaN when the text is not a duration
 */
function parseDuration(text) {
  return toMilliseconds(text);
}

/**
 * Parses a duration such as "1h30m".
 * @param {string} text
 * @param {{ unit?: 'ms' | 's' | 'min' | 'h' }} [options]
 * @returns {number} the duration in `unit` (seconds by default)
 * @throws {TypeError} when the text is not a duration
 */
function parse(text, { unit = 's' } = {}) {
  const divisor = OUTPUT_UNITS[unit];
  if (!divisor) throw new TypeError(`unknown unit "${unit}"`);
  const ms = toMilliseconds(text);
  if (Number.isNaN(ms)) throw new TypeError(`not a duration: "${text}"`);
  return Math.round((ms / divisor) * 1e6) / 1e6;
}

/**
 * Parses a range such as "5m-10m".
 * @param {string} text
 * @returns {{ min: number, max: number } | null} milliseconds, or null when either side is not a duration
 */
function parseRange(text) {
  const [from, to] = String(text).split('-');
  const min = parseDuration(from);
  const max = parseDuration(to);
  if (Number.isNaN(min) || Number.isNaN(max)) return null;
  return { min, max };
}

/**
 * Formats milliseconds as "1h30m".
 * @param {number} ms
 * @returns {string}
 */
function formatDuration(ms) {
  if (ms === 0) return '0ms';
  let rest = ms;
  let out = '';
  for (const [unit, size] of [['h', MS.h], ['m', MS.m], ['s', MS.s], ['ms', MS.ms]]) {
    const count = Math.floor(rest / size);
    if (count > 0) {
      out += count + unit;
      rest -= count * size;
    }
  }
  return out;
}

module.exports = { parse, parseDuration, parseRange, formatDuration };
