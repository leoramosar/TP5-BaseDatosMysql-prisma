# Guía: pasar el proyecto de MySQL a PostgreSQL (local con pgAdmin)

Esta guía es para el equipo. Objetivo: que todos puedan levantar la API con **PostgreSQL local** (pgAdmin) antes de subir a Supabase.

> **Importante:** se puede borrar la base y volver a cargar datos con el seed. No hace falta conservar datos viejos de MySQL.

---

## 1. Qué cambió en el código (resumen)

| Antes (MySQL) | Ahora (PostgreSQL) |
|---|---|
| `provider = "mysql"` | `provider = "postgresql"` |
| `@prisma/adapter-mariadb` | `@prisma/adapter-pg` + `pg` |
| `DATABASE_URL=mysql://...` | `DATABASE_URL=postgresql://...` |
| SQL `DATE_FORMAT(...)` | SQL `to_char(..., 'YYYY-MM')` |
| `database.sql` (dump MySQL) | Ya no se usa para Postgres. Usamos `prisma db push` + `npm run prisma:seed` |

Archivos tocados:
- `prisma/schema.prisma` (provider postgresql + nombres únicos de constraints)
- `src/config/prisma.ts`
- `prisma/seed.ts`
- `src/models/pedidos.model.ts` (reportes por mes con `to_char`)
- `package.json` / `.env` / `.env_example`
- Esta guía: `GUIA_POSTGRES.md`

Nota Postgres: los `@unique(map: "...")` no pueden repetir el mismo nombre entre tablas (ej. no puede haber dos constraints llamadas `email`).

---

## 2. Instalar PostgreSQL + pgAdmin (Windows)

1. Descargar e instalar PostgreSQL: https://www.postgresql.org/download/windows/
2. Durante la instalación anotá:
   - usuario (casi siempre `postgres`)
   - contraseña que pongas
   - puerto (casi siempre `5432`)
3. Instalá **pgAdmin** (suele venir en el instalador).
4. Abrí pgAdmin y conectate al servidor local.

### Crear la base `distribuidora`

En pgAdmin:
1. Click derecho en **Databases** → **Create** → **Database...**
2. Name: `distribuidora`
3. Save

(O en Query Tool):

```sql
CREATE DATABASE distribuidora;
```

---

## 3. Configurar el proyecto

### 3.1 Pull / abrir la carpeta del proyecto

```bash
cd "ruta/al/proyecto/tp_5_Distribuidora_Prisma"
```

### 3.2 Instalar dependencias

```bash
npm install
```

Eso instala `@prisma/adapter-pg` y `pg` (y saca el adaptador de MariaDB).

### 3.3 Armar el `.env`

Copiá desde el ejemplo:

```bash
copy .env_example .env
```

Editá `.env` y dejá algo así (con **tu** usuario y contraseña de Postgres):

```env
DATABASE_URL="postgresql://postgres:TU_PASSWORD@127.0.0.1:5432/distribuidora"
PORT=3000
JWT_TOKEN_SECRET="mi_clave_secreta_tp"
```

Si tu usuario no es `postgres` o el puerto no es `5432`, cambialo.

---

## 4. Crear tablas y cargar datos

### 4.1 Generar el cliente Prisma

```bash
npm run prisma:generate
```

### 4.2 Crear / actualizar tablas en Postgres

Primera vez (o si querés borrar todo y recrear):

```bash
npx prisma db push --force-reset
```

> Esto **borra todos los datos** de la base `distribuidora` y recrea las tablas según `schema.prisma`.

Si solo querés sincronizar sin reset:

```bash
npm run prisma:push
```

### 4.3 Cargar el seed

```bash
npm run prisma:seed
```

Usuario de prueba:
- email: `emmanuel@test.com`
- password: `password123`

### 4.4 Verificar en pgAdmin

En pgAdmin → base `distribuidora` → Schemas → public → Tables  
Deberías ver tablas como: `pais`, `localidad`, `productos`, `pedidos`, `users`, etc.

---

## 5. Levantar la API

```bash
npm run dev
```

o

```bash
npm start
```

Probar:
- API: http://localhost:3000
- Swagger: http://localhost:3000/api-docs

Login en Swagger:
```json
{
  "email": "emmanuel@test.com",
  "password": "password123"
}
```

Luego Authorize con el token.

---

## 6. Si algo falla

### Error: password authentication failed
- Revisá usuario/contraseña en `.env`
- Probá conectar la misma URL desde pgAdmin

### Error: database "distribuidora" does not exist
- Creá la base en pgAdmin (paso 2)

### Error: table does not exist
- Corré `npx prisma db push` (o `--force-reset`) y después `npm run prisma:seed`

### Error al correr seed dos veces (duplicados)
- Volvé a resetear:
```bash
npx prisma db push --force-reset
npm run prisma:seed
```

### El server arranca pero login falla
- Confirmá que el seed corrió
- Confirmá `JWT_TOKEN_SECRET` en `.env`

---

## 7. Sobre `database.sql`

`database.sql` es un dump de **MySQL**.  
Con PostgreSQL **no lo importamos**.  
La forma correcta ahora es:

1. `prisma db push`
2. `npm run prisma:seed`

---

## 8. Después (Supabase) — todavía no obligatorio

Cuando local funcione bien:
1. Crear proyecto en Supabase (Postgres)
2. Copiar la connection string (URI)
3. Pegarla en `.env` como `DATABASE_URL`
4. Correr otra vez:
```bash
npx prisma db push
npm run prisma:seed
```

Detalle: en Supabase a veces hay que usar el pooler o el puerto correcto. Eso lo documentamos cuando pasemos a cloud.

---

## 9. Checklist rápido para el compañero

- [ ] PostgreSQL + pgAdmin instalados
- [ ] Base `distribuidora` creada
- [ ] `npm install`
- [ ] `.env` con URL `postgresql://...`
- [ ] `npm run prisma:generate`
- [ ] `npx prisma db push --force-reset`
- [ ] `npm run prisma:seed`
- [ ] `npm run dev`
- [ ] Login OK en `/api-docs`

---

## 10. Comandos útiles (copiar/pegar)

```bash
npm install
npm run prisma:generate
npx prisma db push --force-reset
npm run prisma:seed
npm run dev
```
