import React, { useEffect, useState } from 'react'
import {
  ArrowRight, CalendarDays, Check, ChevronDown, Clock3, Globe2, Image,
  LogOut, MapPin, Plane, Save, Search, ShieldCheck, Ticket, UserRound, Users, X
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

const initialDestinations = [
  { city: 'Bogotá', country: 'Colombia', code: 'BOG', image: 'https://images.unsplash.com/photo-1576487248805-cf45f6bcc67f?auto=format&fit=crop&w=900&q=85' },
  { city: 'Cartagena', country: 'Colombia', code: 'CTG', image: 'https://images.unsplash.com/photo-1583531352510-fff2b1c5c3b9?auto=format&fit=crop&w=900&q=85' },
  { city: 'Ciudad de México', country: 'México', code: 'MEX', image: 'https://images.unsplash.com/photo-1518638150340-f706e86654de?auto=format&fit=crop&w=900&q=85' },
]

async function requestApi(path, token, options = {}) {
  const headers = { ...options.headers }
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${API_URL}${path}`, { ...options, headers })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'No fue posible completar la solicitud.')
  return data
}

export default function App() {
  const [tripType, setTripType] = useState('redondo')
  const [origin, setOrigin] = useState('Bogotá')
  const [destination, setDestination] = useState('')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [session, setSession] = useState(null)
  const [dashboard, setDashboard] = useState(null)
  const [adminUsers, setAdminUsers] = useState([])
  const [adminLogins, setAdminLogins] = useState([])
  const [adminDestinations, setAdminDestinations] = useState([])
  const [destinations, setDestinations] = useState(initialDestinations)
  const [destinationImageDrafts, setDestinationImageDrafts] = useState(
    Object.fromEntries(initialDestinations.map(place => [place.code, place.image])),
  )
  const [adminTab, setAdminTab] = useState('logins')
  const [savingDestinationCode, setSavingDestinationCode] = useState('')
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    requestApi('/api/destinations')
      .then(data => {
        if (!Array.isArray(data.destinations)) {
          throw new Error('El servidor devolvió una lista de destinos no válida.')
        }
        if (!cancelled) {
          setDestinations(data.destinations)
          setDestinationImageDrafts(Object.fromEntries(
            data.destinations.map(place => [place.code, place.image]),
          ))
        }
      })
      .catch(error => {
        if (!cancelled) setMessage(`No se pudieron cargar los destinos: ${error.message}`)
      })
    return () => { cancelled = true }
  }, [])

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
      const data = await requestApi(`/api/${modal}`, null, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
        }),
      })

      if (modal === 'register') {
        setMessage('Cuenta creada con rol Pasajero. Ya puedes iniciar sesión.')
        setModal('login')
      } else {
        const role = data.user?.role
        if (!data.token || !['user', 'admin', 'lector'].includes(role)) {
          throw new Error('El servidor devolvió una sesión o un rol no válido.')
        }
        const dashboardData = await requestApi('/api/dashboard', data.token)
        let users = []
        let logins = []
        let managedDestinations = []
        if (role === 'admin') {
          const [usersData, loginsData, destinationsData] = await Promise.all([
            requestApi('/api/admin/users', data.token),
            requestApi('/api/admin/logins', data.token),
            requestApi('/api/destinations'),
          ])
          if (!Array.isArray(usersData.users)) throw new Error('El servidor devolvió una lista de usuarios no válida.')
          if (!Array.isArray(loginsData.logins)) throw new Error('El servidor devolvió un historial de accesos no válido.')
          if (!Array.isArray(destinationsData.destinations)) throw new Error('El servidor devolvió una lista de destinos no válida.')
          users = usersData.users
          logins = loginsData.logins
          managedDestinations = destinationsData.destinations
        }
        setSession({ user: data.user, token: data.token })
        setDashboard(dashboardData)
        setAdminUsers(users)
        setAdminLogins(logins)
        setAdminDestinations(managedDestinations)
        if (managedDestinations.length) {
          setDestinations(managedDestinations)
          setDestinationImageDrafts(Object.fromEntries(
            managedDestinations.map(place => [place.code, place.image]),
          ))
        }
        setAdminTab('logins')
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
    setAdminLogins([])
    setAdminDestinations([])
    setMessage('Sesión cerrada')
  }

  async function saveDestinationImage(place) {
    setSavingDestinationCode(place.code)
    try {
      const data = await requestApi(
        `/api/admin/destinations/${encodeURIComponent(place.code)}`,
        session.token,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: destinationImageDrafts[place.code] }),
        },
      )
      if (!data.destination) throw new Error('El servidor no devolvió el destino actualizado.')
      setAdminDestinations(current => current.map(item => (
        item.code === data.destination.code ? data.destination : item
      )))
      setDestinations(current => current.map(item => (
        item.code === data.destination.code ? data.destination : item
      )))
      setDestinationImageDrafts(current => ({
        ...current,
        [data.destination.code]: data.destination.image,
      }))
      setMessage(`Imagen de ${data.destination.city} actualizada.`)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setSavingDestinationCode('')
    }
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
            <span className="admin-count">{adminUsers.length} cuentas · {adminLogins.length} accesos recientes</span>
          )}
          {session.user.role === 'lector' && <span className="read-only"><Check size={14} /> Solo lectura</span>}
        </section>
      )}

      {session?.user.role === 'admin' && (
        <section className="admin-panel" aria-labelledby="admin-panel-title">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow dark">Administración</p>
              <h2 id="admin-panel-title">Panel de administración</h2>
              <p>Consulta accesos correctos y actualiza las imágenes de los destinos destacados.</p>
            </div>
            <ShieldCheck size={22} aria-hidden="true" />
          </div>
          <div className="admin-tabs" aria-label="Secciones de administración">
            <button type="button" className={adminTab === 'logins' ? 'active' : ''} aria-pressed={adminTab === 'logins'} onClick={() => setAdminTab('logins')}>
              <Clock3 size={15} /> Inicios de sesión
            </button>
            <button type="button" className={adminTab === 'destinations' ? 'active' : ''} aria-pressed={adminTab === 'destinations'} onClick={() => setAdminTab('destinations')}>
              <Image size={15} /> Destinos e imágenes
            </button>
            <button type="button" className={adminTab === 'users' ? 'active' : ''} aria-pressed={adminTab === 'users'} onClick={() => setAdminTab('users')}>
              <Users size={15} /> Cuentas
            </button>
          </div>

          {adminTab === 'logins' && (
            <div className="admin-section">
              <div className="admin-section-heading">
                <h3>Últimos accesos exitosos</h3>
                <span>Máximo 100 registros</span>
              </div>
              {adminLogins.length === 0 ? (
                <p className="admin-empty">Aún no hay inicios de sesión registrados.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead><tr><th>Usuario</th><th>Correo</th><th>Rol</th><th>Fecha y hora</th></tr></thead>
                    <tbody>
                      {adminLogins.map(login => (
                        <tr key={login.id}>
                          <td>{login.name}</td>
                          <td>{login.email}</td>
                          <td>{roleLabels[login.role] || login.role}</td>
                          <td>{new Date(login.logged_in_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {adminTab === 'destinations' && (
            <div className="admin-section">
              <p className="admin-note">Las imágenes se aplican a las tarjetas de destinos. El buscador de vuelos aún es demostrativo y no tiene vuelos reales para administrar.</p>
              <div className="admin-destinations">
                {adminDestinations.map(place => (
                  <form
                    className="admin-destination"
                    key={place.code}
                    onSubmit={event => { event.preventDefault(); saveDestinationImage(place) }}
                  >
                    <img src={place.image} alt={`Vista previa de ${place.city}`} />
                    <div className="admin-destination-content">
                      <div className="admin-destination-title">
                        <h3>{place.city}</h3>
                        <span>{place.country} · {place.code}</span>
                      </div>
                      <label>
                        URL de imagen
                        <input
                          type="url"
                          required
                          value={destinationImageDrafts[place.code] || ''}
                          onChange={event => setDestinationImageDrafts(current => ({
                            ...current,
                            [place.code]: event.target.value,
                          }))}
                          placeholder="https://..."
                        />
                      </label>
                      <button className="admin-save" type="submit" disabled={savingDestinationCode === place.code}>
                        <Save size={15} /> {savingDestinationCode === place.code ? 'Guardando…' : 'Guardar imagen'}
                      </button>
                    </div>
                  </form>
                ))}
              </div>
            </div>
          )}

          {adminTab === 'users' && (
            <div className="admin-section">
              <div className="admin-section-heading">
                <h3>Cuentas registradas</h3>
                <span>{adminUsers.length} cuentas</span>
              </div>
              {adminUsers.length === 0 ? (
                <p className="admin-empty">No hay cuentas para mostrar.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead><tr><th>Usuario</th><th>Correo</th><th>Rol</th><th>Creada</th></tr></thead>
                    <tbody>
                      {adminUsers.map(user => (
                        <tr key={user.id}>
                          <td>{user.name}</td>
                          <td>{user.email}</td>
                          <td>{roleLabels[user.role] || user.role}</td>
                          <td>{user.created_at ? new Date(user.created_at).toLocaleDateString('es-CO') : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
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
