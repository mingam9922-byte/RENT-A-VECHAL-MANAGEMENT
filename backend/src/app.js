const path = require('path');
const express = require('express');
const cors = require('cors');
const env = require('./config/environment');
const apiRoutes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/error.middleware');

const app = express();

// Enable CORS based on environment configuration
app.use(
  cors({
    origin: env.corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

// Parse incoming JSON and URL-encoded request bodies
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Serve locally uploaded vehicle images statically
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

// Mount API routes
app.use('/api', apiRoutes);

// Handle unmatched routes and centralized errors
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
