'use strict';

const express = require('express');
const calculator = require('../controllers/calculator.controller');

const router = express.Router();

router.get('/', calculator.showForm);
router.post('/', calculator.submit);

module.exports = router;
