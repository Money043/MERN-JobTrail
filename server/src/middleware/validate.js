import ApiError from '../utils/ApiError.js';

/**
 * Validates one part of the request ('body', 'query' or 'params') with a Zod
 * schema. The parsed (trimmed, coerced) result is stored on req.valid so
 * controllers never touch unvalidated input. In Express 5 req.query is
 * read-only, which is another reason not to overwrite it in place.
 */
export default function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(ApiError.badRequest('Validation failed', details));
    }
    req.valid = { ...req.valid, [source]: result.data };
    return next();
  };
}
