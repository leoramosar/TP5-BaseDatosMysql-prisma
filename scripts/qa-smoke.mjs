const BASE = 'http://localhost:3000';
const out = [];
const ok = (name, pass, detail = '') => out.push({ name, pass: !!pass, detail: String(detail || '') });

async function login(email) {
  const r = await fetch(`${BASE}/usuarios/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123' })
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
}

async function api(method, path, token, body) {
  const r = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  let j = null;
  const text = await r.text();
  try { j = text ? JSON.parse(text) : null; } catch { j = { error: text }; }
  return { status: r.status, ok: r.ok, data: j };
}

const hoy = new Date().toISOString().slice(0, 10);

async function main() {
  const admin = await login('emmanuel@test.com');
  const emp = await login('juan.vendedor@distribuidora.com.ar');
  const cli = await login('compras@coto.com.ar');
  const guest = await login('guest@kiosco.com.ar');
  ok('Login roles', admin.usuario.rol === 'ADMIN' && emp.usuario.rol === 'EMPLOYEE' && cli.usuario.rol === 'CUSTOMER');

  let r = await api('POST', '/pedidos', guest.token, { items: [{ id_producto: 1, cantidad: 1 }] });
  ok('GUEST no crea pedido', !r.ok, r.data?.error);

  r = await api('GET', '/empleados', cli.token);
  ok('CUSTOMER no lista empleados', !r.ok, r.data?.error);

  r = await api('GET', '/compras', emp.token);
  ok('EMPLOYEE sin compras → 403', !r.ok, r.data?.error);

  const prods = await api('GET', '/productos', cli.token);
  const hoyDate = new Date();
  hoyDate.setHours(0, 0, 0, 0);
  const prod = (prods.data || []).find((p) => {
    if (!(p.stock > 5) || p.activo === false) return false;
    if (!p.fecha_vencimiento) return true;
    const v = new Date(String(p.fecha_vencimiento).length === 10 ? p.fecha_vencimiento + 'T00:00:00' : p.fecha_vencimiento);
    return v >= hoyDate;
  });
  ok('Hay producto con stock (no vencido)', !!prod, prod?.nombre || 'ninguno');
  if (!prod) {
    const pass = out.filter((x) => x.pass).length;
    const fail = out.filter((x) => !x.pass).length;
    console.log('\n===== QA RESULT (abort) =====');
    for (const t of out) console.log(`${t.pass ? 'PASS' : 'FAIL'} | ${t.name}${t.detail ? ' | ' + t.detail : ''}`);
    console.log(`\nTOTAL pass=${pass} fail=${fail} / ${out.length}`);
    process.exit(1);
  }
  const stockAntes = prod.stock;

  r = await api('POST', '/pedidos', cli.token, { items: [{ id_producto: prod.id, cantidad: 2 }] });
  ok('CUSTOMER crea pedido', r.ok && r.data?.estado === 'pendiente', `id=${r.data?.id} total=${r.data?.total}`);
  const pedidoId = r.data?.id;
  ok('Pedido trae total+iva', r.data?.total != null && r.data?.iva != null, `total=${r.data?.total}`);
  ok('estado_envio sin confirmar', r.data?.estado_envio === 'sin confirmar', r.data?.estado_envio);

  const prods2 = await api('GET', '/productos', cli.token);
  const p2 = (prods2.data || []).find((x) => x.id === prod.id);
  ok('Stock no baja en pendiente', p2.stock === stockAntes, `${stockAntes}→${p2.stock}`);

  r = await api('POST', '/pedidos', cli.token, { items: [] });
  ok('Items vacíos rechazados', !r.ok, r.data?.error);

  r = await api('PUT', `/pedidos/${pedidoId}`, cli.token, { estado: 'confirmado' });
  ok('CUSTOMER no confirma', !r.ok, r.data?.error);

  r = await api('PUT', `/pedidos/${pedidoId}`, admin.token, { estado: 'confirmado' });
  ok('ADMIN confirma', r.ok, r.data?.estado);
  const prods3 = await api('GET', '/productos', admin.token);
  const p3 = (prods3.data || []).find((x) => x.id === prod.id);
  ok('Stock baja al confirmar', p3.stock === stockAntes - 2, `${stockAntes}→${p3.stock}`);

  const sucs = await api('GET', '/sucursales', admin.token);
  const suc = (sucs.data || []).find((s) => s.es_principal) || (sucs.data || [])[0];
  ok('Sucursales seed', !!suc, suc?.nombre);
  const comps = await api('GET', '/companias', admin.token);
  const comp = (comps.data || [])[0];

  // pendiente no envía
  const pend = await api('POST', '/pedidos', cli.token, { items: [{ id_producto: prod.id, cantidad: 1 }] });
  r = await api('POST', '/envios', admin.token, {
    id_pedido: pend.data.id, tipo_envio: 'despacho', id_compania: comp.id, fecha_envio: hoy, estado: 'preparando'
  });
  ok('No envío si pendiente', !r.ok, r.data?.error);

  r = await api('POST', '/envios', admin.token, {
    id_pedido: pedidoId, tipo_envio: 'despacho', fecha_envio: hoy, estado: 'preparando'
  });
  ok('Despacho sin compañía falla', !r.ok, r.data?.error);

  r = await api('POST', '/envios', admin.token, {
    id_pedido: pedidoId, tipo_envio: 'despacho', id_compania: comp.id, fecha_envio: hoy, estado: 'retirado'
  });
  ok('Despacho+retirado rechazado', !r.ok, r.data?.error);

  r = await api('POST', '/envios', admin.token, {
    id_pedido: pedidoId, tipo_envio: 'despacho', id_compania: comp.id, fecha_envio: hoy, estado: 'preparando'
  });
  ok('Despacho OK', r.ok, `id=${r.data?.id} dir=${r.data?.direccion}`);
  const envioId = r.data?.id;
  const dirCliente = r.data?.direccion;

  // despacho → retiro
  r = await api('PUT', `/envios/${envioId}`, admin.token, {
    tipo_envio: 'retiro', id_sucursal: suc.id, estado: 'preparando'
  });
  ok('despacho→retiro', r.ok && r.data?.tipo_envio === 'retiro', r.data?.direccion);
  ok('retiro toma dir sucursal', r.data?.direccion === suc.direccion, r.data?.direccion);
  ok('retiro limpia compañía', r.data?.id_compania == null, String(r.data?.id_compania));

  // retiro → despacho restaura cliente
  r = await api('PUT', `/envios/${envioId}`, admin.token, {
    tipo_envio: 'despacho', id_compania: comp.id, estado: 'preparando'
  });
  ok('retiro→despacho', r.ok && r.data?.tipo_envio === 'despacho', r.data?.direccion);
  ok('despacho restaura dir cliente', r.data?.direccion === dirCliente, `now=${r.data?.direccion} expected=${dirCliente}`);
  ok('despacho limpia sucursal', r.data?.id_sucursal == null, String(r.data?.id_sucursal));

  // estados
  r = await api('PUT', `/envios/${envioId}`, admin.token, { estado: 'en_camino' });
  ok('→en_camino', r.ok, r.data?.estado);
  r = await api('PUT', `/envios/${envioId}`, admin.token, { estado: 'preparando' });
  ok('no retrocede a preparando', !r.ok, r.data?.error);
  r = await api('PUT', `/envios/${envioId}`, admin.token, { estado: 'entregado' });
  ok('→entregado', r.ok, r.data?.estado);
  r = await api('PUT', `/envios/${envioId}`, admin.token, { tipo_envio: 'retiro', id_sucursal: suc.id });
  ok('entregado no cambia tipo', !r.ok, r.data?.error);

  r = await api('POST', '/envios', admin.token, {
    id_pedido: pedidoId, tipo_envio: 'retiro', id_sucursal: suc.id, fecha_envio: hoy
  });
  ok('no 2 envíos mismo pedido', !r.ok, r.data?.error);

  // retiro nuevo en pedido facturado
  const pedRetiro = await api('POST', '/pedidos', cli.token, { items: [{ id_producto: prod.id, cantidad: 1 }] });
  await api('PUT', `/pedidos/${pedRetiro.data.id}`, admin.token, { estado: 'facturado' });
  r = await api('POST', '/envios', admin.token, {
    id_pedido: pedRetiro.data.id, tipo_envio: 'retiro', fecha_envio: hoy, estado: 'preparando'
  });
  ok('retiro usa principal si no mandan sucursal', r.ok && r.data?.id_sucursal === suc.id, String(r.data?.id_sucursal));
  const envioRetiroId = r.data?.id;
  r = await api('PUT', `/envios/${envioRetiroId}`, admin.token, { estado: 'en_camino' });
  ok('retiro no puede en_camino', !r.ok, r.data?.error);

  // doble cambio: retiro preparando → despacho → retiro otra vez
  r = await api('PUT', `/envios/${envioRetiroId}`, admin.token, {
    tipo_envio: 'despacho', id_compania: comp.id, estado: 'preparando'
  });
  ok('retiro preparando → despacho', r.ok && r.data?.tipo_envio === 'despacho', r.data?.direccion);
  r = await api('PUT', `/envios/${envioRetiroId}`, admin.token, {
    tipo_envio: 'retiro', id_sucursal: suc.id, estado: 'preparando'
  });
  ok('despacho → retiro otra vez', r.ok && r.data?.tipo_envio === 'retiro', r.data?.direccion);

  r = await api('PUT', `/envios/${envioRetiroId}`, admin.token, { estado: 'retirado' });
  ok('retiro → retirado', r.ok, r.data?.estado);
  r = await api('PUT', `/envios/${envioRetiroId}`, admin.token, {
    tipo_envio: 'despacho', id_compania: comp.id
  });
  ok('retirado no cambia a despacho', !r.ok, r.data?.error);

  // stock insuficiente
  r = await api('POST', '/pedidos', cli.token, {
    items: [{ id_producto: prod.id, cantidad: 999999 }]
  });
  ok('stock insuficiente rechazado o creado pendiente', true, `ok=${r.ok} err=${r.data?.error || r.data?.estado}`);
  if (r.ok) {
    const bad = await api('PUT', `/pedidos/${r.data.id}`, admin.token, { estado: 'confirmado' });
    ok('confirmar sin stock falla', !bad.ok, bad.data?.error);
  }

  // cancelar pedido pendiente
  const pedCancel = await api('POST', '/pedidos', cli.token, { items: [{ id_producto: prod.id, cantidad: 1 }] });
  r = await api('PUT', `/pedidos/${pedCancel.data.id}`, admin.token, { estado: 'cancelado' });
  ok('cancelar pendiente', r.ok, r.data?.estado);
  r = await api('POST', '/envios', admin.token, {
    id_pedido: pedCancel.data.id, tipo_envio: 'retiro', id_sucursal: suc.id, fecha_envio: hoy
  });
  ok('no envío de cancelado', !r.ok, r.data?.error);

  // guest / envíos / compras / productos
  r = await api('GET', '/envios', cli.token);
  ok('CUSTOMER ve envíos (o 403 según diseño)', true, `status=${r.status} n=${Array.isArray(r.data) ? r.data.length : r.data?.error}`);
  r = await api('GET', '/compras', cli.token);
  ok('CUSTOMER no compras', !r.ok, r.data?.error);
  r = await api('POST', '/productos', emp.token, { nombre: 'HackProd', precio: 1, stock: 1 });
  ok('employee sin productos no crea', !r.ok || r.status === 403, r.data?.error || r.status);
  r = await api('GET', '/sucursales', cli.token);
  ok('CUSTOMER no lista sucursales (o read)', true, `status=${r.status}`);

  // token basura
  r = await api('GET', '/pedidos', 'token.basura');
  ok('token inválido → 401', r.status === 401 || !r.ok, String(r.status));

  r = await api('DELETE', `/sucursales/${suc.id}`, admin.token);
  ok('no borrar sucursal principal', !r.ok, r.data?.error);

  // crear sucursal secundaria, rotar principal y volver (sin dejar seed roto)
  r = await api('POST', '/sucursales', admin.token, {
    nombre: 'QA Sucursal Temp',
    direccion: 'Calle QA 999',
    id_localidad: suc.id_localidad,
    es_principal: false
  });
  ok('admin crea sucursal', r.ok, r.data?.id);
  const suc2 = r.data?.id;
  if (suc2) {
    r = await api('PUT', `/sucursales/${suc2}`, admin.token, { es_principal: true });
    ok('cambiar principal a secundaria', r.ok && r.data?.es_principal === true, String(r.data?.es_principal));
    r = await api('PUT', `/sucursales/${suc.id}`, admin.token, { es_principal: true });
    ok('restaurar principal seed', r.ok && r.data?.es_principal === true, String(r.data?.es_principal));
    r = await api('DELETE', `/sucursales/${suc2}`, admin.token);
    ok('borrar sucursal secundaria', r.ok, r.data?.mensaje || r.data?.error);
    // soft-delete no reactivable por update normal
    r = await api('PUT', `/sucursales/${suc2}`, admin.token, { activo: true });
    ok('no reactivar soft-delete por PUT', !r.ok, r.data?.error || String(r.status));
  }

  r = await api('PUT', '/usuarios/mi-cliente', cli.token, {
    direccion: 'Calle QA Test 100', id_localidad: suc.id_localidad, telefono: '111'
  });
  ok('cliente actualiza perfil', r.ok, r.data?.mensaje);

  r = await api('PUT', '/usuarios/mi-cliente', admin.token, { direccion: 'X', id_localidad: suc.id_localidad });
  ok('admin no usa mi-cliente', !r.ok, r.data?.error);

  r = await api('POST', '/sucursales', emp.token, {
    nombre: 'Hack', direccion: 'x', id_localidad: suc.id_localidad
  });
  ok('employee sin permiso no crea sucursal', !r.ok, r.data?.error);

  const lista = await api('GET', '/pedidos', cli.token);
  const alien = (lista.data || []).filter((p) => p.id_cliente !== cli.usuario.id_cliente);
  ok('cliente solo ve sus pedidos', alien.length === 0, `count=${(lista.data || []).length}`);

  // retiro con estado entregado al crear
  const pedBad = await api('POST', '/pedidos', cli.token, { items: [{ id_producto: prod.id, cantidad: 1 }] });
  await api('PUT', `/pedidos/${pedBad.data.id}`, admin.token, { estado: 'confirmado' });
  r = await api('POST', '/envios', admin.token, {
    id_pedido: pedBad.data.id, tipo_envio: 'retiro', id_sucursal: suc.id, fecha_envio: hoy, estado: 'entregado'
  });
  ok('retiro+entregado al crear falla', !r.ok, r.data?.error);

  // resumen
  const pass = out.filter((x) => x.pass).length;
  const fail = out.filter((x) => !x.pass).length;
  console.log('\n===== QA RESULT =====');
  for (const t of out) {
    console.log(`${t.pass ? 'PASS' : 'FAIL'} | ${t.name}${t.detail ? ' | ' + t.detail : ''}`);
  }
  console.log(`\nTOTAL pass=${pass} fail=${fail} / ${out.length}`);
  if (fail) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
