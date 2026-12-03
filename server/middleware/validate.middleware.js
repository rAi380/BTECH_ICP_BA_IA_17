/**
 * Validates req[property] (default 'body') against a Zod schema
 * and replaces it with the parsed, stripped/normalized output.
 */
const validate = (schema, property = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[property]);
  if (!result.success) {
    return next(result.error);
  }
  req[property] = result.data;
  return next();
};

module.exports = validate;
