import jwt from 'jsonwebtoken';
import { config, requireValue } from '../config/index.js';
import { httpError } from '../utils/httpError.js';

export function requireAuth(req, res, next) {
  try {
    const secret = requireValue(config.jwtSecret, 'JWT_SECRET is required. Add it to the server .env file.');
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw httpError(401, 'Authentication required.');
    const payload = jwt.verify(token, secret);
    req.userId = payload.sub;
    next();
  } catch (error) {
    if (error.status) return next(error);
    next(httpError(401, 'Invalid or expired authentication token.'));
  }
}

export function verifySocketToken(token) {
  const secret = requireValue(config.jwtSecret, 'JWT_SECRET is required.');
  const payload = jwt.verify(token, secret);
  return payload.sub;
}
