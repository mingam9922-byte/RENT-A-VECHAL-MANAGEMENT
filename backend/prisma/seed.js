/**
 * Database seed & demo reset script for single-shop Rent a Vehicle Management System.
 *
 * Security:
 * - Production ADMIN/SHOPKEEPER credentials (SEED_ADMIN_*, SEED_SHOPKEEPER_*) are read strictly
 *   from environment variables and never hardcoded.
 * - Isolated evaluation demo accounts (isDemo: true) use synthetic names/emails. Demo passwords
 *   are read from DEMO_*_PASSWORD env vars when provided, or a runtime random token (not a
 *   hardcoded password) so demo access is usable via POST /api/auth/demo-login when
 *   DEMO_LOGIN_ENABLED=true without exposing privileged credentials in source code.
 * - Keeps ONLY the 6 agreed Indian two-wheeler models (Royal Enfield, Bajaj, Hero, TVS, Honda).
 *   Zero cars, zero Chinese brands, and removes earlier unapproved Suzuki/Yamaha/Ather/Ola seeds.
 *
 * Usage:
 *   npm run prisma:seed
 *   npm run prisma:seed:reset-demo
 */

const crypto = require('crypto');
const bcrypt = require('bcrypt');
const env = require('../src/config/environment');
const { prisma, connectDatabase, disconnectDatabase } = require('../src/config/database');

const UNAPPROVED_DEMO_REGS = ['MH12DEMO03', 'MH12DEMO04', 'MH12DEMO05', 'MH12DEMO08'];

const AGREED_VEHICLES = [
  {
    vehicleName: 'Royal Enfield Classic 350',
    brand: 'Royal Enfield',
    model: 'Classic 350',
    registrationNumber: 'MH12AGREE01',
    vehicleType: 'BIKE',
    fuelType: 'PETROL',
    engineCapacity: '349 cc',
    manufacturingYear: 2024,
    color: 'Halcyon Black',
    description: 'Iconic 349cc single-cylinder Indian cruiser motorcycle built for relaxed city and highway rides.',
    rentalPrice: '1100.00',
    rentalDuration: 'DAILY',
    securityDeposit: '1000.00',
    image: '/images/vehicles/royal-enfield-classic-350.jpg',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'Bajaj Pulsar 150',
    brand: 'Bajaj',
    model: 'Pulsar 150',
    registrationNumber: 'MH12AGREE02',
    vehicleType: 'BIKE',
    fuelType: 'PETROL',
    engineCapacity: '149.5 cc',
    manufacturingYear: 2023,
    color: 'Wine Red',
    description: 'Dependable 150cc Indian street commuter motorcycle with balanced pickup and mileage.',
    rentalPrice: '650.00',
    rentalDuration: 'DAILY',
    securityDeposit: '1000.00',
    image: '/images/vehicles/bajaj-pulsar-150.jpg',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'Hero Splendor Plus',
    brand: 'Hero',
    model: 'Splendor Plus',
    registrationNumber: 'MH12AGREE03',
    vehicleType: 'BIKE',
    fuelType: 'PETROL',
    engineCapacity: '97.2 cc',
    manufacturingYear: 2024,
    color: 'Black & Silver',
    description: 'Lightweight, fuel-efficient 97cc daily commuter motorcycle ideal for campus and city errands.',
    rentalPrice: '450.00',
    rentalDuration: 'DAILY',
    securityDeposit: '1000.00',
    image: '/images/vehicles/hero-splendor-plus.jpg',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'TVS Apache RTR 160',
    brand: 'TVS',
    model: 'Apache RTR 160',
    registrationNumber: 'MH12AGREE04',
    vehicleType: 'BIKE',
    fuelType: 'PETROL',
    engineCapacity: '159.7 cc',
    manufacturingYear: 2024,
    color: 'Gloss Black',
    description: 'Sporty 160cc naked street motorcycle tuned for responsive handling and urban touring.',
    rentalPrice: '750.00',
    rentalDuration: 'DAILY',
    securityDeposit: '1000.00',
    image: '/images/vehicles/tvs-apache-rtr-160.jpg',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'Honda Activa 6G',
    brand: 'Honda',
    model: 'Activa 6G',
    registrationNumber: 'MH12AGREE05',
    vehicleType: 'SCOOTER',
    fuelType: 'PETROL',
    engineCapacity: '109.5 cc',
    manufacturingYear: 2024,
    color: 'Metallic Olive Gold',
    description: 'Refined automatic Indian city scooter with silent start and generous footboard convenience.',
    rentalPrice: '450.00',
    rentalDuration: 'DAILY',
    securityDeposit: '1000.00',
    image: '/images/vehicles/honda-activa-6g.jpg',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'TVS Jupiter 125',
    brand: 'TVS',
    model: 'Jupiter 125',
    registrationNumber: 'MH12AGREE06',
    vehicleType: 'SCOOTER',
    fuelType: 'PETROL',
    engineCapacity: '124.8 cc',
    manufacturingYear: 2024,
    color: 'Copper Bronze',
    description: 'Comfortable 125cc automatic family scooter with large under-seat helmet storage.',
    rentalPrice: '480.00',
    rentalDuration: 'DAILY',
    securityDeposit: '1000.00',
    image: '/images/vehicles/tvs-jupiter-125.jpg',
    status: 'AVAILABLE',
  },
];

