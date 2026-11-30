import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { neon } from '@neondatabase/serverless'

const app = express()
const port = process.env.PORT || 4000
const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null
const roles = ['user', 'admin', 'lector']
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

app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body
  if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' ||
      !email.trim() || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Completa todos los campos con una contraseña de al menos 6 caracteres.' })
  }
  if (!sql) return res.status(503).json({ error: 'Configura DATABASE_URL en el servidor.' })

  try {
    await ensureUsersTable()
    const normalizedEmail = email.trim().toLowerCase()
    const passwordHash = await bcrypt.hash(password, 12)
    const rows = await sql`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (${name.trim()}, ${normalizedEmail}, ${passwordHash}, 'user')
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
  const { email, password } = req.body
  if (typeof email !== 'string' || !email.trim() ||
      typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Ingresa tu correo y contraseña.' })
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
      WHERE email = ${email.trim().toLowerCase()}
      LIMIT 1
    `
    if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) {
      return res.status(401).json({ error: 'Correo o contraseña incorrectos.' })
    }
    if (!roles.includes(rows[0].role)) {
      return res.status(403).json({ error: 'La cuenta tiene un rol no reconocido.' })
    }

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

ensureUsersTable().catch(error => console.error('Users table setup failed:', error.message))

app.listen(port, () => {
  console.log(`Skyrora API listening on http://localhost:${port}`)
})
