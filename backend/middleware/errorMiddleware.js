export const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

export const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message || 'Internal Server Error';

  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 400;
    message = 'Invalid resource ID format';
  }

  if (err.code === 11000) {
    statusCode = 409;
    message = 'Duplicate resource conflict';
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    message = `Uploaded file exceeds maximum allowed size (${process.env.MAX_ZIP_SIZE_MB || 150} MB)`;
  }

  res.status(statusCode).json({
    message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
  });
};
