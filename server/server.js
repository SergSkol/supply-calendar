'use strict';

const express     = require('express');
const bodyParser  = require('body-parser');
const path        = require('path');

const projectRoot = path.resolve(__dirname, '..');
require('dotenv').config({ path: path.join(projectRoot, '.env') });

const apiRoutes         = require('./routes/api.js');
const mongoose          = require('mongoose');
const Supply            = require('./models/supply');

const app = express();

app.use('/public', express.static(path.join(projectRoot, 'public')));
app.use(express.static(path.join(projectRoot, 'dist')));

// Connect to database
const databaseReady = mongoose
.connect(process.env.DB, {
  useNewUrlParser: true, 
  useUnifiedTopology: true })
.then(async () => {
  console.log('Database connected');
  await Supply.migrateLegacySteps();
  console.log('Legacy step migration complete');
});
databaseReady.catch(err => console.error('Database connection or migration failed:', err));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use('/api', function (req, res, next) {
  databaseReady.then(() => next()).catch(() => {
    res.status(503).json({ error: 'Database is not available.' });
  });
});

//Index page (static HTML)
app.route('/')
  .get(function (req, res) {
    res.sendFile(path.join(projectRoot, 'dist', 'index.html'));
  });

//Routing for API 
apiRoutes(app);  

// Serve the React application for client-side routes.
app.get('*', function (req, res, next) {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(projectRoot, 'dist', 'index.html'));
});
    
//404 Not Found Middleware
app.use(function(req, res, next) {
  res.status(404)
    .type('text')
    .send('Not Found');
});

//Start our server and tests!
const listener = app.listen(process.env.PORT || 3000, function () {
  console.log('Your app is listening on port ' + listener.address().port);
});

module.exports = app; //for unit/functional testing
