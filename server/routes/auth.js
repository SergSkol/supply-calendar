'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/user');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = function (app) {
  app.post('/api/auth/register', async (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!emailPattern.test(email)) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    try {
      if (await User.exists({ email })) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const user = new User({
        email,
        password: await bcrypt.hash(password, 12)
      });
      await user.save();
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
};
