const { ZodError } = require('zod');
const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

function formatZodErrors(err) {
  return err.issues.map((issue) => ({
    field: issue.path.join('.') || 'root',
    message: issue.message,
  }));
}

function formatMongooseValidationErrors(err) {
  return Object.values(err.errors).map((e) => ({
    field: e.path,
    message: e.message,
  }));
}

function mapDuplicateKeyError(err) {
  const keyPattern = err.keyPattern || {};
  const fields = Object.keys(keyPattern);
  const messageText = err.message || '';

  if (
    (keyPattern.room && keyPattern.slots) ||
    keyPattern.slots ||
    messageText.includes('bookings')
  ) {
    return {
      statusCode: 409,
      message: 'Room is already booked for the selected time',
      errors: [{ field: 'slots', message: 'Room is already booked for the selected time' }],
    };
  }

  const field = fields[0] || Object.keys(err.keyValue || {})[0] || 'field';
  return {
    statusCode: 409,
    message: `${field} already exists`,
    errors: [{ field, message: `${field} already exists` }],
  };
}

function errorHandler(err, _req, res, _next) {
  let statusCode = 500;
  let message = 'Internal server error';
  let errors;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    errors = formatZodErrors(err);
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
    errors = [{ field: err.path, message: `Invalid value "${err.value}"` }];
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Validation failed';
    errors = formatMongooseValidationErrors(err);
  } else if (err && err.code === 11000) {
    const mapped = mapDuplicateKeyError(err);
    statusCode = mapped.statusCode;
    message = mapped.message;
    errors = mapped.errors;
  } else if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
    statusCode = 401;
    message = err.name === 'TokenExpiredError' ? 'Token has expired' : 'Invalid token';
  }

  const payload = {
    success: false,
    message,
  };

  if (errors && errors.length > 0) {
    payload.errors = errors;
  }

  if (process.env.NODE_ENV !== 'production' && statusCode === 500) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}

module.exports = errorHandler;
