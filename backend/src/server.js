import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { neon } from '@neondatabase/serverless'
import {
  isValidRegistrationPassword,
  normalizeEmail,
  validateLoginInput,
  validateRegistrationInput,
} from './auth-validation.js'
import { validateDestinationImageInput } from './admin-validation.js'

const app = express()
const port = process.env.PORT || 4000
const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null
const roles = ['user', 'admin', 'lector']
const initialDestinations = [
  { city: 'Bogotá', country: 'Colombia', code: 'BOG', image: 'https://images.unsplash.com/photo-1720067392108-89b9485aa090?auto=format&fit=crop&w=1200&q=85' },
  { city: 'Cartagena', country: 'Colombia', code: 'CTG', image: 'https://images.unsplash.com/photo-1534943441045-1009d7cb0bb9?auto=format&fit=crop&w=1200&q=85' },
  { city: 'Ciudad de México', country: 'México', code: 'MEX', image: 'https://images.unsplash.com/photo-1547686669-9a8cb1a22d91?auto=format&fit=crop&w=1200&q=85' },
]
const legacyDestinationImages = {
  BOG: ['https://images.unsplash.com/photo-1576487248805-cf45f6bcc67f?auto=format&fit=crop&w=900&q=85'],
  CTG: [
    'https://images.unsplash.com/photo-1583531352510-fff2b1c5c3b9?auto=format&fit=crop&w=900&q=85',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85',
  ],
  MEX: ['https://images.unsplash.com/photo-1518638150340-f706e86654de?auto=format&fit=crop&w=900&q=85'],
}
const jwtOptions = {
  issuer: 'skyrora-api',
  audience: 'skyrora-web',
}

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }))
app.use(express.json())

async function ensureUsersTable() {
  if (!sql) return
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(180) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'user',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `
  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'user'
  `
}

async function ensureAdminAccount() {
  if (!sql || (!process.env.ADMIN_EMAIL && !process.env.ADMIN_PASSWORD)) return

  const email = normalizeEmail(process.env.ADMIN_EMAIL)
  const password = process.env.ADMIN_PASSWORD
  if (!email || !isValidRegistrationPassword(password)) {
    throw new Error('ADMIN_EMAIL y ADMIN_PASSWORD deben estar configurados con valores válidos.')
  }

  const passwordHash = await bcrypt.hash(password, 12)
  await sql`
    INSERT INTO users (name, email, password_hash, role)
    VALUES ('Administrador', ${email}, ${passwordHash}, 'admin')
    ON CONFLICT (email) DO UPDATE
    SET password_hash = ${passwordHash}, role = 'admin'
  `
}

async function ensureAdminTables() {
  if (!sql) return

  await sql`
    CREATE TABLE IF NOT EXISTS login_events (
      id BIGSERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      logged_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    CREATE INDEX IF NOT EXISTS login_events_logged_in_at_idx
    ON login_events (logged_in_at DESC)
  `
  await sql`
    CREATE TABLE IF NOT EXISTS destinations (
      code VARCHAR(10) PRIMARY KEY,
      city VARCHAR(120) NOT NULL,
      country VARCHAR(120) NOT NULL,
      image_url TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `

  for (const destination of initialDestinations) {
    await sql`
      INSERT INTO destinations (code, city, country, image_url)
      VALUES (${destination.code}, ${destination.city}, ${destination.country}, ${destination.image})
      ON CONFLICT (code) DO NOTHING
    `

    for (const legacyImage of legacyDestinationImages[destination.code] || []) {
      await sql`
        UPDATE destinations
        SET image_url = ${destination.image}, updated_at = NOW()
        WHERE code = ${destination.code} AND image_url = ${legacyImage}
      `
    }
  }
}

async function authenticate(req, res, next) {
  if (!sql || !process.env.JWT_SECRET) {
    return res.status(503).json({ error: 'La autenticación no está configurada en el servidor.' })
  }

  const [scheme, token] = (req.get('authorization') || '').split(' ')
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Debes iniciar sesión para continuar.' })
  }

  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, jwtOptions)
  } catch {
    return res.status(401).json({ error: 'La sesión expiró o no es válida. Inicia sesión nuevamente.' })
  }

  if (typeof payload === 'string' || !/^\d+$/.test(payload.sub || '')) {
    return res.status(401).json({ error: 'La sesión no es válida.' })
  }

  try {
    const rows = await sql`
      SELECT id, name, email, role
      FROM users
      WHERE id = ${Number(payload.sub)}
      LIMIT 1
    `
    if (!rows[0] || !roles.includes(rows[0].role)) {
      return res.status(401).json({ error: 'La cuenta o el rol ya no son válidos.' })
    }
    req.user = rows[0]
    next()
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'No fue posible validar la sesión.' })
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Tu rol no tiene permiso para esta acción.' })
    }
    next()
  }
}

app.get('/api/health', async (_req, res) => {
  try {
    if (!sql) return res.json({ status: 'ok', database: 'not configured' })
    await sql`SELECT 1`
    res.json({ status: 'ok', database: 'connected' })
  } catch {
    res.status(503).json({ status: 'error', database: 'unavailable' })
  }
})

