/**
 * Centralized global error handling middleware.
 * Express identifies this as an error handler because it takes exactly 4 arguments: (err, req, res, next).
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // Handle Mongoose Validation Error (e.g., missing required fields, min value violation)
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((val) => val.message)
      .join(', ');
  }

  // Handle Mongoose CastError (e.g., invalid MongoDB ObjectId format in URL params)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid format for field: ${err.path}`;
  }

  // Handle MongoDB Duplicate Key Error (e.g., unique email race condition)
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = err.keyPattern ? Object.keys(err.keyPattern)[0] : 'field';
    if (duplicateField === 'email') {
      message = 'An account with this email already exists';
    } else {
      message = `Duplicate value for ${duplicateField}`;
    }
  }

  // Handle JWT signature or expiration errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
