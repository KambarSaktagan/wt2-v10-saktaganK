'use strict';

// Creates and configures the Express app. No listen() here (see server.js),
// so tests can import the app directly.

const path = require('node:path');
const express = require('express');

const profile = require('./lib/profile');
const logger = require('./middlewares/logger');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');
const pagesRoutes = require('./routes/pages.routes');
const coursesRoutes = require('./routes/courses.routes');
const calculatorRoutes = require('./routes/calculator.routes');
const apiRoutes = require('./routes/api.routes');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');
app.locals.profile = profile;

// 1. Parsers and static files
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 2. Request logger
app.use(logger);

// 3. Routes
app.use('/', pagesRoutes);
app.use('/courses', coursesRoutes);
app.use('/calculator', calculatorRoutes);
app.use('/api', apiRoutes);

// 4. 404 for anything that did not match
app.use(notFound);

// 5. Central error handler (4 parameters)
app.use(errorHandler);

module.exports = app;
