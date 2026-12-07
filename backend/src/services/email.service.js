const nodemailer = require('nodemailer');
const env = require('../config/environment');
const AppError = require('../utils/appError');
const { sanitizeSensitiveText } = require('../utils/sanitize');

let cachedTransporter = null;

/**
 * Validates SMTP configuration and returns a Nodemailer transporter.
 *
 * @returns {import('nodemailer').Transporter}
 */
function getTransporter() {
  if (!env.email.host || !env.email.user || !env.email.pass || !env.email.from) {
    throw new AppError('Email service is not configured. Please verify SMTP environment variables.', 503);
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.email.host,
      port: env.email.port,
      secure: env.email.secure,
      auth: {
        user: env.email.user,
        pass: env.email.pass,
      },
    });
  }

  return cachedTransporter;
}

/**
 * Escapes minimal HTML characters for safe email interpolation.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Sends a verification OTP email via Nodemailer.
 *
 * @param {{ to: string, fullName: string, otp: string, expiresInMinutes: number }} params
 * @returns {Promise<void>}
 */
async function sendOtpEmail({ to, fullName, otp, expiresInMinutes }) {
  const transporter = getTransporter();
  const safeName = escapeHtml(fullName || 'Customer');

  try {
    await transporter.sendMail({
      from: env.email.from,
      to,
      subject: 'Rent a Vehicle - Email Verification OTP',
      text: `Hello ${fullName || 'Customer'},\n\nYour email verification OTP is: ${otp}\nThis code expires in ${expiresInMinutes} minutes. Do not share it with anyone.\n\nIf you did not request this, please ignore this email.`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #222;">
          <h2>Email Verification</h2>
          <p>Hello ${safeName},</p>
          <p>Your verification OTP for <strong>Rent a Vehicle Management System</strong> is:</p>
          <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">${escapeHtml(otp)}</p>
          <p>This OTP expires in <strong>${expiresInMinutes} minutes</strong>. Never share this code with anyone.</p>
          <p>If you did not create an account or request this code, you can safely ignore this email.</p>
        </div>
      `,
    });
  } catch (error) {
    console.error(`[Email Error] Failed to send OTP email: ${sanitizeSensitiveText(error.message)}`);
    throw new AppError('Unable to send verification email right now. Please try again later.', 503);
  }
}

module.exports = {
  sendOtpEmail,
};
