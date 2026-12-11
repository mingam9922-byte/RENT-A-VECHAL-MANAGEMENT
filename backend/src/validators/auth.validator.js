const { z } = require('zod');

const emailField = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Please provide a valid email address')
  .max(255, 'Email must not exceed 255 characters');

const phoneField = z
  .string({ required_error: 'Phone number is required' })
  .trim()
  .regex(/^\+?[0-9]{10,15}$/, 'Phone number must be 10 to 15 digits with an optional leading +');

const passwordStrengthField = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters long')
  .max(72, 'Password must not exceed 72 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

const registerSchema = z.object({
  fullName: z
    .string({ required_error: 'Full name is required' })
    .trim()
    .min(2, 'Full name must be at least 2 characters long')
    .max(120, 'Full name must not exceed 120 characters'),
  email: emailField,
  phone: phoneField,
  password: passwordStrengthField,
});

const verifyEmailSchema = z.object({
  email: emailField,
  otp: z
    .string({ required_error: 'OTP is required' })
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code'),
});

const resendOtpSchema = z.object({
  email: emailField,
});

const loginSchema = z.object({
  email: emailField,
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
    .max(72, 'Password must not exceed 72 characters'),
});

const googleLoginSchema = z.object({
  idToken: z
    .string({ required_error: 'Google ID token is required' })
    .trim()
    .min(1, 'Google ID token is required'),
});

const demoLoginSchema = z.object({
  role: z.enum(['CUSTOMER', 'SHOPKEEPER', 'ADMIN'], {
    required_error: 'Demo role is required',
    invalid_type_error: 'Demo role must be CUSTOMER, SHOPKEEPER, or ADMIN',
  }),
});

module.exports = {
  registerSchema,
  verifyEmailSchema,
  resendOtpSchema,
  loginSchema,
  googleLoginSchema,
  demoLoginSchema,
};
