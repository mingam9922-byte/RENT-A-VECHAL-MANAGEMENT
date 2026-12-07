const env = require('../config/environment');
const { prisma } = require('../config/database');
const { formatUtcToShopLocal } = require('../utils/datetime');
const notificationService = require('./notification.service');
const returnService = require('./return.service');

/**
 * Dispatches pickup reminders for CONFIRMED & PAID bookings approaching pickupDateTime.
 * Cancelled, expired, and unpaid bookings are strictly excluded.
 * Uses unique reminderKey values to prevent duplicate reminders.
 */
async function dispatchPickupReminders(now = new Date()) {
  const windowEnd = new Date(
    now.getTime() + env.operations.pickupReminderMinutesBefore * 60 * 1000
  );

  const upcomingPickups = await prisma.booking.findMany({
    where: {
      bookingStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
      pickupDateTime: {
        gte: now,
        lte: windowEnd,
      },
    },
    include: {
      vehicle: { select: { vehicleName: true, registrationNumber: true } },
    },
  });

  let createdCount = 0;

  for (const booking of upcomingPickups) {
    const localPickup = formatUtcToShopLocal(booking.pickupDateTime);
    const vehicleLabel = booking.vehicle
      ? `${booking.vehicle.vehicleName} (${booking.vehicle.registrationNumber})`
      : `Vehicle #${booking.vehicleId}`;

    const custRes = await notificationService.createNotification({
      recipientId: booking.customerId,
      recipientRole: 'CUSTOMER',
      title: 'Upcoming Vehicle Pickup Reminder',
      message: `Reminder: Your booking ${booking.bookingNumber} for ${vehicleLabel} is scheduled for pickup at ${localPickup} (${env.shopTimezone}).`,
      notificationType: 'PICKUP_REMINDER',
      relatedBookingId: booking.id,
      reminderKey: `PICKUP_REMINDER:CUSTOMER:${booking.id}`,
    });
    if (custRes.created) createdCount += 1;

    const shopCreated = await notificationService.notifyRoleUsers('SHOPKEEPER', {
      title: 'Upcoming Customer Pickup',
      message: `Booking ${booking.bookingNumber} (${vehicleLabel}) is scheduled for pickup at ${localPickup}.`,
      notificationType: 'PICKUP_REMINDER',
      relatedBookingId: booking.id,
      reminderKeyPrefix: `PICKUP_REMINDER:SHOPKEEPER:${booking.id}`,
    });
    createdCount += shopCreated.length;
  }

  return { checkedBookings: upcomingPickups.length, remindersCreated: createdCount };
}

/**
 * Dispatches upcoming return reminders and post-grace-period late return alerts
 * for ACTIVE bookings. Prevents duplicates via unique reminderKey.
 */
async function dispatchReturnAndLateReminders(now = new Date()) {
  const returnWindowEnd = new Date(
    now.getTime() + env.operations.returnReminderMinutesBefore * 60 * 1000
  );
  const { graceMinutes } = await returnService.getLateReturnSettings(prisma);

  const activeBookings = await prisma.booking.findMany({
    where: {
      bookingStatus: 'ACTIVE',
    },
    include: {
      vehicle: { select: { vehicleName: true, registrationNumber: true } },
    },
  });

  let returnRemindersCreated = 0;
  let lateAlertsCreated = 0;

  for (const booking of activeBookings) {
    const returnTime = new Date(booking.returnDateTime);
    const localReturn = formatUtcToShopLocal(returnTime);
    const vehicleLabel = booking.vehicle
      ? `${booking.vehicle.vehicleName} (${booking.vehicle.registrationNumber})`
      : `Vehicle #${booking.vehicleId}`;

    if (returnTime >= now && returnTime <= returnWindowEnd) {
      const custRes = await notificationService.createNotification({
        recipientId: booking.customerId,
        recipientRole: 'CUSTOMER',
        title: 'Upcoming Vehicle Return Reminder',
        message: `Reminder: Please return ${vehicleLabel} for booking ${booking.bookingNumber} by ${localReturn} (${env.shopTimezone}).`,
        notificationType: 'RETURN_REMINDER',
        relatedBookingId: booking.id,
        reminderKey: `RETURN_REMINDER:CUSTOMER:${booking.id}`,
      });
      if (custRes.created) returnRemindersCreated += 1;

      const shopCreated = await notificationService.notifyRoleUsers('SHOPKEEPER', {
        title: 'Upcoming Vehicle Return',
        message: `Booking ${booking.bookingNumber} (${vehicleLabel}) is due for return at ${localReturn}.`,
        notificationType: 'RETURN_REMINDER',
        relatedBookingId: booking.id,
        reminderKeyPrefix: `RETURN_REMINDER:SHOPKEEPER:${booking.id}`,
      });
      returnRemindersCreated += shopCreated.length;
    }

    const graceEnd = new Date(returnTime.getTime() + graceMinutes * 60 * 1000);
    if (now > graceEnd) {
      const custLate = await notificationService.createNotification({
        recipientId: booking.customerId,
        recipientRole: 'CUSTOMER',
        title: 'Late Vehicle Return Alert',
        message: `Your rental ${booking.bookingNumber} (${vehicleLabel}) is past its scheduled return time (${localReturn}) and grace period. Additional late return fees may apply.`,
        notificationType: 'LATE_RETURN',
        relatedBookingId: booking.id,
        reminderKey: `LATE_RETURN:CUSTOMER:${booking.id}`,
      });
      if (custLate.created) lateAlertsCreated += 1;

      const shopLate = await notificationService.notifyRoleUsers('SHOPKEEPER', {
        title: 'Late Vehicle Return Alert',
        message: `Booking ${booking.bookingNumber} (${vehicleLabel}) is overdue past ${localReturn} + ${graceMinutes}m grace period.`,
        notificationType: 'LATE_RETURN',
        relatedBookingId: booking.id,
        reminderKeyPrefix: `LATE_RETURN:SHOPKEEPER:${booking.id}`,
      });
      lateAlertsCreated += shopLate.length;

      const adminLate = await notificationService.notifyRoleUsers('ADMIN', {
        title: 'Admin Late Return Alert',
        message: `Booking ${booking.bookingNumber} (${vehicleLabel}) is overdue past scheduled return ${localReturn}.`,
        notificationType: 'LATE_RETURN',
        relatedBookingId: booking.id,
        reminderKeyPrefix: `LATE_RETURN:ADMIN:${booking.id}`,
      });
      lateAlertsCreated += adminLate.length;
    }
  }

  return {
    checkedActiveBookings: activeBookings.length,
    returnRemindersCreated,
    lateAlertsCreated,
  };
}

module.exports = {
  dispatchPickupReminders,
  dispatchReturnAndLateReminders,
};
