const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_EMAIL_LENGTH = 180
const MAX_PASSWORD_BYTES = 72
const MAX_LOGIN_PASSWORD_BYTES = 1024

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function normalizeEmail(value) {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  return email.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(email) ? email : null
}

export function isValidRegistrationPassword(value) {
  return typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length >= 8 &&
    Buffer.byteLength(value, 'utf8') <= MAX_PASSWORD_BYTES
}

export function validateRegistrationInput(body) {
  if (!isObject(body)) return null
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = normalizeEmail(body.email)
  const password = body.password

  if (name.length < 2 || name.length > 120 || !email ||
      !isValidRegistrationPassword(password)) {
    return null
  }
  return { name, email, password }
}

export function validateLoginInput(body) {
  if (!isObject(body)) return null
  const email = normalizeEmail(body.email)
  const password = body.password

  if (!email || typeof password !== 'string' || password.length === 0 ||
      Buffer.byteLength(password, 'utf8') > MAX_LOGIN_PASSWORD_BYTES) {
    return null
  }
  return { email, password }
}
