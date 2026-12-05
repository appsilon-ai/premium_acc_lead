// Browser-safe proxy for the Marketing Studio receipt outbox status.
// submissionKey is an unguessable per-form nonce; the Studio bearer secret never reaches the browser.
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method not allowed' });
  }
  const submissionKey = String(req.query?.submissionKey || '').trim();
  if (!/^[a-zA-Z0-9:_-]{16,128}$/.test(submissionKey)) {
    return res.status(400).json({ error: 'invalid submission key' });
  }
  const ingestUrl = process.env.MARKETING_STUDIO_LEAD_URL;
  const token = process.env.MARKETING_STUDIO_LEAD_TOKEN;
  if (!ingestUrl || !token) return res.status(503).json({ error: 'status unavailable' });
  const statusUrl = new URL('/api/leads/receipt-status', ingestUrl);
  statusUrl.searchParams.set('submission_key', submissionKey);
  try {
    const response = await fetch(statusUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    const body = await response.json().catch(() => ({}));
    return res.status(response.status).json(body);
  } catch {
    return res.status(502).json({ error: 'status unavailable' });
  }
}
