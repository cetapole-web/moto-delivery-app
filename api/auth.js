module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const baseId = (process.env.AIRTABLE_BASE_ID || '').trim();
  const token = (process.env.AIRTABLE_TOKEN || '').trim();
  const tableId = 'tblCzwRdwjK4tPM3Y';

  const r = await fetch(`https://api.airtable.com/v0/${baseId}/${tableId}?pageSize=1`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const text = await r.text();

  return res.status(200).json({
    airtableStatus: r.status,
    baseIdUsado: baseId,
    tokenEmpiezaCon: token.slice(0, 7),
    largoToken: token.length,
    respuestaAirtable: text
  });
};
