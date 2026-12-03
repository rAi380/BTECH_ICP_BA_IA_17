// Validates (and replaces) req[source] with the parsed zod result. Errors reach errorHandler.
export const validate =
  (schema, source = 'body') =>
  (req, res, next) => {
    req[source] = schema.parse(req[source]);
    next();
  };