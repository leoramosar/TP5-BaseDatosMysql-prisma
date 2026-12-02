import 'dotenv/config';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const { rows: before } = await pool.query(
  'SELECT id, nombre, activo, es_principal FROM sucursales ORDER BY id'
);
console.log('before', before);

await pool.query('UPDATE sucursales SET es_principal = false');
await pool.query(
  `UPDATE sucursales SET activo = true, es_principal = true
   WHERE id = 1 OR nombre ILIKE '%depósito%' OR nombre ILIKE '%deposito%' OR nombre ILIKE '%central%'`
);
await pool.query(
  `UPDATE sucursales SET activo = false, es_principal = false WHERE nombre LIKE 'QA %'`
);

// Si id=1 no existe, forzar la de Córdoba o la primera activa
const { rows: principals } = await pool.query(
  'SELECT id, nombre FROM sucursales WHERE es_principal = true AND activo = true'
);
if (principals.length === 0) {
  await pool.query(
    `UPDATE sucursales SET es_principal = true
     WHERE id = (SELECT id FROM sucursales WHERE activo = true ORDER BY id LIMIT 1)`
  );
}

const { rows: after } = await pool.query(
  'SELECT id, nombre, activo, es_principal FROM sucursales WHERE activo = true ORDER BY id'
);
console.log('active', after);
await pool.end();
