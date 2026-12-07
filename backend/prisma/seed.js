/**
 * Database seed script for single-shop Rent a Vehicle Management System.
 *
 * Security:
 * - ADMIN, SHOPKEEPER, and optional DEMO CUSTOMER credentials are read from
 *   environment variables and NEVER hardcoded in source control.
 * - Popular Indian bikes/scooters and the single shop location are seeded
 *   idempotently for college project demonstration unless SEED_DEMO_VEHICLES=false.
 *
 * Usage:
 *   SEED_ADMIN_EMAIL=... SEED_ADMIN_PASSWORD=... SEED_ADMIN_PHONE=... \
 *   SEED_SHOPKEEPER_EMAIL=... SEED_SHOPKEEPER_PASSWORD=... SEED_SHOPKEEPER_PHONE=... \
 *   SEED_CUSTOMER_EMAIL=... SEED_CUSTOMER_PASSWORD=... SEED_CUSTOMER_PHONE=... \
 *   npm run prisma:seed
 */

const bcrypt = require('bcrypt');
const env = require('../src/config/environment');
const { prisma, connectDatabase, disconnectDatabase } = require('../src/config/database');

const DEMO_VEHICLES = [
  {
    vehicleName: 'Honda Activa 6G',
    brand: 'Honda',
    model: 'Activa 6G',
    registrationNumber: 'MH12DEMO01',
    vehicleType: 'SCOOTER',
    fuelType: 'PETROL',
    engineCapacity: '109.5 cc',
    manufacturingYear: 2024,
    color: 'Matte Grey',
    description: 'Reliable city commuter scooter ideal for daily college and office errands.',
    rentalPrice: '450.00',
    rentalDuration: 'DAILY',
    securityDeposit: '1500.00',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'TVS Jupiter 125',
    brand: 'TVS',
    model: 'Jupiter 125',
    registrationNumber: 'MH12DEMO02',
    vehicleType: 'SCOOTER',
    fuelType: 'PETROL',
    engineCapacity: '124.8 cc',
    manufacturingYear: 2024,
    color: 'Titanium Grey',
    description: 'Spacious under-seat storage and comfortable two-up city ride.',
    rentalPrice: '480.00',
    rentalDuration: 'DAILY',
    securityDeposit: '1500.00',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'Suzuki Access 125',
    brand: 'Suzuki',
    model: 'Access 125',
    registrationNumber: 'MH12DEMO03',
    vehicleType: 'SCOOTER',
    fuelType: 'PETROL',
    engineCapacity: '124 cc',
    manufacturingYear: 2023,
    color: 'Pearl White',
    description: 'Refined 125cc petrol scooter with responsive low-end pickup.',
    rentalPrice: '470.00',
    rentalDuration: 'DAILY',
    securityDeposit: '1500.00',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'Ather 450X',
    brand: 'Ather',
    model: '450X Gen 3',
    registrationNumber: 'MH12DEMO04',
    vehicleType: 'SCOOTER',
    fuelType: 'ELECTRIC',
    engineCapacity: '3.7 kWh EV',
    manufacturingYear: 2024,
    color: 'Space Grey',
    description: 'Zero-emission electric performance scooter for brisk urban rides.',
    rentalPrice: '600.00',
    rentalDuration: 'DAILY',
    securityDeposit: '2000.00',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'Ola S1 Pro',
    brand: 'Ola Electric',
    model: 'S1 Pro',
    registrationNumber: 'MH12DEMO05',
    vehicleType: 'SCOOTER',
    fuelType: 'ELECTRIC',
    engineCapacity: '4 kWh EV',
    manufacturingYear: 2024,
    color: 'Coral Peach',
    description: 'Long-range electric scooter suited for campus and city commutes.',
    rentalPrice: '580.00',
    rentalDuration: 'DAILY',
    securityDeposit: '2000.00',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'Royal Enfield Classic 350',
    brand: 'Royal Enfield',
    model: 'Classic 350',
    registrationNumber: 'MH12DEMO06',
    vehicleType: 'BIKE',
    fuelType: 'PETROL',
    engineCapacity: '349 cc',
    manufacturingYear: 2024,
    color: 'Signals Marsh Grey',
    description: 'Iconic thumper cruiser bike built for highway and weekend touring.',
    rentalPrice: '1100.00',
    rentalDuration: 'DAILY',
    securityDeposit: '3000.00',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'Bajaj Pulsar 150',
    brand: 'Bajaj',
    model: 'Pulsar 150 DTS-i',
    registrationNumber: 'MH12DEMO07',
    vehicleType: 'BIKE',
    fuelType: 'PETROL',
    engineCapacity: '149.5 cc',
    manufacturingYear: 2023,
    color: 'Sparkle Black',
    description: 'Dependable street commuter motorcycle with balanced mileage.',
    rentalPrice: '650.00',
    rentalDuration: 'DAILY',
    securityDeposit: '2000.00',
    status: 'AVAILABLE',
  },
  {
    vehicleName: 'Yamaha MT-15',
    brand: 'Yamaha',
    model: 'MT-15 V2',
    registrationNumber: 'MH12DEMO08',
    vehicleType: 'BIKE',
    fuelType: 'PETROL',
    engineCapacity: '155 cc',
    manufacturingYear: 2024,
    color: 'Metallic Blue',
    description: 'Agile streetfighter motorcycle with VVA engine and USD forks.',
    rentalPrice: '900.00',
    rentalDuration: 'DAILY',
    securityDeposit: '2500.00',
    status: 'AVAILABLE',
  },
];

