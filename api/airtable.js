module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const baseId = (process.env.AIRTABLE_BASE_ID || '').trim();
  const token = (process.env.AIRTABLE_TOKEN || '').trim();
  const serviciosTableId = 'tblvVc1G6un1wKNVv';

  if (!baseId || !token) {
    return res.status(500).json({ error: 'Faltan AIRTABLE_BASE_ID o AIRTABLE_TOKEN en Vercel' });
  }

  const tableUrl = `https://api.airtable.com/v0/${baseId}/${serviciosTableId}`;

  try {
    if (req.method === 'GET') {
      const response = await fetch(`${tableUrl}?pageSize=100`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok) {
        const detalle = data.error?.message || data.error?.type || JSON.stringify(data);
        return res.status(response.status).json({ error: `Airtable: ${detalle}` });
      }
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const fields = req.body?.fields || req.body || {};
      const response = await fetch(tableUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ records: [{ fields }] })
      });
      const data = await response.json();
      if (!response.ok) {
        const detalle = data.error?.message || data.error?.type || JSON.stringify(data);
        return res.status(response.status).json({ error: `Airtable: ${detalle}` });
      }
      return res.status(200).json(data);
    }

    if (req.method === 'PATCH') {
      const { id, fields } = req.body || {};
      if (!id || !fields) {
        return res.status(400).json({ error: 'Falta id o fields para actualizar' });
      }
      const response = await fetch(`${tableUrl}/${id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ fields })
      });
      const data = await response.json();
      if (!response.ok) {
        const detalle = data.error?.message || data.error?.type || JSON.stringify(data);
        return res.status(response.status).json({ error: `Airtable: ${detalle}` });
      }
      return res.status(200).json(data);
    }

    return res.status(405).json({ error: 'Método no permitido' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
