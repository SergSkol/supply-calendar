'use strict';

const mongoose = require('mongoose');
const Supply = require("../models/supply");
const authRoutes = require('./auth');
const dashboardRoutes = require('./dashboardRoutes');
const templateRoutes = require('./templateRoutes');
const { verifyToken, checkRole } = require('../middleware/authMiddleware');
const { STEP_COLORS, DEFAULT_STEP_COLOR } = require('../constants/stepColors');
const supplyStatuses = ['draft', 'in progress', 'closed'];
const stepStatuses = ['planned', 'confirmed', 'finished'];

module.exports = function (app) {
  authRoutes(app);
  dashboardRoutes(app);
  templateRoutes(app);

  app.route('/api/supply')
    .get(verifyToken, checkRole(['admin', 'manager', 'viewer']), async function (req, res){
      try {
        const supplies = await Supply.find();
        return res.json(supplies);
      } catch (err) {
        console.error('Unable to load supplies:', err);
        return res.status(500).json({ error: 'Supplies could not be loaded.' });
      }
    })
    
    .post(verifyToken, checkRole(['admin', 'manager']), async function (req, res){
      const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      const product = typeof req.body.product === 'string' ? req.body.product.trim() : '';
      const country = req.body.country === undefined ? '' : req.body.country;
      const status = req.body.status || 'draft';
      const quantity = req.body.quantity === undefined ? 0 : Number(req.body.quantity);

      if (!title) return res.status(400).json({ error: 'Title is required.' });
      if (!product) return res.status(400).json({ error: 'Product is required.' });
      if (typeof country !== 'string') {
        return res.status(400).json({ error: 'Country must be text.' });
      }
      if (!supplyStatuses.includes(status)) {
        return res.status(400).json({ error: 'Status must be draft, in progress, or closed.' });
      }
      if (!Number.isInteger(quantity) || quantity < 0) {
        return res.status(400).json({ error: 'Quantity must be a non-negative integer.' });
      }
      try {
        const supply = await new Supply({ title, product, country, status, quantity }).save();
        return res.status(201).json(supply);
      } catch (error) {
        if (error.name === 'ValidationError') return res.status(400).json({ error: 'Supply data is invalid.' });
        console.error('Unable to create supply:', error);
        return res.status(500).json({ error: 'Supply could not be created.' });
      }
    })

  app.route('/api/supply/:id')
    .get(verifyToken, checkRole(['admin', 'manager', 'viewer']), async function (req, res){
      try {
        const supply = await Supply.findById(req.params.id);
        if (!supply) return res.status(404).json({ error: 'Supply not found.' });
        return res.json(supply);
      } catch (err) {
        return res.status(400).json({ error: 'Supply id is invalid.' });
      }
    })
    
    .post(verifyToken, checkRole(['admin', 'manager']), async function(req, res){
      const incomingStep = req.body.step;
      const step = incomingStep && typeof incomingStep === 'object' && !(incomingStep instanceof Date)
        ? incomingStep
        : { date: incomingStep, title: 'Етап' };
      const stepDate = new Date(step.date);
      const duration = step.duration === undefined ? 0 : Number(step.duration);
      const title = typeof step.title === 'string' ? step.title.trim() : '';
      const comment = step.comment === undefined ? '' : step.comment;
      const status = step.status || 'planned';
      const color = step.color || DEFAULT_STEP_COLOR;

      if (!step.date || Number.isNaN(stepDate.getTime())) return res.status(400).json({ error: 'A valid step date is required.' });
      if (!title) return res.status(400).json({ error: 'Step title is required.' });
      if (typeof comment !== 'string') return res.status(400).json({ error: 'Step comment must be text.' });
      if (!stepStatuses.includes(status)) return res.status(400).json({ error: 'Step status is invalid.' });
      if (!STEP_COLORS.includes(color)) return res.status(400).json({ error: 'Step color is invalid.' });
      if (!Number.isInteger(duration) || duration < 0) {
        return res.status(400).json({ error: 'Duration must be a non-negative integer.' });
      }
      try {
        const supply = await Supply.findByIdAndUpdate(
          req.params.id,
          { $push: { steps: { date: stepDate, title, comment, status, color, duration } } },
          { new: true, runValidators: true }
        );
        if (!supply) return res.status(404).json({ error: 'Supply not found.' });
        return res.json(supply);
      } catch (error) {
        return res.status(400).json({ error: 'Supply could not be updated.' });
      }
    })

    .patch(verifyToken, checkRole(['admin', 'manager']), async function(req, res){
      const updates = {};
      if (req.body.title !== undefined) {
        if (typeof req.body.title !== 'string' || !req.body.title.trim()) return res.status(400).json({ error: 'Title is required.' });
        updates.title = req.body.title.trim();
      }
      if (req.body.product !== undefined) {
        if (typeof req.body.product !== 'string' || !req.body.product.trim()) return res.status(400).json({ error: 'Product is required.' });
        updates.product = req.body.product.trim();
      }
      for (const field of ['country']) {
        if (req.body[field] !== undefined) {
          if (typeof req.body[field] !== 'string') return res.status(400).json({ error: `${field} must be text.` });
          updates[field] = req.body[field].trim();
        }
      }
      if (req.body.status !== undefined) {
        if (!supplyStatuses.includes(req.body.status)) return res.status(400).json({ error: 'Supply status is invalid.' });
        updates.status = req.body.status;
      }
      if (req.body.quantity !== undefined) {
        const quantity = Number(req.body.quantity);
        if (!Number.isInteger(quantity) || quantity < 0) return res.status(400).json({ error: 'Quantity must be a non-negative integer.' });
        updates.quantity = quantity;
      }
      if (!Object.keys(updates).length) return res.status(400).json({ error: 'No supply fields were provided.' });
      try {
        const supply = await Supply.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true });
        if (!supply) return res.status(404).json({ error: 'Supply not found.' });
        return res.json(supply);
      } catch (error) {
        return res.status(400).json({ error: 'Supply could not be updated.' });
      }
    })

    .delete(verifyToken, checkRole(['admin', 'manager']), async function(req, res){
      try {
        const supply = await Supply.findByIdAndDelete(req.params.id);
        if (!supply) return res.status(404).json({ error: 'Supply not found.' });
        return res.json({ message: 'Supply deleted.' });
      } catch (err) {
        return res.status(400).json({ error: 'Supply id is invalid.' });
      }
    });

  app.patch('/api/supply/:id/steps/:stepId', verifyToken, checkRole(['admin', 'manager']), async function(req, res){
    const { id, stepId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(stepId)) {
      return res.status(400).json({ error: 'Supply or step id is invalid.' });
    }

    const date = new Date(req.body.date);
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const comment = req.body.comment === undefined ? '' : req.body.comment;
    const status = req.body.status;
    const color = req.body.color || DEFAULT_STEP_COLOR;
    const duration = Number(req.body.duration);
    if (!req.body.date || Number.isNaN(date.getTime())) return res.status(400).json({ error: 'A valid step date is required.' });
    if (!title) return res.status(400).json({ error: 'Step title is required.' });
    if (typeof comment !== 'string') return res.status(400).json({ error: 'Step comment must be text.' });
    if (!stepStatuses.includes(status)) return res.status(400).json({ error: 'Step status is invalid.' });
    if (!STEP_COLORS.includes(color)) return res.status(400).json({ error: 'Step color is invalid.' });
    if (!Number.isInteger(duration) || duration < 0) return res.status(400).json({ error: 'Duration must be a non-negative integer.' });

    try {
      const supply = await Supply.findById(id);
      if (!supply) return res.status(404).json({ error: 'Supply not found.' });
      const step = supply.steps.id(stepId);
      if (!step) return res.status(404).json({ error: 'Step not found.' });
      Object.assign(step, { date, title, comment, status, color, duration });
      await supply.save();
      return res.json(supply);
    } catch (error) {
      console.error('Unable to update supply step:', error);
      return res.status(400).json({ error: 'Step could not be updated.' });
    }
  });

  app.delete('/api/supply/:id/steps/:stepId', verifyToken, checkRole(['admin', 'manager']), async function(req, res){
    const { id, stepId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(stepId)) {
      return res.status(400).json({ error: 'Supply or step id is invalid.' });
    }

    try {
      const supply = await Supply.findById(id);
      if (!supply) return res.status(404).json({ error: 'Supply not found.' });
      const step = supply.steps.id(stepId);
      if (!step) return res.status(404).json({ error: 'Step not found.' });
      step.deleteOne();
      await supply.save();
      return res.json(supply);
    } catch (error) {
      console.error('Unable to delete supply step:', error);
      return res.status(500).json({ error: 'Step could not be deleted.' });
    }
  });
  
};
