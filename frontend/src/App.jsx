import { useEffect, useState } from 'react'
import {
  CalendarDays, ChevronDown, Globe2, Plane, Search,
  Ticket, MapPin, UserRound, X
} from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'

const destinations = [
  { city: 'Bogotá', country: 'Colombia', code: 'BOG', type: 'Popular', image: 'https://images.unsplash.com/photo-1576487248805-cf45f6bcc67f?auto=format&fit=crop&w=900&q=85' },
  { city: 'Cartagena', country: 'Colombia', code: 'CTG', type: 'Playas', image: 'https://images.unsplash.com/photo-1583531352510-fff2b1c5c3b9?auto=format&fit=crop&w=900&q=85' },
  { city: 'Ciudad de México', country: 'México', code: 'MEX', type: 'Capital', image: 'https://images.unsplash.com/photo-1518638150340-f706e86654de?auto=format&fit=crop&w=900&q=85' },
]

export default function App() {
  const [menu, setMenu] = useState('Reservar')
  const [tripType, setTripType] = useState('redondo')
  const [origin, setOrigin] = useState('Bogotá')
  const [destination, setDestination] = useState('')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [message, setMessage] = useState('')

  useEffect(() => {
    fetch(`${API_URL}/api/health`).catch(() => {})
  }, [])

  async function submitAuth(e) {
    e.preventDefault()
    setMessage('')
    try {
      const response = await fetch(`${API_URL}/api/${modal}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'No fue posible continuar')
      setMessage(modal === 'register'
        ? `Cuenta creada correctamente · Rol: ${data.user.role}`
        : `Bienvenido, ${data.user.name} · Rol: ${data.user.role}`)
      setForm({ name: '', email: '', password: '' })
    } catch (error) {
      setMessage(error.message)
    }
  }

  function findFlights(e) {
    e.preventDefault()
    setMessage(destination ? `Buscando vuelos ${origin} → ${destination}` : 'Selecciona un destino')
  }

  return (
    <main>
      <header className="nav">
        <button className="brand" onClick={() => setMenu('Reservar')}>
          <span className="brand-mark"><Plane size={23} strokeWidth={2.4} /></span>
          <span>Skyrora</span>
        </button>
        <nav>
          {['Reservar', 'Mis viajes', 'Estado de vuelo', 'Destinos'].map(item => (
            <button key={item} className={menu === item ? 'active' : ''} onClick={() => setMenu(item)}>{item}</button>
          ))}
        </nav>
        <div className="nav-actions">
          <button className="icon-label"><Globe2 size={18} /> ES <ChevronDown size={14} /></button>
          <button className="account" onClick={() => setModal('login')}><UserRound size={17} /> Mi cuenta</button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Vuela más allá</p>
          <h1>Tu próxima aventura<br />comienza aquí.</h1>
        </div>

        <form className="booking" onSubmit={findFlights}>
          <div className="trip-types">
            {[
              ['redondo', 'Ida y vuelta'],
              ['ida', 'Solo ida'],
              ['multi', 'Multidestino'],
            ].map(([value, label]) => (
              <button type="button" key={value} className={tripType === value ? 'selected' : ''} onClick={() => setTripType(value)}>{label}</button>
            ))}
          </div>
          <div className="booking-grid">
            <label>
              <span>Origen</span>
              <div><MapPin size={19} /><input value={origin} onChange={e => setOrigin(e.target.value)} /></div>
            </label>
            <label>
              <span>Destino</span>
              <div><MapPin size={19} /><input placeholder="¿A dónde viajas?" value={destination} onChange={e => setDestination(e.target.value)} /></div>
            </label>
            <label>
              <span>Fechas</span>
              <div><CalendarDays size={19} /><input placeholder="Seleccionar" onFocus={e => e.target.type = 'date'} /></div>
            </label>
            <label>
              <span>Pasajeros</span>
              <div><UserRound size={19} /><select defaultValue="1"><option value="1">1 pasajero</option><option value="2">2 pasajeros</option><option value="3">3 pasajeros</option></select></div>
            </label>
            <button className="search" type="submit"><Search size={20} /> Buscar vuelos</button>
          </div>
        </form>
      </section>

      <section className="destinations">
        <div className="section-heading">
          <div><p className="eyebrow dark">Inspiración</p><h2>Destinos que te esperan</h2></div>
          <button>Ver todos <span>→</span></button>
        </div>
        <div className="cards">
          {destinations.map(place => (
            <article className="card" key={place.code} onClick={() => setDestination(place.city)}>
              <img src={place.image} alt={place.city} />
              <div className="card-overlay">
                <span>{place.type}</span>
                <div><h3>{place.city}</h3><p>{place.country} · {place.code}</p></div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {message && <div className="toast" onClick={() => setMessage('')}>{message}</div>}

      {modal && (
        <div className="modal-backdrop" onMouseDown={() => setModal(null)}>
          <div className="modal" onMouseDown={e => e.stopPropagation()}>
            <button className="close" onClick={() => setModal(null)}><X size={19} /></button>
            <div className="modal-icon"><Ticket size={24} /></div>
            <h2>{modal === 'login' ? 'Inicia sesión' : 'Crea tu cuenta'}</h2>
            <p>{modal === 'login' ? 'Accede a tus reservas y beneficios.' : 'Únete y empieza a disfrutar más.'}</p>
            <form onSubmit={submitAuth}>
              {modal === 'register' && <input required placeholder="Nombre completo" value={form.name} onChange={e => setForm({...form, name: e.target.value})} />}
              <input required type="email" placeholder="Correo electrónico" value={form.email} onChange={e => setForm({...form, email: e.target.value})} />
              <input required type="password" minLength={6} placeholder="Contraseña" value={form.password} onChange={e => setForm({...form, password: e.target.value})} />
              <button type="submit">{modal === 'login' ? 'Ingresar' : 'Crear cuenta'}</button>
            </form>
            <button className="switch" onClick={() => setModal(modal === 'login' ? 'register' : 'login')}>
              {modal === 'login' ? '¿Nuevo pasajero? Crear cuenta' : 'Ya tengo una cuenta'}
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
