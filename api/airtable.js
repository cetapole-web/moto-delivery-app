export default async function handler(req, res) {
  // Permitir peticiones desde el navegador
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const baseId = process.env.AIRTABLE_BASE_ID;
  const token = process.env.AIRTABLE_TOKEN;
  const tableName = 'Servicios';

  if (!baseId || !token) {
    return res.status(500).json({
      error: 'Faltan variables de entorno AIRTABLE_BASE_ID o AIRTABLE_TOKEN'
    });
  }

  const baseUrl = `https://api.airtable.com/v0/${baseId}/${encodeURIComponent(tableName)}`;

  try {
    // 1. LEER SERVICIOS (GET)
    if (req.method === 'GET') {
      const estado = req.query.estado;
      let url = `${baseUrl}?sort[0][field]=ID_Servicio&sort[0][direction]=desc`;

      if (estado) {
        const formula = encodeURIComponent(`{Estado} = '${estado}'`);
        url += `&filterByFormula=${formula}`;
      }

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      return res.status(response.status).json(data);
    }

    // 2. CREAR NUEVO VIAJE O DELIVERY (POST)
    if (req.method === 'POST') {
      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          records: [{ fields: req.body.fields }]
        })
      });
      const data = await response.json();
      return res.status(response.status).json(data);
    }

    // 3. ACTUALIZAR ESTADO DEL VIAJE / ASIGNAR CONDUCTOR (PATCH)
    if (req.method === 'PATCH') {
      const { id, fields } = req.body;
      if (!id) {
        return res.status(400).json({ error: 'Falta el ID del registro de Airtable' });
      }

      const response = await fetch(baseUrl, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          records: [{ id, fields }]
        })
      });
      const data = await response.json();
      return res.status(response.status).json(data);
    }

    return res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}