async function seedRoleAccount({ role, fullName, email, phone, password, isDemo = false }) {
  if (!email || !password) {
    console.log(`[Seed] Skipping ${role}: email or password env variable not provided.`);
    return null;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  if (existing) {
    if (isDemo && !existing.isDemo) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { isDemo: true, isEmailVerified: true, isActive: true },
      });
    }
    console.log(`[Seed] ${isDemo ? 'DEMO ' : ''}${role} account ready: ${normalizedEmail}.`);
    return existing;
  }

  const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);

  const created = await prisma.user.create({
    data: {
      fullName: fullName || role,
      email: normalizedEmail,
      phone: phone ? phone.trim() : null,
      passwordHash,
      role,
      isEmailVerified: true,
      isActive: true,
      isDemo,
    },
  });

  console.log(`[Seed] Created ${isDemo ? 'DEMO ' : ''}${role} account for ${normalizedEmail}.`);
  return created;
}

async function seedShopLocation() {
  const existing = await prisma.shopLocation.findFirst();
  if (existing) {
    console.log(`[Seed] Single shop location configured: ${existing.shopName}.`);
    return;
  }

  await prisma.shopLocation.create({
    data: {
      shopName: process.env.SHOP_NAME || 'Rent a Vehicle Management Shop',
      address:
        process.env.SHOP_ADDRESS || '123 MG Road, Shivajinagar, Pune, Maharashtra 411005',
      latitude: process.env.SHOP_LATITUDE || '18.5204303',
      longitude: process.env.SHOP_LONGITUDE || '73.8567437',
    },
  });

  console.log('[Seed] Created default single-shop location record.');
}

async function cleanupUnapprovedDraftVehicles() {
  for (const reg of UNAPPROVED_DEMO_REGS) {
    const found = await prisma.vehicle.findUnique({
      where: { registrationNumber: reg },
      include: { _count: { select: { bookings: true, maintenances: true } } },
    });
    if (!found) continue;

    if (found._count.bookings === 0 && found._count.maintenances === 0) {
      await prisma.vehicle.delete({ where: { id: found.id } });
      console.log(`[Seed] Removed unapproved draft vehicle ${found.vehicleName} (${reg}).`);
    } else if (!found.isDeleted) {
      await prisma.vehicle.update({
        where: { id: found.id },
        data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
      });
      console.log(`[Seed] Archived unapproved draft vehicle ${found.vehicleName} (${reg}).`);
    }
  }
}

