import assert from 'node:assert/strict';
import { z } from 'zod';
import { AppError } from '../src/utils/AppError.js';
import { errorHandler } from '../src/middlewares/error.js';

function runError(err) {
  let statusCode = 0;
  let body = null;
  const res = {
    headersSent: false,
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };
  errorHandler(err, {}, res, () => {});
  return { statusCode, body };
}

// 1. ZodError -> 400 VALIDATION_ERROR with details
let zodErr;
try {
  z.object({ name: z.string().min(3) }).parse({ name: 'a' });
} catch (e) {
  zodErr = e;
}
const r1 = runError(zodErr);
assert.equal(r1.statusCode, 400);
assert.equal(r1.body.success, false);
assert.equal(r1.body.error.code, 'VALIDATION_ERROR');
assert.ok(Array.isArray(r1.body.error.details));

// 2. Mongoose CastError -> 400 VALIDATION_ERROR
const r2 = runError({ name: 'CastError', path: '_id' });
assert.equal(r2.statusCode, 400);
assert.equal(r2.body.error.code, 'VALIDATION_ERROR');

// 3. Mongo duplicate key -> 409 CONFLICT
const r3 = runError({ code: 11000, keyValue: { email: 'a@b.com' } });
assert.equal(r3.statusCode, 409);
assert.equal(r3.body.error.code, 'CONFLICT');

// 4. Operational AppError -> preserves status & code
const r4 = runError(new AppError(403, 'FORBIDDEN', 'Denied'));
assert.equal(r4.statusCode, 403);
assert.equal(r4.body.error.code, 'FORBIDDEN');

// 5. Unexpected 500 -> hides internal details
const r5 = runError(new Error('secret db string'));
assert.equal(r5.statusCode, 500);
assert.equal(r5.body.success, false);
assert.doesNotMatch(r5.body.error.message, /secret db string/);

console.log('test-error-handler passed!');
