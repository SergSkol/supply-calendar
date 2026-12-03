'use strict';

const nodemailer = require('nodemailer');
const https = require('https');

let etherealTransporter;

function sendWithResend({ email, verificationUrl }) {
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) {
    throw new Error('Configure RESEND_API_KEY and RESEND_FROM when MAIL_PROVIDER=resend');
  }

  const body = JSON.stringify({
    from: process.env.RESEND_FROM,
    to: [email],
    subject: 'Verify your Supply Calendar account',
    text: `Confirm your email address by opening this link: ${verificationUrl}`,
    html: `<p>Confirm your email address by clicking <a href="${verificationUrl}">this link</a>.</p>`
  });

  return new Promise((resolve, reject) => {
    const request = https.request('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, (response) => {
      let responseBody = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { responseBody += chunk; });
      response.on('end', () => {
        if (response.statusCode >= 200 && response.statusCode < 300) return resolve(null);
        let detail = responseBody;
        try {
          const parsed = JSON.parse(responseBody);
          detail = parsed.message || parsed.error || responseBody;
        } catch (error) {
          // Keep the provider response text for unexpected non-JSON errors.
        }
        return reject(new Error(`Resend email API returned ${response.statusCode}: ${detail}`));
      });
    });

    request.setTimeout(15000, () => request.destroy(new Error('Resend email API request timed out.')));
    request.on('error', reject);
    request.end(body);
  });
}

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
  if ((process.env.MAIL_PROVIDER || '').toLowerCase() === 'resend') {
    return sendWithResend({ email, verificationUrl });
  }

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