async function seedAgreedVehicles() {
  if (process.env.SEED_DEMO_VEHICLES === 'false') {
    console.log('[Seed] Skipping vehicles (SEED_DEMO_VEHICLES=false).');
    return [];
  }

  await cleanupUnapprovedDraftVehicles();

  const legacyMap = {
    MH12DEMO01: AGREED_VEHICLES[4], // Honda Activa 6G
    MH12DEMO02: AGREED_VEHICLES[5], // TVS Jupiter 125
    MH12DEMO06: AGREED_VEHICLES[0], // Royal Enfield Classic 350
    MH12DEMO07: AGREED_VEHICLES[1], // Bajaj Pulsar 150
  };

  for (const [oldReg, targetVehicle] of Object.entries(legacyMap)) {
    const legacy = await prisma.vehicle.findUnique({ where: { registrationNumber: oldReg } });
    if (legacy) {
      await prisma.vehicle.update({
        where: { id: legacy.id },
        data: {
          vehicleName: targetVehicle.vehicleName,
          brand: targetVehicle.brand,
          model: targetVehicle.model,
          image: targetVehicle.image,
          securityDeposit: targetVehicle.securityDeposit,
          rentalPrice: targetVehicle.rentalPrice,
          description: targetVehicle.description,
        },
      });
    }
  }

  const seeded = [];
  for (const vehicle of AGREED_VEHICLES) {
    let existing = await prisma.vehicle.findUnique({
      where: { registrationNumber: vehicle.registrationNumber },
    });

    if (!existing) {
      // Match by vehicleName if created earlier under legacy MH12DEMO* plate
      existing = await prisma.vehicle.findFirst({
        where: { vehicleName: vehicle.vehicleName, isDeleted: false },
      });
    }

    if (existing) {
      const updated = await prisma.vehicle.update({
        where: { id: existing.id },
        data: {
          image: existing.image || vehicle.image,
          isDeleted: false,
          deletedAt: null,
        },
      });
      seeded.push(updated);
    } else {
      const created = await prisma.vehicle.create({ data: vehicle });
      seeded.push(created);
    }
  }

  console.log(`[Seed] Verified 6 agreed Indian vehicles ready.`);
  return seeded;
}

