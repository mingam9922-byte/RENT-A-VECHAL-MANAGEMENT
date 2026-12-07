const express = require('express');
const AppError = require('../utils/appError');

const rawBodyParser = express.raw({
  type: ['application/json', 'application/*+json'],
  limit: '1mb',
});

/**
 * Captures the exact raw request bytes for payment gateway webhook HMAC signature verification.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function captureWebhookRawBody(req, res, next) {
  rawBodyParser(req, res, (err) => {
    if (err) {
      return next(new AppError('Invalid webhook payload body', 400));
    }

    if (Buffer.isBuffer(req.body)) {
      req.rawBody = req.body;
    } else if (typeof req.body === 'string') {
      req.rawBody = Buffer.from(req.body, 'utf8');
    } else {
      req.rawBody = Buffer.alloc(0);
    }

    return next();
  });
}

module.exports = {
  captureWebhookRawBody,
};
