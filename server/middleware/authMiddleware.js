'use strict';

const jwt = require('jsonwebtoken');
const User = require('../models/user');

async function verifyToken(req, res, next) {
  const authorization = req.get('Authorization') || '';
  const match = authorization.match(/^Bearer\s+([^\s]+)$/i);

  if (!match) {
    return res.status(401).json({ error: 'Authorization token is required.' });
  }
  if (!process.env.JWT_SECRET) {
    console.error('Authorization failed: JWT_SECRET is not configured.');
    return res.status(500).json({ error: 'Authorization is not configured.' });
  }

  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET);
    const id = payload.userId || payload.id || payload.sub;
    if (!id) {
      return res.status(401).json({ error: 'Authorization token is invalid.' });
    }

    const account = await User.findById(id).select('role').lean();
    if (!account) return res.status(401).json({ error: 'Account no longer exists.' });

    req.user = { id, role: account.role };
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Authorization token is invalid or expired.' });
    }
    console.error('Authorization failed:', error);
    return res.status(500).json({ error: 'Authorization could not be checked.' });
  }
}

function checkRole(allowedRoles) {
  if (!Array.isArray(allowedRoles)) {
    throw new TypeError('checkRole expects an array of allowed roles.');
  }

  return function (req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication is required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: your role cannot access this resource.' });
    }
    return next();
  };
}

module.exports = { verifyToken, checkRole };
