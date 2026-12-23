'use strict';

const coursesService = require('../services/courses.service');

// Loads the course for every /:id route. A missing id makes the service throw
// NotFoundError; Express 5 forwards the rejected promise to error-handler.js.
async function loadItem(req, res, next) {
  const item = await coursesService.getCourseById(req.params.id);
  req.item = item;
  res.locals.item = item;
  next();
}

module.exports = loadItem;
