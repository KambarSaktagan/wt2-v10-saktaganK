'use strict';

// Domain errors. They carry a name and an optional `details` object,
// but never an HTTP status code: middlewares/error-handler.js maps names to statuses.

class DomainError extends Error {
  constructor(message, details) {
    super(message);
    this.name = this.constructor.name;
    this.code = this.constructor.name;
    if (details) {
      this.details = details;
    }
  }
}

class ValidationError extends DomainError {}
class NotFoundError extends DomainError {}
class ConflictError extends DomainError {}

module.exports = { DomainError, ValidationError, NotFoundError, ConflictError };
