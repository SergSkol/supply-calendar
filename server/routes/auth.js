'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/user');
const InvitationCode = require('../models/invitationCode');
const { verifyToken } = require('../middleware/authMiddleware');
const { sendFormspreeSubmission, sendNewRegistrationNotification } = require('../services/registrationNotifications');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = function (app) {
  app.get('/api/auth/profile', verifyToken, async (req, res) => {
    try {
      const user = await User.findById(req.user.id).select('email').lean();
      if (!user) return res.status(404).json({ error: 'User not found.' });
      return res.json({ email: user.email });
    } catch (error) {
      console.error('Unable to load account profile:', error);
      return res.status(500).json({ error: 'Account profile could not be loaded.' });
    }
  });

  app.post('/api/contact', async (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
    if (!emailPattern.test(email)) return res.status(400).json({ error: 'A valid email address is required.' });
    if (!message) return res.status(400).json({ error: 'Message is required.' });
    if (message.length > 5000) return res.status(400).json({ error: 'Message must be 5000 characters or fewer.' });

    try {
      await sendFormspreeSubmission({ email, subject: 'Contact Us', message });
      return res.json({ message: 'Your message has been sent.' });
    } catch (error) {
      console.error('Contact message could not be sent:', error.message);
      return res.status(502).json({ error: 'Your message could not be sent. Please try again later.' });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const invitationCode = typeof req.body.invitationCode === 'string' ? req.body.invitationCode.trim() : '';

    if (!emailPattern.test(email)) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (!invitationCode) {
      return res.status(400).json({ error: 'A valid invitation code is required.' });
    }

    try {
      const activeInvitation = await InvitationCode.findById('registration').select('code').lean();
      if (!activeInvitation || activeInvitation.code !== invitationCode) {
        return res.status(403).json({ error: 'The invitation code is invalid.' });
      }
      if (await User.exists({ email })) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const user = new User({
        email,
        password: await bcrypt.hash(password, 12)
      });
      await user.save();
      try {
        await sendNewRegistrationNotification(user.email);
      } catch (notificationError) {
        console.error('Registration notification could not be sent:', notificationError.message);
      }
      return res.status(201).json({ message: 'Registration successful. Your account is waiting for an administrator to assign a role.' });
    } catch (error) {
      if (error && error.code === 11000) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      console.error('Registration failed:', error);
      return res.status(500).json({ error: 'Registration could not be completed. Please try again later.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    if (!process.env.JWT_SECRET) {
      console.error('Login failed: JWT_SECRET is not configured.');
      return res.status(500).json({ error: 'Login is not configured.' });
    }

    try {
      const user = await User.findOne({ email });
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      const token = jwt.sign(
        { userId: user._id.toString(), role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
      );
      return res.json({ token });
    } catch (error) {
      console.error('Login failed:', error);
      return res.status(500).json({ error: 'Login could not be completed.' });
    }
  });

  app.patch('/api/auth/change-password', verifyToken, async (req, res) => {
    const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new passwords are required.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    }

    try {
      const user = await User.findById(req.user.id);
      if (!user) return res.status(404).json({ error: 'User not found.' });
      if (!(await bcrypt.compare(currentPassword, user.password))) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }

      user.password = await bcrypt.hash(newPassword, 12);
      await user.save();
      return res.json({ message: 'Password changed successfully.' });
    } catch (error) {
      console.error('Password change failed:', error);
      return res.status(500).json({ error: 'Password could not be changed.' });
    }
  });
};
