const crypto = require('crypto');

function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

  const baseId = (process.env.AIRTABLE_BASE_ID || '').trim();
  const token = (process.env.AIRTABLE_TOKEN || '').trim();
  const usuariosTableId = 'tblCzwRdwjK4tPM3Y';

  if (!baseId || !token) {
    return res.status(500).json({ error: 'Faltan AIRTABLE_BASE_ID o AIRTABLE_TOKEN en Vercel' });
  }

  const baseUrl = `https://api.airtable.com/v0/${baseId}/${usuariosTableId}`;
  const { accion, nombre, telefono, clave, rol, motoPlaca } = req.body || {};

  if (!telefono || !clave || !rol) {
    return res.status(400).json({ error: 'Completa teléfono, clave y tipo de cuenta.' });
  }

  const telLimpio = String(telefono).trim();
  const claveHash = hashPassword(String(clave).trim());
  const rolLimpio = String(rol).trim();

  try {
    const listRes = await fetch(`${baseUrl}?pageSize=100`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const listData = await listRes.json();

    if (!listRes.ok) {
      const detalle = listData.error?.message || listData.error?.type || JSON.stringify(listData);
      return res.status(listRes.status).json({ error: `Airtable: ${detalle}` });
    }

    const existente = (listData.records || []).find((r) => {
      const f = r.fields || {};
      return String(f.Telefono || '').trim() === telLimpio && String(f.Rol || '').trim() === rolLimpio;
    });

    if (accion === 'registro') {
      if (!nombre || !String(nombre).trim()) {
        return res.status(400).json({ error: 'Escribe tu nombre completo.' });
      }
      if (rolLimpio === 'Conductor' && (!motoPlaca || !String(motoPlaca).trim())) {
        return res.status(400).json({ error: 'Indica el modelo de tu moto y placa.' });
      }
      if (existente) {
        return res.status(409).json({ error: `Ya existe una cuenta de ${rolLimpio} con este teléfono.` });
      }

      const nuevoUsuario = {
        Nombre: String(nombre).trim(),
        Telefono: telLimpio,
        Clave_Hash: claveHash,
        Rol: rolLimpio,
        Moto_Placa: rolLimpio === 'Conductor' ? String(motoPlaca).trim() : '',
        Estado_Cuenta: 'Activo'
      };

      const createRes = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ records: [{ fields: nuevoUsuario }] })
      });
      const createData = await createRes.json();

      if (!createRes.ok) {
        const detalleCreate = createData.error?.message || createData.error?.type || JSON.stringify(createData);
        return res.status(createRes.status).json({ error: `Error al guardar: ${detalleCreate}` });
      }

      const creado = createData.records[0];
      return res.status(200).json({
        usuario: {
          id: creado.id,
          nombre: creado.fields.Nombre,
          telefono: creado.fields.Telefono,
          rol: creado.fields.Rol,
          motoPlaca: creado.fields.Moto_Placa || ''
        }
      });
    }

    if (accion === 'login') {
      if (!existente) {
        return res.status(404).json({ error: 'Cuenta no encontrada. Verifica tu teléfono o regístrate.' });
      }
      if (existente.fields.Estado_Cuenta === 'Suspendido') {
        return res.status(403).json({ error: 'Esta cuenta se encuentra suspendida.' });
      }
      if (existente.fields.Clave_Hash !== claveHash) {
        return res.status(401).json({ error: 'Clave incorrecta.' });
      }

      return res.status(200).json({
        usuario: {
          id: existente.id,
          nombre: existente.fields.Nombre,
          telefono: existente.fields.Telefono,
          rol: existente.fields.Rol,
          motoPlaca: existente.fields.Moto_Placa || ''
        }
      });
    }

    return res.status(400).json({ error: 'Acción inválida' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
