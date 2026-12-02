import assert from 'node:assert/strict'
import test from 'node:test'
import {
  normalizeEmail,
  validateLoginInput,
  validateRegistrationInput,
} from '../src/auth-validation.js'

test('normalizes valid emails and rejects malformed or oversized ones', () => {
  assert.equal(normalizeEmail('  Person@Example.com '), 'person@example.com')
  assert.equal(normalizeEmail('not-an-email'), null)
  assert.equal(normalizeEmail(`${'a'.repeat(175)}@test.com`), null)
  assert.equal(normalizeEmail(null), null)
})

test('registration validates and normalizes user fields without accepting a role', () => {
  assert.deepEqual(
    validateRegistrationInput({
      name: '  Ana Pérez  ',
      email: 'ANA@EXAMPLE.COM',
      password: 'secure-pass-123',
      role: 'admin',
    }),
    { name: 'Ana Pérez', email: 'ana@example.com', password: 'secure-pass-123' },
  )
  assert.equal(validateRegistrationInput({ name: 'A', email: 'a@example.com', password: '12345678' }), null)
  assert.equal(validateRegistrationInput({ name: 'Ana', email: 'a@example.com', password: 'short' }), null)
  assert.equal(validateRegistrationInput({ name: 'Ana', email: 'a@example.com', password: 'ñ'.repeat(37) }), null)
  assert.equal(validateRegistrationInput([]), null)
})

test('login accepts existing non-empty passwords but rejects malformed input', () => {
  assert.deepEqual(
    validateLoginInput({ email: 'USER@example.com', password: 'legacy' }),
    { email: 'user@example.com', password: 'legacy' },
  )
  assert.equal(validateLoginInput({ email: 'user@example.com', password: 'x'.repeat(74) }).password.length, 74)
  assert.equal(validateLoginInput({ email: 'bad', password: 'secret' }), null)
  assert.equal(validateLoginInput({ email: 'user@example.com', password: '' }), null)
  assert.equal(validateLoginInput({ email: 'user@example.com', password: 'ñ'.repeat(513) }), null)
  assert.equal(validateLoginInput(null), null)
})
