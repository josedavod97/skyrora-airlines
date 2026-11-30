# Skyrora Airlines

Proyecto React con frontend Vite, API Express y base de datos Neon/Postgres.

## Configuración

1. En Neon Console, abre **Project > Connection Details** y copia el connection string.
2. Crea `backend/.env` usando `backend/.env.example`.
3. Instala y ejecuta:

```powershell
npm install
npm run install:all
npm run dev
```

Frontend: http://localhost:5173  
API: http://localhost:4000

La tabla `users` se crea automáticamente al iniciar el backend. Cada cuenta nueva recibe el rol `user`; el registro público no permite asignar un rol distinto.

## Despliegue

### Backend en Render

1. Crea un **Web Service** conectado a este repositorio.
2. Configura:
   - Root directory: `backend`
   - Build command: `npm install`
   - Start command: `npm start`
3. Añade estas variables en Render:
   - `DATABASE_URL`: el connection string de Neon
   - `FRONTEND_URL`: la URL final de Vercel
   - `PORT`: `10000`

### Frontend en Vercel

1. Importa el repositorio y selecciona `frontend` como Root Directory.
2. Vercel detectará Vite automáticamente.
3. Añade la variable:
   - `VITE_API_URL`: la URL pública del Web Service de Render
4. Despliega.