app.get('/api/destinations', async (_req, res) => {
  if (!sql) return res.status(503).json({ error: 'Configura DATABASE_URL en el servidor.' })

  try {
    const destinations = await sql`
      SELECT code, city, country, image_url AS image
      FROM destinations
      ORDER BY city
    `
    res.json({ destinations })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'No fue posible cargar los destinos.' })
  }
})

app.post('/api/register', async (req, res) => {
  const input = validateRegistrationInput(req.body)
  if (!input) {
    return res.status(400).json({
      error: 'Ingresa un nombre de 2 a 120 caracteres, un correo válido y una contraseña de 8 a 72 bytes.',
    })
  }
  if (!sql) return res.status(503).json({ error: 'Configura DATABASE_URL en el servidor.' })

  try {
    await ensureUsersTable()
    const passwordHash = await bcrypt.hash(input.password, 12)
    const rows = await sql`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (${input.name}, ${input.email}, ${passwordHash}, 'user')
      RETURNING id, name, email, role, created_at
    `
    res.status(201).json({ user: rows[0] })
  } catch (error) {
    if (error?.code === '23505') {
      return res.status(409).json({ error: 'Ya existe una cuenta con este correo.' })
    }
    console.error(error)
    res.status(500).json({ error: 'No fue posible crear la cuenta.' })
  }
})

app.post('/api/login', async (req, res) => {
  const input = validateLoginInput(req.body)
  if (!input) {
    return res.status(400).json({
      error: 'Ingresa un correo válido y una contraseña de hasta 1024 bytes.',
    })
  }
  if (!sql) return res.status(503).json({ error: 'Configura DATABASE_URL en el servidor.' })
  if (!process.env.JWT_SECRET) {
    return res.status(503).json({ error: 'Configura JWT_SECRET en el servidor.' })
  }

  try {
    await ensureUsersTable()
    const rows = await sql`
      SELECT id, name, email, password_hash, role
      FROM users
      WHERE email = ${input.email}
      LIMIT 1
    `
    if (!rows[0] || !(await bcrypt.compare(input.password, rows[0].password_hash))) {
      return res.status(401).json({ error: 'Correo o contraseña incorrectos.' })
    }
    if (!roles.includes(rows[0].role)) {
      return res.status(403).json({ error: 'La cuenta tiene un rol no reconocido.' })
    }

    await sql`INSERT INTO login_events (user_id) VALUES (${rows[0].id})`

    const { password_hash, ...user } = rows[0]
    const token = jwt.sign({}, process.env.JWT_SECRET, {
      ...jwtOptions,
      subject: String(user.id),
      expiresIn: '1h',
    })
    res.json({ user, token })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'No fue posible iniciar sesión.' })
  }
})

app.get('/api/dashboard', authenticate, (req, res) => {
  const content = {
    user: {
      title: 'Espacio del pasajero',
      description: 'Consulta destinos y prepara tu próximo viaje.',
    },
    admin: {
      title: 'Panel de administración',
      description: 'Acceso de administrador verificado.',
    },
    lector: {
      title: 'Portal de lectura',
      description: 'Acceso de solo lectura verificado.',
    },
  }
  res.json({ user: req.user, ...content[req.user.role] })
})

app.get('/api/admin/users', authenticate, requireRole('admin'), async (_req, res) => {
  try {
    const users = await sql`
      SELECT id, name, email, role, created_at
      FROM users
      ORDER BY id
    `
    res.json({ users })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'No fue posible cargar los usuarios.' })
  }
})

app.get('/api/admin/logins', authenticate, requireRole('admin'), async (_req, res) => {
  try {
    const logins = await sql`
      SELECT login_events.id, users.name, users.email, users.role, login_events.logged_in_at
      FROM login_events
      JOIN users ON users.id = login_events.user_id
      ORDER BY login_events.logged_in_at DESC
      LIMIT 100
    `
    res.json({ logins })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'No fue posible cargar el historial de accesos.' })
  }
})

app.patch('/api/admin/destinations/:code', authenticate, requireRole('admin'), async (req, res) => {
  const input = validateDestinationImageInput(req.body)
  if (!input) {
    return res.status(400).json({ error: 'Ingresa una URL HTTPS válida de hasta 2048 caracteres.' })
  }

  try {
    const destinations = await sql`
      UPDATE destinations
      SET image_url = ${input.image}, updated_at = NOW()
      WHERE code = ${req.params.code}
      RETURNING code, city, country, image_url AS image
    `
    if (!destinations[0]) return res.status(404).json({ error: 'No se encontró ese destino.' })
    res.json({ destination: destinations[0] })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'No fue posible actualizar la imagen del destino.' })
  }
})

async function startServer() {
  try {
    await ensureUsersTable()
    await ensureAdminAccount()
    await ensureAdminTables()
  } catch (error) {
    console.error('Users table setup failed:', error.message)
  }

  app.listen(port, () => {
    console.log(`Skyrora API listening on http://localhost:${port}`)
  })
}

startServer()