async function seedRoleAccount({ role, fullName, email, phone, password }) {
  if (!email || !password) {
    console.log(`[Seed] Skipping ${role}: email or password env variable not provided.`);
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  if (existing) {
    console.log(`[Seed] ${role} account already exists for ${normalizedEmail}.`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);

  await prisma.user.create({
    data: {
      fullName: fullName || role,
      email: normalizedEmail,
      phone: phone ? phone.trim() : null,
      passwordHash,
      role,
      isEmailVerified: true,
      isActive: true,
    },
  });

  console.log(`[Seed] Created ${role} account for ${normalizedEmail}.`);
}

async function seedShopLocation() {
  const existing = await prisma.shopLocation.findFirst();
  if (existing) {
    console.log(`[Seed] Single shop location already configured: ${existing.shopName}.`);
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

async function seedDemoVehicles() {
  if (process.env.SEED_DEMO_VEHICLES === 'false') {
    console.log('[Seed] Skipping demo vehicles (SEED_DEMO_VEHICLES=false).');
    return;
  }

  let createdCount = 0;
  for (const vehicle of DEMO_VEHICLES) {
    const existing = await prisma.vehicle.findUnique({
      where: { registrationNumber: vehicle.registrationNumber },
      select: { id: true },
    });

    if (!existing) {
      await prisma.vehicle.create({ data: vehicle });
      createdCount += 1;
    }
  }

  console.log(`[Seed] Demo vehicles checked (${createdCount} created, ${DEMO_VEHICLES.length - createdCount} existing).`);
}

async function main() {
  await connectDatabase();

  await seedRoleAccount({
    role: 'ADMIN',
    fullName: process.env.SEED_ADMIN_NAME || 'System Admin',
    email: process.env.SEED_ADMIN_EMAIL,
    phone: process.env.SEED_ADMIN_PHONE,
    password: process.env.SEED_ADMIN_PASSWORD,
  });

  await seedRoleAccount({
    role: 'SHOPKEEPER',
    fullName: process.env.SEED_SHOPKEEPER_NAME || 'Rental Shopkeeper',
    email: process.env.SEED_SHOPKEEPER_EMAIL,
    phone: process.env.SEED_SHOPKEEPER_PHONE,
    password: process.env.SEED_SHOPKEEPER_PASSWORD,
  });

  await seedRoleAccount({
    role: 'CUSTOMER',
    fullName: process.env.SEED_CUSTOMER_NAME || 'Demo Customer',
    email: process.env.SEED_CUSTOMER_EMAIL,
    phone: process.env.SEED_CUSTOMER_PHONE,
    password: process.env.SEED_CUSTOMER_PASSWORD,
  });

  await seedShopLocation();
  await seedDemoVehicles();
}

main()
  .catch((error) => {
    console.error('[Seed Error]', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase().catch(() => {});
  });
