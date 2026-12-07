const cron = require('node-cron');
const env = require('../config/environment');
const reminderService = require('../services/reminder.service');
const { sanitizeSensitiveText } = require('../utils/sanitize');

let cronTask = null;
let isRunning = false;

function startBookingReminderJob() {
  if (cronTask || env.isTest) {
    return;
  }

  cronTask = cron.schedule(
    env.operations.reminderCronSchedule,
    async () => {
      if (isRunning) return;
      isRunning = true;
      try {
        await reminderService.dispatchPickupReminders(new Date());
      } catch (error) {
        console.error(`[BookingReminderJob] Error: ${sanitizeSensitiveText(error.message)}`);
      } finally {
        isRunning = false;
      }
    },
    { scheduled: true, timezone: env.shopTimezone }
  );
}

function stopBookingReminderJob() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
}

module.exports = {
  startBookingReminderJob,
  stopBookingReminderJob,
};
