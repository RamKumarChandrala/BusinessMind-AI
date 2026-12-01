export const notFound = (req, res) => res.status(404).json({ success: false, error: { message: `Route not found: ${req.method} ${req.originalUrl}` } });
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Server error';
  if (err.name === 'ValidationError') { status = 400; message = Object.values(err.errors).map((e) => e.message).join('; '); }
  if (err.code === 11000) { status = 409; message = 'A record with these details already exists'; }
  if (err.name === 'CastError') { status = 400; message = 'Invalid value supplied'; }
  if (status >= 500) console.error(err);
  res.status(status).json({ success: false, error: { message, code: typeof err.code === 'string' ? err.code : undefined } });
};
