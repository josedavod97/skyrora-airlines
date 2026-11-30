import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import { neon } from '@neondatabase/serverless'

const app = express()
const port = process.env.PORT || 4000
const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null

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

app.get('/api/health', async (_req, res) => {
  try {
    if (!sql) return res.json({ status: 'ok', database: 'not configured' })
    await sql`SELECT 1`
    res.json({ status: 'ok', database: 'connected' })
  } catch (error) {
    res.status(503).json({ status: 'error', database: 'unavailable' })
  }
})

app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body
  if (!name?.trim() || !email?.trim() || password?.length < 6) {
    return res.status(400).json({ error: 'Completa todos los campos con una contraseña de al menos 6 caracteres.' })
  }
  if (!sql) return res.status(503).json({ error: 'Configura DATABASE_URL en backend/.env' })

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
    if (error?.detail?.includes('already exists')) {
      return res.status(409).json({ error: 'Ya existe una cuenta con este correo.' })
    }
    console.error(error)
    res.status(500).json({ error: 'No fue posible crear la cuenta.' })
  }
})

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body
  if (!email?.trim() || !password) {
    return res.status(400).json({ error: 'Ingresa tu correo y contraseña.' })
  }
  if (!sql) return res.status(503).json({ error: 'Configura DATABASE_URL en backend/.env' })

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
    const { password_hash, ...user } = rows[0]
    res.json({ user })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'No fue posible iniciar sesión.' })
  }
})

ensureUsersTable().catch(error => console.error('Users table setup failed:', error.message))

app.listen(port, () => {
  console.log(`Skyrora API listening on http://localhost:${port}`)
})
