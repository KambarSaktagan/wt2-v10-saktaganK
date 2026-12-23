'use strict';

// Small progressive enhancements. No inline handlers in the HTML.

// 1. Confirm before submitting any form marked with data-confirm (e.g. delete a course).
document.addEventListener('submit', function (event) {
  var form = event.target;
  if (form instanceof HTMLFormElement && form.dataset.confirm) {
    if (!window.confirm(form.dataset.confirm)) {
      event.preventDefault();
    }
  }
});

// 2. GPA calculator: add / remove course rows (max 20, min 1).
document.addEventListener('DOMContentLoaded', function () {
  var rows = document.getElementById('rows');
  var addButton = document.getElementById('add-course');
  var removeButton = document.getElementById('remove-course');
  if (!rows || !addButton || !removeButton) {
    return;
  }

  addButton.addEventListener('click', function () {
    var all = rows.querySelectorAll('.course-row');
    if (all.length >= 20) {
      return;
    }
    var n = all.length; // index of the new row
    var copy = all[all.length - 1].cloneNode(true);

    copy.querySelectorAll('.error').forEach(function (el) { el.remove(); });
    copy.querySelector('.row-title').textContent = 'Course ' + (n + 1);
    copy.querySelectorAll('input').forEach(function (input) {
      input.value = '';
      input.removeAttribute('required');
      input.removeAttribute('aria-describedby');
      input.removeAttribute('aria-invalid');
      input.id = input.name + '-' + n;
    });
    copy.querySelectorAll('label').forEach(function (label) {
      label.setAttribute('for', label.getAttribute('for').replace(/-\d+$/, '-' + n));
    });
    rows.appendChild(copy);
  });

  removeButton.addEventListener('click', function () {
    var all = rows.querySelectorAll('.course-row');
    if (all.length > 1) {
      all[all.length - 1].remove();
    }
  });
});
