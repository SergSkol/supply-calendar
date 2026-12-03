'use strict';

const Supply = require("../models/supply");
const authRoutes = require('./auth');
const dashboardRoutes = require('./dashboardRoutes');
const { verifyToken, checkRole } = require('../middleware/authMiddleware');

module.exports = function (app) {
  authRoutes(app);
  dashboardRoutes(app);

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
      if (!title) return res.status(400).json({ error: 'Supply title is required.' });
      try {
        const supply = await new Supply({ title }).save();
        return res.status(201).json(supply);
      } catch (error) {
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
      const { step } = req.body;
      if (!step || Number.isNaN(Date.parse(step))) return res.status(400).json({ error: 'A valid step date is required.' });
      try {
        const supply = await Supply.findByIdAndUpdate(req.params.id, { $push: { steps: new Date(step) } }, { new: true, runValidators: true });
        if (!supply) return res.status(404).json({ error: 'Supply not found.' });
        return res.json(supply);
      } catch (error) {
        return res.status(400).json({ error: 'Supply could not be updated.' });
      }
    })

    .patch(verifyToken, checkRole(['admin', 'manager']), async function(req, res){
      const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      if (!title) return res.status(400).json({ error: 'Supply title is required.' });
      try {
        const supply = await Supply.findByIdAndUpdate(req.params.id, { $set: { title } }, { new: true, runValidators: true });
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
  
};
