// Mastery sync — whole-state blob keyed by the user's sync code.
// Requires a Vercel KV / Upstash Redis store connected to the project
// (env vars KV_REST_API_URL + KV_REST_API_TOKEN are added automatically).
export default async function handler(req, res) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return res.status(500).json({ error: 'KV not configured. In Vercel: Storage → Create Database → Upstash Redis → Connect to this project, then redeploy.' });
  }
  const id = String(req.query.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (id.length < 4) return res.status(400).json({ error: 'Sync code must be at least 4 characters.' });
  const key = 'mastery:' + id;

  try {
    if (req.method === 'GET') {
      const r = await fetch(`${url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: 'Bearer ' + token }
      });
      const j = await r.json();
      return res.status(200).json({ data: j.result ? JSON.parse(j.result) : null });
    }
    if (req.method === 'POST') {
      const payload = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
      if (payload.length > 900000) return res.status(413).json({ error: 'Payload too large.' });
      const r = await fetch(`${url}/set/${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'text/plain' },
        body: payload
      });
      const j = await r.json();
      if (j.error) return res.status(500).json({ error: j.error });
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: 'Sync failed: ' + e.message });
  }
}
