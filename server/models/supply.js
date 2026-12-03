'use strict';

const mongoose = require('mongoose');
const { STEP_COLORS, DEFAULT_STEP_COLOR } = require('../constants/stepColors');

const stepSchema = new mongoose.Schema({
  date: { type: Date, required: true },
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

const supplySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  product: { type: String, required: true, trim: true },
  country: { type: String, trim: true, default: '' },
  status: {
    type: String,
    enum: ['draft', 'in progress', 'closed'],
    default: 'draft'
  },
  quantity: {
    type: Number,
    required: true,
    min: 0,
    validate: { validator: Number.isInteger, message: 'Quantity must be an integer.' },
    default: 0
  },
  steps: { type: [stepSchema], default: [] }
});

async function migrateLegacySteps() {
  const collection = mongoose.connection.collection('supplies');

  await collection.updateMany(
    { steps: { $elemMatch: { $type: 'date' } } },
    [
      {
        $set: {
          steps: {
            $map: {
              input: { $ifNull: ['$steps', []] },
              as: 'step',
              in: {
                $cond: [
                  { $eq: [{ $type: '$$step' }, 'date'] },
                  { date: '$$step', title: 'Етап', comment: '', status: 'planned', duration: 0 },
                  '$$step'
                ]
              }
            }
          }
        }
      }
    ]
  );
}

module.exports = mongoose.model('Supply', supplySchema);
module.exports.migrateLegacySteps = migrateLegacySteps;
