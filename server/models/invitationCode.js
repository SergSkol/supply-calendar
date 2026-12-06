'use strict';

const mongoose = require('mongoose');

const invitationCodeSchema = new mongoose.Schema({
  _id: { type: String, default: 'registration' },
  code: { type: String, required: true, trim: true }
});

module.exports = mongoose.model('InvitationCode', invitationCodeSchema);
