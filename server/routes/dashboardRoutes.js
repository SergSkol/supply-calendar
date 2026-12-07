'use strict';

const mongoose = require('mongoose');
const User = require('../models/user');
const InvitationCode = require('../models/invitationCode');
const { verifyToken, checkRole } = require('../middleware/authMiddleware');

module.exports = function (app) {
  app.get('/api/data/view', verifyToken, checkRole(['admin', 'manager', 'viewer']), (req, res) => {
    res.json({ message: 'Read access granted.', user: req.user });
  });

  app.post('/api/data/edit', verifyToken, checkRole(['admin', 'manager']), (req, res) => {
    res.status(200).json({ message: 'Content edit access granted.', user: req.user, content: req.body });
  });

  app.get('/api/admin/users', verifyToken, checkRole(['admin']), async (req, res) => {
    try {
      const users = await User.find().select('email role createdAt').lean();
      return res.json(users);
    } catch (error) {
      console.error('Unable to list users:', error);
      return res.status(500).json({ error: 'Users could not be loaded.' });
    }
  });

  app.get('/api/admin/invitation-code', verifyToken, checkRole(['admin']), async (req, res) => {
    try {
      const invitation = await InvitationCode.findById('registration').select('code').lean();
      return res.json({ code: invitation ? invitation.code : '' });
    } catch (error) {
      console.error('Unable to load invitation code:', error);
      return res.status(500).json({ error: 'Invitation code could not be loaded.' });
    }
  });

  app.put('/api/admin/invitation-code', verifyToken, checkRole(['admin']), async (req, res) => {
    const code = typeof req.body.code === 'string' ? req.body.code.trim() : '';
    if (!code) return res.status(400).json({ error: 'Invitation code is required.' });
    if (code.length > 200) return res.status(400).json({ error: 'Invitation code must be 200 characters or fewer.' });

    try {
      await InvitationCode.findByIdAndUpdate(
        'registration',
        { $set: { code } },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      );
      return res.json({ code });
    } catch (error) {
      console.error('Unable to update invitation code:', error);
      return res.status(500).json({ error: 'Invitation code could not be updated.' });
    }
  });

  app.patch('/api/admin/users/:id/role', verifyToken, checkRole(['admin']), async (req, res) => {
    const { id } = req.params;
    const { role } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'User id is invalid.' });
    }
    if (!['none', 'admin', 'manager', 'viewer'].includes(role)) {
      return res.status(400).json({ error: 'Role must be none, admin, manager, or viewer.' });
    }

    try {
      const user = await User.findByIdAndUpdate(
        id,
        { $set: { role } },
        { new: true, runValidators: true, projection: 'email role createdAt' }
      ).lean();

      if (!user) return res.status(404).json({ error: 'User not found.' });
      return res.json(user);
    } catch (error) {
      console.error('Unable to update user role:', error);
      return res.status(500).json({ error: 'User role could not be updated.' });
    }
  });


  app.delete('/api/admin/users/:id', verifyToken, checkRole(['admin']), async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'User id is invalid.' });
    }
    if (id === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own account.' });
    }

    try {
      const result = await User.findByIdAndDelete(id);
      if (!result) return res.status(404).json({ error: 'User not found.' });
      return res.json({ message: 'User deleted.' });
    } catch (error) {
      console.error('Unable to delete user:', error);
      return res.status(500).json({ error: 'User could not be deleted.' });
    }
  });
};
