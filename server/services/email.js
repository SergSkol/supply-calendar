'use strict';

const nodemailer = require('nodemailer');

let etherealTransporter;

async function getTransporter() {
  if ((process.env.MAIL_PROVIDER || '').toLowerCase() === 'ethereal' ||
      (process.env.SMTP_HOST || '').toLowerCase() === 'ethereal') {
    if (!etherealTransporter) {
      const account = await nodemailer.createTestAccount();
      etherealTransporter = nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: { user: account.user, pass: account.pass }
      });
    }
    return etherealTransporter;
  }

  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('Configure MAIL_PROVIDER=ethereal or SMTP_HOST, SMTP_USER, and SMTP_PASS');
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

async function sendVerificationEmail(email, verificationUrl) {
  const transporter = await getTransporter();
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER || 'Supply Calendar <no-reply@example.com>',
    to: email,
    subject: 'Verify your Supply Calendar account',
    text: `Confirm your email address by opening this link: ${verificationUrl}`,
    html: `<p>Confirm your email address by clicking <a href="${verificationUrl}">this link</a>.</p>`
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) console.log(`Ethereal verification email preview: ${previewUrl}`);
  return previewUrl || null;
}

module.exports = { sendVerificationEmail };
