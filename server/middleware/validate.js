import { httpError } from '../utils/httpError.js';

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    try {
      req[source] = schema.parse(req[source]);
      next();
    } catch (error) {
      next(httpError(400, 'Validation failed.', error.issues?.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message
      })) || error.message));
    }
  };
}
