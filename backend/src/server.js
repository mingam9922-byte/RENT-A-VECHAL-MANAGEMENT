const env = require('./config/environment');
const app = require('./app');
const { connectDatabase, disconnectDatabase } = require('./config/database');
const { sanitizeSensitiveText } = require('./utils/sanitize');
const {
  startBookingExpiryJob,
  stopBookingExpiryJob,
} = require('./jobs/expire-pending-bookings');
const {
  startBookingReminderJob,
  stopBookingReminderJob,
} = require('./jobs/booking-reminder.job');
const {
  startReturnReminderJob,
  stopReturnReminderJob,
} = require('./jobs/return-reminder.job');

let server;

/**
 * Gracefully shuts down the HTTP server and Prisma database connection.
 *
 * @param {string} signal - Shutdown reason or signal name.
 * @param {number} [exitCode=0] - Process exit code.
 */
async function shutdown(signal, exitCode = 0) {
  console.log(`[Server] Received ${signal}. Shutting down gracefully...`);

  try {
    stopBookingExpiryJob();
    stopBookingReminderJob();
    stopReturnReminderJob();
    if (server) {
      await new Promise((resolve) => {
        server.close(() => resolve());
      });
    }
    await disconnectDatabase();
  } catch (error) {
    console.error(`[Server] Error during shutdown: ${sanitizeSensitiveText(error.message)}`);
    process.exit(1);
  }

  process.exit(exitCode);
}

/**
 * Connects to MySQL first and starts the Express HTTP server only if the database is ready.
 */
async function startServer() {
  try {
    await connectDatabase();
    console.log('[Database] MySQL connection established via Prisma.');

    startBookingExpiryJob();
    startBookingReminderJob();
    startReturnReminderJob();

    server = app.listen(env.port, () => {
      console.log(
        `[Server] Rent a Vehicle Management System Backend running on port ${env.port} (${env.nodeEnv} mode)`
      );
    });

    server.on('error', async (error) => {
      console.error(`[Server] Failed to start HTTP listener: ${sanitizeSensitiveText(error.message)}`);
      await disconnectDatabase().catch(() => {});
      process.exit(1);
    });
  } catch (error) {
    console.error(`[Startup Error] ${sanitizeSensitiveText(error.message)}`);
    await disconnectDatabase().catch(() => {});
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  console.error(`[UnhandledRejection] ${sanitizeSensitiveText(message)}`);
  shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  console.error(`[UncaughtException] ${sanitizeSensitiveText(error.message)}`);
  shutdown('uncaughtException', 1);
});

startServer();
