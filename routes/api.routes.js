'use strict';

// Read-only JSON API. Uses the same controllers as the HTML pages.

const express = require('express');
const courses = require('../controllers/courses.controller');
const calculator = require('../controllers/calculator.controller');
const loadItem = require('../middlewares/load-item');

const router = express.Router();

router.get('/courses', courses.list);
router.get('/courses/:id', loadItem, courses.show);
router.get('/calculate', calculator.apiCalculate);

module.exports = router;