async function resetDemoSampleData({ demoCustomer, demoShopkeeper, vehicles }) {
  if (!demoCustomer || !vehicles || vehicles.length === 0) return;

  const existingDemoBookings = await prisma.booking.findMany({
    where: { customerId: demoCustomer.id },
    select: { id: true },
  });

  if (existingDemoBookings.length > 0) {
    const ids = existingDemoBookings.map((b) => b.id);
    await prisma.refund.deleteMany({ where: { bookingId: { in: ids } } });
    await prisma.payment.deleteMany({ where: { bookingId: { in: ids } } });
    await prisma.securityDeposit.deleteMany({ where: { bookingId: { in: ids } } });
    await prisma.vehicleHandover.deleteMany({ where: { bookingId: { in: ids } } });
    await prisma.booking.deleteMany({ where: { id: { in: ids } } });
    console.log(`[Seed] Cleared ${ids.length} existing isolated demo bookings for clean reset.`);
  }

  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;

  const activa = vehicles.find((v) => v.model === 'Activa 6G') || vehicles[0];
  const classic = vehicles.find((v) => v.model === 'Classic 350') || vehicles[0];
  const pulsar = vehicles.find((v) => v.model === 'Pulsar 150') || vehicles[0];
  const splendor = vehicles.find((v) => v.model === 'Splendor Plus') || vehicles[0];

  // 1. COMPLETED demo booking with simulated payment & simulated deposit release + handover log
  const completedBooking = await prisma.booking.create({
    data: {
      bookingNumber: 'DEMO-BK-COMPLETED-01',
      customerId: demoCustomer.id,
      vehicleId: activa.id,
      pickupDateTime: new Date(now - 5 * day),
      returnDateTime: new Date(now - 4 * day),
      actualPickupDateTime: new Date(now - 5 * day),
      actualReturnDateTime: new Date(now - 4 * day),
      rentalPriceSnapshot: activa.rentalPrice,
      rentalDuration: 'DAILY',
      bookingStatus: 'COMPLETED',
      paymentStatus: 'PAID',
    },
  });

  await prisma.payment.create({
    data: {
      bookingId: completedBooking.id,
      customerId: demoCustomer.id,
      paymentReference: 'DEMO-PAY-COMP-01',
      gatewayOrderId: 'demo_order_comp_01',
      gatewayPaymentId: 'demo_pay_comp_01',
      rentalAmount: '450.00',
      gstAmount: '81.00',
      depositAmount: '1000.00',
      totalAmount: '1531.00',
      gstRatePercent: '18.00',
      currency: 'INR',
      paymentStatus: 'SUCCESS',
      gatewayName: 'DEMO_SIMULATED',
      paidAt: new Date(now - 5 * day),
    },
  });

  await prisma.securityDeposit.create({
    data: {
      bookingId: completedBooking.id,
      customerId: demoCustomer.id,
      originalAmount: '1000.00',
      deductedAmount: '0.00',
      refundableAmount: '1000.00',
      depositStatus: 'REFUNDED',
      releasedAt: new Date(now - 4 * day),
    },
  });

  if (demoShopkeeper) {
    await prisma.vehicleHandover.create({
      data: {
        bookingId: completedBooking.id,
        vehicleId: activa.id,
        customerId: demoCustomer.id,
        shopkeeperId: demoShopkeeper.id,
        pickupDateTime: new Date(now - 5 * day),
        returnDateTime: new Date(now - 4 * day),
        scheduledReturnDateTime: new Date(now - 4 * day),
        pickupFuelLevel: 'FULL',
        returnFuelLevel: 'FULL',
        pickupNotes: 'Demo handover check passed cleanly.',
        returnNotes: 'Returned clean with zero new damage (Demo sample).',
        pickupApproved: true,
        returnApproved: true,
        inspectionConfirmed: true,
      },
    });
  }

  // 2. CONFIRMED demo booking (upcoming) with simulated payment & held deposit
  const confirmedBooking = await prisma.booking.create({
    data: {
      bookingNumber: 'DEMO-BK-CONFIRMED-02',
      customerId: demoCustomer.id,
      vehicleId: classic.id,
      pickupDateTime: new Date(now + 2 * day),
      returnDateTime: new Date(now + 3 * day),
      rentalPriceSnapshot: classic.rentalPrice,
      rentalDuration: 'DAILY',
      bookingStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
    },
  });

  await prisma.payment.create({
    data: {
      bookingId: confirmedBooking.id,
      customerId: demoCustomer.id,
      paymentReference: 'DEMO-PAY-CONF-02',
      gatewayOrderId: 'demo_order_conf_02',
      gatewayPaymentId: 'demo_pay_conf_02',
      rentalAmount: '1100.00',
      gstAmount: '198.00',
      depositAmount: '1000.00',
      totalAmount: '2298.00',
      gstRatePercent: '18.00',
      currency: 'INR',
      paymentStatus: 'SUCCESS',
      gatewayName: 'DEMO_SIMULATED',
      paidAt: new Date(now - 2 * hour),
    },
  });

  await prisma.securityDeposit.create({
    data: {
      bookingId: confirmedBooking.id,
      customerId: demoCustomer.id,
      originalAmount: '1000.00',
      deductedAmount: '0.00',
      refundableAmount: '1000.00',
      depositStatus: 'HELD',
    },
  });

  // 3. PENDING_PAYMENT demo booking (ready to test simulated checkout)
  await prisma.booking.create({
    data: {
      bookingNumber: 'DEMO-BK-PENDING-03',
      customerId: demoCustomer.id,
      vehicleId: pulsar.id,
      pickupDateTime: new Date(now + 5 * day),
      returnDateTime: new Date(now + 6 * day),
      rentalPriceSnapshot: pulsar.rentalPrice,
      rentalDuration: 'DAILY',
      bookingStatus: 'PENDING_PAYMENT',
      paymentStatus: 'UNPAID',
      reservationExpiresAt: new Date(now + 24 * hour),
    },
  });

  // 4. CANCELLED demo booking with simulated refund record
  const cancelledBooking = await prisma.booking.create({
    data: {
      bookingNumber: 'DEMO-BK-CANCELLED-04',
      customerId: demoCustomer.id,
      vehicleId: splendor.id,
      pickupDateTime: new Date(now + 8 * day),
      returnDateTime: new Date(now + 9 * day),
      rentalPriceSnapshot: splendor.rentalPrice,
      rentalDuration: 'DAILY',
      bookingStatus: 'CANCELLED',
      paymentStatus: 'REFUNDED',
      cancelledAt: new Date(now - 1 * day),
      cancellationReason: 'Demo cancellation sample record',
    },
  });

  const cancelledPayment = await prisma.payment.create({
    data: {
      bookingId: cancelledBooking.id,
      customerId: demoCustomer.id,
      paymentReference: 'DEMO-PAY-CANC-04',
      gatewayOrderId: 'demo_order_canc_04',
      gatewayPaymentId: 'demo_pay_canc_04',
      rentalAmount: '450.00',
      gstAmount: '81.00',
      depositAmount: '1000.00',
      totalAmount: '1531.00',
      gstRatePercent: '18.00',
      currency: 'INR',
      paymentStatus: 'REFUNDED',
      gatewayName: 'DEMO_SIMULATED',
      paidAt: new Date(now - 2 * day),
    },
  });

  await prisma.refund.create({
    data: {
      paymentId: cancelledPayment.id,
      bookingId: cancelledBooking.id,
      refundReference: 'DEMO-REF-CANC-04',
      gatewayRefundId: 'demo_refund_canc_04',
      rentalRefundAmount: '450.00',
      gstAdjustmentAmount: '81.00',
      depositRefundAmount: '1000.00',
      totalRefundAmount: '1531.00',
      refundReason: 'Demo simulated pre-pickup cancellation refund',
      refundType: 'CANCELLATION',
      refundStatus: 'SUCCESS',
      processedAt: new Date(now - 1 * day),
    },
  });

  console.log('[Seed] Created isolated sample bookings (Completed, Confirmed, Pending, Cancelled) for Demo Customer.');
}

