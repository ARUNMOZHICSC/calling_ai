import { httpError } from './httpError.js';

export function normalizeIndianPhone(value) {
  const digits = String(value || '').replace(/[\s()-]/g, '');
  const match = digits.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
  if (!match) {
    throw httpError(400, 'Enter a valid 10-digit Indian mobile number.');
  }
  return `+91${match[1]}`;
}

export function toExotelMobile(value) {
  const normalized = normalizeIndianPhone(value);
  return `0${normalized.slice(3)}`;
}
