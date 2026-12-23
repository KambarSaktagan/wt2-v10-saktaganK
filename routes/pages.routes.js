'use strict';

const express = require('express');
const profile = require('../lib/profile');

const router = express.Router();

router.get('/', (req, res) => {
  res.render('home', { title: 'Home' });
});

router.get('/about', (req, res) => {
  res.render('about', { title: 'About', profile });
});

module.exports = router;
