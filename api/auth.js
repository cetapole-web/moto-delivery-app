const crypto = require('crypto');

function hashClave(clave) {
  return crypto.createHash('sha256').update(String(clave)).digest('hex');
}

function normalizarTelefono(tel) {
  return String(tel || '').replace(/\D/g, '');
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido. Usa POST.' });
  }

  try {
    const baseId = (process.env.AIRTABLE_BASE_ID || '').trim();
    const token = (process.env.AIRTABLE_TOKEN || '').trim();
    const usuariosTableId = 'tblCzwRdwjK4tPM3Y';

    if (!baseId || !token) {
      return res.status(500).json({
        error: 'Faltan variables de entorno AIRTABLE_BASE_ID o AIRTABLE_TOKEN en Vercel.'
      });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const accion = String(body.accion || '').trim().toLowerCase();
    const nombre = String(body.nombre || '').trim();
    const telefonoLimpio = normalizarTelefono(body.telefono);
    const clave = String(body.clave || '').trim();
    const rol = String(body.rol || 'Pasajero').trim();
    const motoPlaca = String(body.motoPlaca || body.moto_placa || '').trim();

    if (!accion || !telefonoLimpio || !clave) {
      return res.status(400).json({
        error: 'Faltan datos obligatorios: accion, telefono o clave.'
      });
    }

    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    const baseUrl = `https://api.airtable.com/v0/${baseId}/${usuariosTableId}`;

    // Buscar registros existentes y filtrar por teléfono normalizado
    const listRes = await fetch(`${baseUrl}?pageSize=100`, {
      method: 'GET',
      headers
    });
    const listData = await listRes.json();

    if (!listRes.ok) {
      return res.status(listRes.status).json({
        error: `Airtable: ${listData.error?.message || listData.error?.type || JSON.stringify(listData)}`
      });
    }

    const records = Array.isArray(listData.records) ? listData.records : [];
    const existente = records.find((r) => {
      const telCampo = normalizarTelefono(r.fields?.Telefono);
      return telCampo && telCampo === telefonoLimpio;
    });

    const claveHash = hashClave(clave);

    // REGISTRO
    if (accion === 'registro') {
      if (!nombre) {
        return res.status(400).json({ error: 'El nombre es obligatorio para crear una cuenta.' });
      }

      if (existente) {
        return res.status(409).json({
          error: 'Ya existe una cuenta registrada con ese número de teléfono.'
        });
      }

      const camposCrear = {
        Nombre: nombre,
        Telefono: telefonoLimpio,
        Clave_Hash: claveHash,
        Rol: rol || 'Pasajero',
        Estado_Cuenta: 'Activo'
      };

      if (motoPlaca) {
        camposCrear.Moto_Placa = motoPlaca;
      }

      const createRes = await fetch(baseUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ fields: camposCrear })
      });

      const createData = await createRes.json();

      if (!createRes.ok) {
        return res.status(createRes.status).json({
          error: `Error al crear usuario en Airtable: ${createData.error?.message || JSON.stringify(createData)}`
        });
      }

      const f = createData.fields || {};
      return res.status(200).json({
        ok: true,
        mensaje: 'Cuenta creada exitosamente.',
        usuario: {
          id: createData.id,
          nombre: f.Nombre || nombre,
          telefono: f.Telefono || telefonoLimpio,
          rol: f.Rol || rol,
          motoPlaca: f.Moto_Placa || motoPlaca || '',
          estadoCuenta: f.Estado_Cuenta || 'Activo'
        }
      });
    }

    // LOGIN
    if (accion === 'login') {
      if (!existente) {
        return res.status(404).json({
          error: 'Cuenta no encontrada con ese número de teléfono.'
        });
      }

      const f = existente.fields || {};
      const hashGuardado = String(f.Clave_Hash || '').trim();

      if (!hashGuardado || hashGuardado !== claveHash) {
        return res.status(401).json({
          error: 'Clave incorrecta.'
        });
      }

      return res.status(200).json({
        ok: true,
        mensaje: 'Inicio de sesión exitoso.',
        usuario: {
          id: existente.id,
          nombre: f.Nombre || '',
          telefono: f.Telefono || telefonoLimpio,
          rol: f.Rol || 'Pasajero',
          motoPlaca: f.Moto_Placa || '',
          estadoCuenta: f.Estado_Cuenta || 'Activo'
        }
      });
    }

    return res.status(400).json({
      error: 'Acción no válida. Usa "registro" o "login".'
    });
  } catch (err) {
    return res.status(500).json({
      error: `Error interno del servidor: ${err.message || String(err)}`
    });
  }
};
