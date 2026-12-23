'use strict';

const express = require('express');
const courses = require('../controllers/courses.controller');
const loadItem = require('../middlewares/load-item');
const { validate, courseSchema } = require('../middlewares/validate');

const router = express.Router();

router.get('/', courses.list);
router.get('/new', courses.newForm); // must stay before /:id
router.post('/', validate(courseSchema), courses.create);
router.get('/:id', loadItem, courses.show);
router.get('/:id/edit', loadItem, courses.editForm);
router.post('/:id', loadItem, validate(courseSchema), courses.update);
router.post('/:id/delete', loadItem, courses.remove);

module.exports = router;
