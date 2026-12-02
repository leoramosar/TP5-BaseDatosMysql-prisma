# TP5 — Distribuidora Prisma

API REST con Express + Prisma. La base de datos es **PostgreSQL** (local o en la nube con Supabase).  
El front es HTML/JS estático (**sin `npm install` ni `node_modules`**). Se abre con Live Server.  
Repo del frontend: https://github.com/leoramosar/distribuidora_frontend

---

## Qué hace falta

- Node.js
- PostgreSQL (pgAdmin local, **o** un proyecto en [Supabase](https://supabase.com) para la base online)
- Extensión **Live Server** en VS Code / Cursor (solo para el front)

---

## 1. Backend (esta carpeta)

```bash
npm install
```

Copiar el ejemplo de entorno:

```bash
copy .env_example .env
```

En `.env` configurar Postgres. Dos opciones:

**Local (pgAdmin)** — crear antes la base `distribuidora`:

```env
DATABASE_URL="postgresql://postgres:TU_PASSWORD@127.0.0.1:5432/distribuidora"
PORT=3000
JWT_TOKEN_SECRET="mi_clave_secreta_tp"
```

**Online (Supabase)** — connection string URI del proyecto (Settings → Database):

```env
DATABASE_URL="postgresql://postgres.[ref]:[password]@aws-0-....supabase.com:5432/postgres"
PORT=3000
JWT_TOKEN_SECRET="mi_clave_secreta_tp"
```

Se usa Postgres/Supabase para poder subir la base a la nube sin depender de MySQL local.

Crear tablas y datos de prueba:

```bash
npx prisma generate
npx prisma db push
npm run prisma:seed
```

Levantar la API:

```bash
npm run start
```

Queda en `http://localhost:3000`.  
Swagger: `http://localhost:3000/api-docs`

Postman: `postman_collection.json` + `postman_environment.json` en esta misma carpeta.

---

## 2. Front

Repo: https://github.com/leoramosar/distribuidora_frontend

No es un proyecto Node. No hay que instalar nada.  
Clonar / abrir esa carpeta en el editor → click derecho en `index.html` → **Open with Live Server**.

`index.html` manda al login o al home según si hay sesión.  
La URL de la API está en `js/api.js` (`http://localhost:3000`), así que el backend tiene que estar corriendo.

---

## Usuarios de prueba (después del seed)

Todos con password `password123`:

| Rol      | Email                              |
|----------|------------------------------------|
| Admin    | emmanuel@test.com                  |
| Empleado | juan.vendedor@distribuidora.com.ar |
| Cliente  | compras@coto.com.ar                |
| Guest    | guest@kiosco.com.ar (pendiente de aprobación) |

---

## Si algo no arranca

- Error de conexión a la DB → revisar `DATABASE_URL` en `.env`.
- Tablas / seed → `npx prisma db push` y `npm run prisma:seed`.
- Front abre pero el login falla → confirmar que el backend está en el puerto 3000.
- Más detalle del pasaje a Postgres: `GUIA_POSTGRES.md`.