async function main() {
  const isResetDemo = process.argv.includes('--reset-demo');
  await connectDatabase();

  // Optional production/admin seed accounts (env-driven only)
  await seedRoleAccount({
    role: 'ADMIN',
    fullName: process.env.SEED_ADMIN_NAME || 'System Admin',
    email: process.env.SEED_ADMIN_EMAIL,
    phone: process.env.SEED_ADMIN_PHONE,
    password: process.env.SEED_ADMIN_PASSWORD,
    isDemo: false,
  });

  await seedRoleAccount({
    role: 'SHOPKEEPER',
    fullName: process.env.SEED_SHOPKEEPER_NAME || 'Rental Shopkeeper',
    email: process.env.SEED_SHOPKEEPER_EMAIL,
    phone: process.env.SEED_SHOPKEEPER_PHONE,
    password: process.env.SEED_SHOPKEEPER_PASSWORD,
    isDemo: false,
  });

  await seedShopLocation();
  const vehicles = await seedAgreedVehicles();

  if (env.demo?.enabled) {
    const runtimeRandomSecret = () => crypto.randomBytes(18).toString('hex');

    const demoCustomer = await seedRoleAccount({
      role: 'CUSTOMER',
      fullName: 'Aarav Kulkarni (Demo Customer)',
      email: env.demo.emailsByRole.CUSTOMER,
      phone: '+919800000101',
      password: process.env.DEMO_CUSTOMER_PASSWORD || runtimeRandomSecret(),
      isDemo: true,
    });

    const demoShopkeeper = await seedRoleAccount({
      role: 'SHOPKEEPER',
      fullName: 'Rohan Deshmukh (Demo Shopkeeper)',
      email: env.demo.emailsByRole.SHOPKEEPER,
      phone: '+919800000102',
      password: process.env.DEMO_SHOPKEEPER_PASSWORD || runtimeRandomSecret(),
      isDemo: true,
    });

    await seedRoleAccount({
      role: 'ADMIN',
      fullName: 'Meera Joshi (Demo Read-Only Admin)',
      email: env.demo.emailsByRole.ADMIN,
      phone: '+919800000103',
      password: process.env.DEMO_ADMIN_PASSWORD || runtimeRandomSecret(),
      isDemo: true,
    });

    const existingDemoCount = demoCustomer
      ? await prisma.booking.count({ where: { customerId: demoCustomer.id } })
      : 0;

    if (isResetDemo || existingDemoCount === 0) {
      await resetDemoSampleData({ demoCustomer, demoShopkeeper, vehicles });
    } else {
      console.log('[Seed] Existing demo sample bookings retained (run with --reset-demo to reset).');
    }
  } else {
    console.log('[Seed] Demo seeding skipped because DEMO_LOGIN_ENABLED=false.');
  }
}

main()
  .catch((error) => {
    console.error('[Seed Error]', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase().catch(() => {});
  });
