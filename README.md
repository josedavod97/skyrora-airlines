# SKYRORA

### Tu próximo destino empieza aquí

Skyrora es una experiencia web para una aerolínea ficticia, diseñada para que los pasajeros exploren destinos e inicien sesión en un espacio personalizado. El proyecto combina una interfaz React minimalista con una API segura y una base de datos PostgreSQL en Neon.

> **Proyecto demostrativo:** el buscador y las tarjetas de destinos son una experiencia de interfaz. La compra y emisión real de tiquetes aún no están conectadas a un proveedor de vuelos.

## Características

- Interfaz adaptable a escritorio y dispositivos móviles, con diseño minimalista en blanco y negro.
- Portada editorial con carrusel accesible de destinos, búsqueda visual, contenido inspiracional y pie de página adaptable.
- Registro e inicio de sesión conectados a Neon PostgreSQL.
- Validación de nombre, correo y contraseña en el navegador y en la API.
- Contraseñas almacenadas como hashes con bcrypt.
- Sesiones firmadas con JWT y expiración de una hora.
- Roles consultados desde la base de datos y comprobados en el backend.
- Registro público limitado al rol `user`.
- Panel de administración con historial de los últimos 100 inicios de sesión exitosos y consulta de cuentas.
- Edición de las imágenes HTTPS de los destinos destacados desde el panel, con cambios guardados en Neon.
- Panel de lectura para el rol `lector`.

## Perfiles de demostración

Estas cuentas de ejemplo están creadas en la base de datos Neon. Los correos `@example.com` son identificadores de prueba y no reciben mensajes.

| Perfil | Nombre | Correo | Acceso |
|---|---|---|---|
| Pasajero (`user`) | Valentina García | `usuario1.mx3fcvfda61611@example.com` | Espacio del pasajero y búsqueda visual de vuelos |
| Pasajero (`user`) | Santiago Rodríguez | `usuario2.mx3fcvfda61611@example.com` | Espacio del pasajero y búsqueda visual de vuelos |
| Pasajero (`user`) | Camila Martínez | `usuario3.mx3fcvfda61611@example.com` | Espacio del pasajero y búsqueda visual de vuelos |
| Pasajero (`user`) | Mateo Hernández | `usuario4.mx3fcvfda61611@example.com` | Espacio del pasajero y búsqueda visual de vuelos |
| Pasajero (`user`) | Isabella López | `usuario5.mx3fcvfda61611@example.com` | Espacio del pasajero y búsqueda visual de vuelos |
| Administrador (`admin`) | Alejandro Torres | `admin.mx3fcvfda61611@example.com` | Panel de administración y consulta de cuentas |
| Lector (`lector`) | Daniela Ramírez | `lector.mx3fcvfda61611@example.com` | Panel de consulta de solo lectura |

Las contraseñas temporales se compartieron por separado y se omiten de este README para no publicar credenciales junto al código. Cámbialas antes de usar estas cuentas fuera de una demostración.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | React, Vite, Lucide |
| Backend | Node.js, Express |
| Base de datos | Neon Serverless PostgreSQL |
| Autenticación | bcrypt y JSON Web Tokens (JWT) |

## Ejecutar localmente

Requisitos: Node.js 20 o posterior y una base de datos Neon.

1. Configura el backend:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

   Completa `DATABASE_URL` con la URL de conexión de Neon y asigna un secreto JWT aleatorio largo a `JWT_SECRET`. Puedes generar uno con:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

2. Instala dependencias y ejecuta ambos servicios:

   ```powershell
   npm install
   npm run install:all
   npm run dev
   ```

3. Abre:

   - Frontend: http://localhost:5173
   - API: http://localhost:4000

Las tablas `users`, `login_events` y `destinations` se crean automáticamente al iniciar el backend. Los accesos exitosos se registran desde el despliegue de esta función; no se guardan contraseñas ni se reconstruye actividad anterior. Los tres destinos actuales se insertan como datos iniciales y las imágenes que se cambien quedan guardadas en Neon. El frontend puede apuntar a otra URL de API creando `frontend/.env` con `VITE_API_URL`.

Para crear el administrador, define `ADMIN_EMAIL` y `ADMIN_PASSWORD` en `backend/.env` local o en el entorno privado de Render. Al iniciar, el backend crea o actualiza esa cuenta con rol `admin`; usa una contraseña nueva y no la publiques. Los registros desde la página siempre crean pasajeros (`user`). Pasajeros y administrador usan el mismo formulario de inicio de sesión.

## API principal

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/health` | Público | Estado de la API y conexión a Neon |
| `POST` | `/api/register` | Público | Crea una cuenta con rol `user` |
| `POST` | `/api/login` | Público | Valida credenciales y devuelve un JWT |
| `GET` | `/api/destinations` | Público | Lista destinos e imágenes |
| `GET` | `/api/dashboard` | Sesión válida | Devuelve el panel correspondiente al rol |
| `GET` | `/api/admin/users` | Solo `admin` | Lista las cuentas sin incluir hashes de contraseñas |
| `GET` | `/api/admin/logins` | Solo `admin` | Lista los últimos 100 accesos exitosos |
| `PATCH` | `/api/admin/destinations/:code` | Solo `admin` | Actualiza la imagen de un destino con una URL HTTPS |

Las rutas protegidas reciben el token en el encabezado:

```text
Authorization: Bearer <token>
```

## Despliegue

### Backend — Render

Conecta el repositorio y configura el directorio raíz `backend`, el comando de compilación `npm install` y el comando de inicio `npm start`. Añade las variables:

- `DATABASE_URL`: URL de conexión de Neon.
- `FRONTEND_URL`: dominio publicado en Vercel.
- `PORT`: `10000`.
- `JWT_SECRET`: secreto aleatorio largo. El Blueprint de `render.yaml` puede generarlo automáticamente.
- `ADMIN_EMAIL` y `ADMIN_PASSWORD`: opcionales. Si configuras ambos, el backend crea o actualiza esa cuenta como administrador al iniciar. `ADMIN_PASSWORD` se guarda como variable privada y debe tener entre 8 y 72 bytes.

### Frontend — Vercel

Importa el repositorio con `frontend` como directorio raíz y define:

- `VITE_API_URL`: URL pública del backend en Render, sin `/api` al final.

## Seguridad

- No subas `backend/.env`, `frontend/.env` ni secretos a Git.
- No confíes en el rol enviado por el navegador: el backend vuelve a consultar el usuario y el rol en Neon.
- El registro público siempre asigna el rol `user`.
- El historial contiene solo inicios de sesión exitosos y no registra contraseñas ni direcciones IP.
- No agregues `ADMIN_PASSWORD` a Git ni lo compartas por chat; en Render configúralo como variable de entorno privada.
- Las contraseñas de demostración son temporales; reemplázalas antes de un uso real.
