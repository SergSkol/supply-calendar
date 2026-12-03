'use strict';

const mongoose = require('mongoose');
const { STEP_COLORS, DEFAULT_STEP_COLOR } = require('../constants/stepColors');

const templateStepSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  comment: { type: String, trim: true, default: '' },
  status: {
    type: String,
    enum: ['planned', 'confirmed', 'finished'],
    default: 'planned'
  },
  color: { type: String, enum: STEP_COLORS, default: DEFAULT_STEP_COLOR },
  duration: {
    type: Number,
    required: true,
    min: 0,
    validate: { validator: Number.isInteger, message: 'Duration must be an integer.' },
    default: 0
  }
});

const supplyTemplateSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  product: { type: String, required: true, trim: true },
  country: { type: String, trim: true, default: '' },
  status: { type: String, enum: ['draft'], default: 'draft' },
  quantity: {
    type: Number,
    enum: [0],
    default: 0
  },
  steps: { type: [templateStepSchema], required: true, validate: [(steps) => steps.length > 0, 'At least one step is required.'] }
});

module.exports = mongoose.model('SupplyTemplate', supplyTemplateSchema);
