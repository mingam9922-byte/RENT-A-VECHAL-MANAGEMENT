/**
 * Secure database seed script for initial ADMIN and SHOPKEEPER accounts.
 * Credentials are read strictly from environment variables and never hardcoded.
 *
 * Usage (optional):
 *   SEED_ADMIN_EMAIL=... SEED_ADMIN_PASSWORD=... SEED_ADMIN_PHONE=... \
 *   SEED_SHOPKEEPER_EMAIL=... SEED_SHOPKEEPER_PASSWORD=... SEED_SHOPKEEPER_PHONE=... \
 *   npm run prisma:seed
 */

const bcrypt = require('bcrypt');
const env = require('../src/config/environment');
const { prisma, connectDatabase, disconnectDatabase } = require('../src/config/database');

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
}

main()
  .catch((error) => {
    console.error('[Seed Error]', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase().catch(() => {});
  });
