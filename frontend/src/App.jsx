import React, { useState } from 'react'
import {
  ArrowRight, CalendarDays, Check, ChevronDown, Globe2, LogOut,
  MapPin, Plane, Search, ShieldCheck, Ticket, UserRound, X
} from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'
const roleLabels = { user: 'Pasajero', admin: 'Administrador', lector: 'Lector' }
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function getAuthValidationError(mode, form) {
  const name = form.name.trim()
  const email = form.email.trim()

  if (mode === 'register' && (name.length < 2 || name.length > 120)) {
    return 'El nombre debe tener entre 2 y 120 caracteres.'
  }
  if (email.length > 180 || !emailPattern.test(email)) {
    return 'Ingresa un correo electrónico válido.'
  }
  const maxPasswordBytes = mode === 'register' ? 72 : 1024
  if (!form.password || new TextEncoder().encode(form.password).length > maxPasswordBytes) {
    return `La contraseña es obligatoria y no puede superar ${maxPasswordBytes} bytes.`
  }
  if (mode === 'register' && (form.password.trim().length === 0 || form.password.length < 8)) {
    return 'La contraseña debe tener al menos 8 caracteres.'
  }
  return ''
}

const destinations = [
  { city: 'Bogotá', country: 'Colombia', code: 'BOG', image: 'https://images.unsplash.com/photo-1576487248805-cf45f6bcc67f?auto=format&fit=crop&w=900&q=85' },
  { city: 'Cartagena', country: 'Colombia', code: 'CTG', image: 'https://images.unsplash.com/photo-1583531352510-fff2b1c5c3b9?auto=format&fit=crop&w=900&q=85' },
  { city: 'Ciudad de México', country: 'México', code: 'MEX', image: 'https://images.unsplash.com/photo-1518638150340-f706e86654de?auto=format&fit=crop&w=900&q=85' },
]

