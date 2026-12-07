'use strict';

const https = require('https');

function sendFormspreeSubmission({ email, subject, message }) {
  const endpoint = process.env.FORMSPREE_ENDPOINT;
  if (!endpoint) {
    return Promise.reject(new Error('FORMSPREE_ENDPOINT is not configured.'));
  }

  let endpointUrl;
  try {
    endpointUrl = new URL(endpoint);
  } catch (error) {
    return Promise.reject(new Error('FORMSPREE_ENDPOINT must be a valid Formspree URL.'));
  }
  if (endpointUrl.protocol !== 'https:' || endpointUrl.hostname !== 'formspree.io' || !/^\/f\/[A-Za-z0-9]+$/.test(endpointUrl.pathname)) {
    return Promise.reject(new Error('FORMSPREE_ENDPOINT must use the https://formspree.io/f/<form-id> format.'));
  }

  const appUrl = process.env.APP_URL || 'http://localhost:3000';
  const body = JSON.stringify({
    email,
    subject,
    message
  });

  return new Promise((resolve, reject) => {
    const request = https.request({
      hostname: endpointUrl.hostname,
      path: endpointUrl.pathname,
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Referer: `${appUrl.replace(/\/$/, '')}/register`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      },
      timeout: 8000
    }, (response) => {
      let responseBody = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { responseBody += chunk; });
      response.on('end', () => {
        if (response.statusCode >= 200 && response.statusCode < 300) return resolve();
        reject(new Error(`Formspree returned status ${response.statusCode}: ${responseBody.slice(0, 300)}`));
      });
    });

    request.on('timeout', () => request.destroy(new Error('Formspree request timed out.')));
    request.on('error', reject);
    request.end(body);
  });
}

function sendNewRegistrationNotification(newUserEmail) {
  return sendFormspreeSubmission({
    email: newUserEmail,
    subject: 'New user registration',
    message: `A new user registered: ${newUserEmail}`
  });
}

module.exports = { sendFormspreeSubmission, sendNewRegistrationNotification };
