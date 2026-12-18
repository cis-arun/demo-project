export function validate(schemas) {
  return (req, _res, next) => {
    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part]);
      if (!result.success) {
        const error = new Error('Request validation failed');
        error.status = 400;
        error.details = result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }));
        return next(error);
      }
      req[part] = result.data;
    }
    next();
  };
}
