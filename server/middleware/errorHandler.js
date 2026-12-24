import { HttpError } from '../utils/httpError.js';

export function notFound(req, res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error.status || 500;
  let message = error.message || 'Internal server error.';
  let details = error.details;

  if (error.name === 'CastError') {
    status = 400;
    message = 'Invalid resource identifier.';
  }
  if (error.code === 11000) {
    status = 409;
    message = 'A record with these unique values already exists.';
  }
  if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
    status = 401;
    message = 'Invalid or expired authentication token.';
  }
  if (status >= 500 && !details) {
    message = process.env.NODE_ENV === 'production' ? 'Internal server error.' : error.message;
  }

  if (status >= 500) console.error(error);
  res.status(status).json({ error: message, details });
}
