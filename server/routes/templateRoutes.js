'use strict';

const mongoose = require('mongoose');
const Supply = require('../models/supply');
const SupplyTemplate = require('../models/supplyTemplate');
const { verifyToken, checkRole } = require('../middleware/authMiddleware');
const { STEP_COLORS, DEFAULT_STEP_COLOR } = require('../constants/stepColors');

const templateManagers = [checkRole(['admin', 'manager'])];
const supplyReaders = [checkRole(['admin', 'manager', 'viewer'])];

module.exports = function (app) {
  app.get('/api/templates', verifyToken, ...supplyReaders, async (req, res) => {
    try {
      const templates = await SupplyTemplate.find().sort({ title: 1 }).lean();
      return res.json(templates);
    } catch (error) {
      console.error('Unable to load supply templates:', error);
      return res.status(500).json({ error: 'Templates could not be loaded.' });
    }
  });

  app.post('/api/templates', verifyToken, ...templateManagers, async (req, res) => {
    const { title, product, country = '', steps } = req.body;
    if (typeof title !== 'string' || !title.trim()) return res.status(400).json({ error: 'Template title is required.' });
    if (typeof product !== 'string' || !product.trim()) return res.status(400).json({ error: 'Product is required.' });
    if (typeof country !== 'string') {
      return res.status(400).json({ error: 'Country must be text.' });
    }
    if (!Array.isArray(steps) || steps.length === 0) {
      return res.status(400).json({ error: 'Add at least one template step.' });
    }

    const normalizedSteps = [];
    for (const step of steps) {
      if (!step || typeof step !== 'object' || Array.isArray(step)) {
        return res.status(400).json({ error: 'Every step must be an object.' });
      }
      const stepTitle = typeof step.title === 'string' ? step.title.trim() : '';
      const comment = step.comment === undefined ? '' : step.comment;
      const duration = Number(step.duration);
      const color = step.color || DEFAULT_STEP_COLOR;
      if (!stepTitle) return res.status(400).json({ error: 'Every step needs a title.' });
      if (typeof comment !== 'string') return res.status(400).json({ error: 'Step comment must be text.' });
      if (!STEP_COLORS.includes(color)) return res.status(400).json({ error: 'Step color is invalid.' });
      if (!Number.isInteger(duration) || duration < 0) {
        return res.status(400).json({ error: 'Step duration must be a non-negative integer.' });
      }
      normalizedSteps.push({ title: stepTitle, comment: comment.trim(), status: 'planned', color, duration });
    }

    try {
      const template = await new SupplyTemplate({
        title: title.trim(),
        product: product.trim(),
        country: country.trim(),
        status: 'draft',
        quantity: 0,
        steps: normalizedSteps
      }).save();
      return res.status(201).json(template);
    } catch (error) {
      if (error.name === 'ValidationError') return res.status(400).json({ error: 'Template data is invalid.' });
      console.error('Unable to create supply template:', error);
      return res.status(500).json({ error: 'Template could not be created.' });
    }
  });

  app.patch('/api/templates/:id', verifyToken, ...templateManagers, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Template id is invalid.' });
    const { title, product, country = '', steps } = req.body;
    if (typeof title !== 'string' || !title.trim()) return res.status(400).json({ error: 'Template title is required.' });
    if (typeof product !== 'string' || !product.trim()) return res.status(400).json({ error: 'Product is required.' });
    if (typeof country !== 'string') {
      return res.status(400).json({ error: 'Country must be text.' });
    }
    if (!Array.isArray(steps) || steps.length === 0) {
      return res.status(400).json({ error: 'Add at least one template step.' });
    }

    const normalizedSteps = [];
    for (const step of steps) {
      if (!step || typeof step !== 'object' || Array.isArray(step)) {
        return res.status(400).json({ error: 'Every step must be an object.' });
      }
      const stepTitle = typeof step.title === 'string' ? step.title.trim() : '';
      const comment = step.comment === undefined ? '' : step.comment;
      const duration = Number(step.duration);
      const color = step.color || DEFAULT_STEP_COLOR;
      if (!stepTitle) return res.status(400).json({ error: 'Every step needs a title.' });
      if (typeof comment !== 'string') return res.status(400).json({ error: 'Step comment must be text.' });
      if (!STEP_COLORS.includes(color)) return res.status(400).json({ error: 'Step color is invalid.' });
      if (!Number.isInteger(duration) || duration < 0) {
        return res.status(400).json({ error: 'Step duration must be a non-negative integer.' });
      }
      normalizedSteps.push({ title: stepTitle, comment: comment.trim(), status: 'planned', color, duration });
    }

    try {
      const template = await SupplyTemplate.findByIdAndUpdate(req.params.id, {
        title: title.trim(),
        product: product.trim(),
        country: country.trim(),
        status: 'draft',
        quantity: 0,
        steps: normalizedSteps
      }, { new: true, runValidators: true });
      if (!template) return res.status(404).json({ error: 'Template not found.' });
      return res.json(template);
    } catch (error) {
      if (error.name === 'ValidationError') return res.status(400).json({ error: 'Template data is invalid.' });
      console.error('Unable to update supply template:', error);
      return res.status(500).json({ error: 'Template could not be updated.' });
    }
  });

  app.delete('/api/templates/:id', verifyToken, ...templateManagers, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Template id is invalid.' });
    try {
      const template = await SupplyTemplate.findByIdAndDelete(req.params.id);
      if (!template) return res.status(404).json({ error: 'Template not found.' });
      return res.json({ message: 'Template deleted.' });
    } catch (error) {
      console.error('Unable to delete supply template:', error);
      return res.status(500).json({ error: 'Template could not be deleted.' });
    }
  });

  app.post('/api/templates/:id/apply', verifyToken, ...templateManagers, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Template id is invalid.' });
    const { startDate } = req.body;
    const firstDate = new Date(`${startDate}T00:00:00.000Z`);
    if (typeof startDate !== 'string' || Number.isNaN(firstDate.getTime()) || firstDate.toISOString().slice(0, 10) !== startDate) {
      return res.status(400).json({ error: 'Choose a valid date for the first step.' });
    }

    try {
      const template = await SupplyTemplate.findById(req.params.id).lean();
      if (!template) return res.status(404).json({ error: 'Template not found.' });

      let previousDate = firstDate;
      const steps = template.steps.map((step, index) => {
        const date = index === 0
          ? firstDate
          : new Date(previousDate.getTime() + step.duration * 86400000);
        previousDate = date;
        return {
          title: step.title,
          status: 'planned',
          color: step.color || DEFAULT_STEP_COLOR,
          duration: step.duration,
          comment: step.comment || '',
          date
        };
      });

      const supply = await new Supply({
        title: template.title,
        product: template.product,
        country: template.country,
        status: 'draft',
        quantity: 0,
        steps
      }).save();
      return res.status(201).json(supply);
    } catch (error) {
      console.error('Unable to apply supply template:', error);
      return res.status(500).json({ error: 'Template could not be applied.' });
    }
  });
};