export default function App() {
  const [tripType, setTripType] = useState('redondo')
  const [origin, setOrigin] = useState('Bogotá')
  const [destination, setDestination] = useState('')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [session, setSession] = useState(null)
  const [dashboard, setDashboard] = useState(null)
  const [adminUsers, setAdminUsers] = useState([])
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submitAuth(event) {
    event.preventDefault()
    const validationError = getAuthValidationError(modal, form)
    if (validationError) {
      setFormError(validationError)
      return
    }
    setFormError('')
    setMessage('')
    setBusy(true)
    try {
      const response = await fetch(`${API_URL}/api/${modal}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'No fue posible continuar')

      if (modal === 'register') {
        setMessage('Cuenta creada con rol Pasajero. Ya puedes iniciar sesión.')
        setModal('login')
      } else {
        const role = data.user?.role
        if (!data.token || !['user', 'admin', 'lector'].includes(role)) {
          throw new Error('El servidor devolvió una sesión o un rol no válido.')
        }
        const dashboardResponse = await fetch(`${API_URL}/api/dashboard`, {
          headers: { Authorization: `Bearer ${data.token}` },
        })
        const dashboardData = await dashboardResponse.json()
        if (!dashboardResponse.ok) throw new Error(dashboardData.error || 'No se pudo validar el rol.')
        let users = []
        if (role === 'admin') {
          const usersResponse = await fetch(`${API_URL}/api/admin/users`, {
            headers: { Authorization: `Bearer ${data.token}` },
          })
          const usersData = await usersResponse.json()
          if (!usersResponse.ok) throw new Error(usersData.error || 'No se pudo abrir el panel de administración.')
          if (!Array.isArray(usersData.users)) throw new Error('El servidor devolvió una lista de usuarios no válida.')
          users = usersData.users
        }
        setSession({ user: data.user, token: data.token })
        setDashboard(dashboardData)
        setAdminUsers(users)
        setMessage(`Sesión validada: ${roleLabels[role]}`)
        setModal(null)
      }
      setForm({ name: '', email: '', password: '' })
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  function signOut() {
    setSession(null)
    setDashboard(null)
    setAdminUsers([])
    setMessage('Sesión cerrada')
  }

  function findFlights(event) {
    event.preventDefault()
    setMessage(destination ? `Búsqueda: ${origin} → ${destination}` : 'Selecciona un destino')
  }

  const isReader = session?.user.role === 'lector'

  return (
    <main>
      <header className="nav">
        <a className="brand" href="#" aria-label="Skyrora, inicio">
          <span className="brand-mark"><Plane size={20} /></span>
          <span>SKYRORA</span>
        </a>
        <nav aria-label="Navegación principal">
          <a href="#reservar">Reservar</a>
          <a href="#destinos">Destinos</a>
          <a href="#viajes">Mis viajes</a>
        </nav>
        <div className="nav-actions">
          <button className="language"><Globe2 size={16} /> ES <ChevronDown size={13} /></button>
          {session ? (
            <div className="account-actions">
              <span className="role-pill"><ShieldCheck size={15} />{roleLabels[session.user.role]}</span>
              <button className="account" onClick={signOut}><LogOut size={16} /> Salir</button>
            </div>
          ) : (
            <button className="account" onClick={() => { setModal('login'); setMessage(''); setFormError('') }}>
              <UserRound size={16} /> Mi cuenta
            </button>
          )}
        </div>
      </header>

      {session && dashboard && (
        <section className={`role-dashboard role-${session.user.role}`} id="viajes">
          <div className="role-icon"><ShieldCheck size={19} /></div>
          <div className="role-copy">
            <span className="role-caption">{roleLabels[session.user.role]} · {session.user.email}</span>
            <h2>{dashboard.title}</h2>
            <p>{dashboard.description}</p>
          </div>
          {session.user.role === 'admin' && (
            <div className="admin-users">
              <span>{adminUsers.length} cuentas</span>
              <details>
                <summary>Ver usuarios</summary>
                <ul>{adminUsers.map(user => <li key={user.id}>{user.name}<span>{roleLabels[user.role] || user.role}</span></li>)}</ul>
              </details>
            </div>
          )}
          {session.user.role === 'lector' && <span className="read-only"><Check size={14} /> Solo lectura</span>}
        </section>
      )}

      <section className="hero" id="reservar">
        <div className="hero-copy">
          <p className="eyebrow">Viajar, sin complicaciones</p>
          <h1>El mundo,<br />a tu manera.</h1>
          <p className="hero-subtitle">Encuentra tu próximo destino. Nosotros te llevamos.</p>
        </div>
        {!isReader && (
          <form className="booking" onSubmit={findFlights}>
            <div className="trip-types" role="group" aria-label="Tipo de viaje">
              {[['redondo', 'Ida y vuelta'], ['ida', 'Solo ida'], ['multi', 'Multidestino']].map(([value, label]) => (
                <button type="button" key={value} className={tripType === value ? 'selected' : ''} onClick={() => setTripType(value)}>{label}</button>
              ))}
            </div>
            <div className="booking-grid">
              <label>
                <span>Origen</span>
                <div><MapPin size={17} /><input value={origin} onChange={event => setOrigin(event.target.value)} /></div>
              </label>
              <label>
                <span>Destino</span>
                <div><MapPin size={17} /><input placeholder="¿A dónde?" value={destination} onChange={event => setDestination(event.target.value)} /></div>
              </label>
              <label>
                <span>Fecha</span>
                <div><CalendarDays size={17} /><input type="date" aria-label="Fecha de viaje" /></div>
              </label>
              <label>
                <span>Pasajeros</span>
                <div><UserRound size={17} /><select defaultValue="1"><option value="1">1 pasajero</option><option value="2">2 pasajeros</option><option value="3">3 pasajeros</option></select></div>
              </label>
              <button className="search" type="submit"><Search size={18} /> Buscar vuelos</button>
            </div>
          </form>
        )}
      </section>

      <section className="destinations" id="destinos">
        <div className="section-heading">
          <div><p className="eyebrow dark">Inspiración</p><h2>Destinos destacados</h2></div>
          <a href="#destinos">Ver todos <ArrowRight size={16} /></a>
        </div>
        <div className="cards">
          {destinations.map(place => (
            <article
              className={`card${isReader ? ' read-only-card' : ''}`}
              key={place.code}
              onClick={() => { if (!isReader) setDestination(place.city) }}
            >
              <img src={place.image} alt="" />
              <div className="card-overlay">
                <span>{place.code}</span>
                <div><h3>{place.city}</h3><p>{place.country}</p></div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {message && <div className="toast" role="status" onClick={() => setMessage('')}>{message}</div>}

      {modal && (
        <div className="modal-backdrop" onMouseDown={() => { setModal(null); setFormError('') }}>
          <section className="modal" onMouseDown={event => event.stopPropagation()} aria-labelledby="modal-title">
            <button className="close" aria-label="Cerrar" onClick={() => { setModal(null); setFormError('') }}><X size={18} /></button>
            <div className="modal-icon"><Ticket size={21} /></div>
            <p className="eyebrow dark">SKYRORA · CUENTA</p>
            <h2 id="modal-title">{modal === 'login' ? 'Bienvenido de nuevo' : 'Crea tu cuenta'}</h2>
            <p className="modal-description">
              {modal === 'login' ? 'Pasajeros y administradores ingresan con su correo y contraseña.' : 'Tu cuenta se creará con rol de pasajero.'}
            </p>
            <form noValidate onSubmit={submitAuth}>
              {modal === 'register' && (
                <label className="field"><span>Nombre</span><input required minLength={2} maxLength={120} autoComplete="name" placeholder="Tu nombre completo" value={form.name} onChange={event => { setForm({ ...form, name: event.target.value }); setFormError('') }} /></label>
              )}
              <label className="field"><span>Correo</span><input required type="email" maxLength={180} autoComplete="email" placeholder="nombre@correo.com" value={form.email} onChange={event => { setForm({ ...form, email: event.target.value }); setFormError('') }} /></label>
              <label className="field"><span>Contraseña</span><input required type="password" minLength={modal === 'register' ? 8 : undefined} maxLength={modal === 'register' ? 72 : 1024} autoComplete={modal === 'login' ? 'current-password' : 'new-password'} placeholder={modal === 'login' ? 'Tu contraseña' : 'Mínimo 8 caracteres'} value={form.password} onChange={event => { setForm({ ...form, password: event.target.value }); setFormError('') }} /></label>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <button className="submit" disabled={busy}>{busy ? 'Validando…' : modal === 'login' ? 'Iniciar sesión' : 'Crear cuenta'} <ArrowRight size={17} /></button>
            </form>
            <button className="switch" onClick={() => { setModal(modal === 'login' ? 'register' : 'login'); setMessage(''); setFormError('') }}>
              {modal === 'login' ? '¿Primera vez? Crear cuenta' : 'Ya tengo una cuenta'}
            </button>
          </section>
        </div>
      )}
    </main>
  )
}
