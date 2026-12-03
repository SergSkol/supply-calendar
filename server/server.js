'use strict';

const express     = require('express');
const bodyParser  = require('body-parser');
const path        = require('path');

const projectRoot = path.resolve(__dirname, '..');
require('dotenv').config({ path: path.join(projectRoot, '.env') });

const apiRoutes         = require('./routes/api.js');
const mongoose          = require('mongoose');

const app = express();

app.use('/public', express.static(path.join(projectRoot, 'public')));

// Connect to database
mongoose
.connect(process.env.DB, {
  useNewUrlParser: true, 
  useUnifiedTopology: true })
.then(() => console.log("Database connected"))
.catch(err => console.log(err));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

//Index page (static HTML)
app.route('/')
  .get(function (req, res) {
    res.sendFile(path.join(projectRoot, 'public', 'index.html'));
  });

//Routing for API 
apiRoutes(app);  
    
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
