'use strict';

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  },
  password: { type: String, required: true },
  role: {
    type: String,
    enum: ['none', 'admin', 'manager', 'viewer'],
    default: 'none'
  }
});

module.exports = mongoose.model('User', userSchema);
