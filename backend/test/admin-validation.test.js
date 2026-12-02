import assert from 'node:assert/strict'
import test from 'node:test'
import { validateDestinationImageInput } from '../src/admin-validation.js'

test('accepts HTTPS image URLs and normalizes surrounding whitespace', () => {
  assert.deepEqual(
    validateDestinationImageInput({ image: '  https://images.example.com/city.jpg?size=large  ' }),
    { image: 'https://images.example.com/city.jpg?size=large' },
  )
})

test('rejects missing, non-HTTPS, malformed, credentialed, and oversized image URLs', () => {
  assert.equal(validateDestinationImageInput(null), null)
  assert.equal(validateDestinationImageInput({ image: '' }), null)
  assert.equal(validateDestinationImageInput({ image: '/city.jpg' }), null)
  assert.equal(validateDestinationImageInput({ image: 'http://images.example.com/city.jpg' }), null)
  assert.equal(validateDestinationImageInput({ image: 'javascript:alert(1)' }), null)
  assert.equal(validateDestinationImageInput({ image: 'https://user:pass@images.example.com/city.jpg' }), null)
  assert.equal(validateDestinationImageInput({ image: `https://example.com/${'a'.repeat(2048)}` }), null)
})
