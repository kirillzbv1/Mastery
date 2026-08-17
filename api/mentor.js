export const config = { runtime: 'edge' };

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonError('Method not allowed', 405);
  }

  let body;
  try {
    body = await req.json();
  } catch (e) {
    return jsonError('Malformed request body', 400);
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return jsonError('Request must include a non-empty messages array', 400);
  }

  const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
  if (!ANTHROPIC_API_KEY) {
    return jsonError('API key not configured. Add ANTHROPIC_API_KEY to Vercel environment variables.', 500);
  }

  const model = process.env.MENTOR_MODEL || 'claude-sonnet-5';
  const maxTokens = parseInt(process.env.MENTOR_MAX_TOKENS, 10) || 1024;

  let response;
  try {
    response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        system: body.system,
        messages: body.messages,
      }),
    });
  } catch (e) {
    return jsonError('Failed to reach Anthropic API: ' + e.message, 502);
  }

  let data;
  try {
    data = await response.json();
  } catch (e) {
    return jsonError('Anthropic API returned a malformed response', 502);
  }

  if (!response.ok) {
    const message = (data && data.error && data.error.message) || 'Anthropic API error';
    return jsonError(message, response.status);
  }

  return new Response(JSON.stringify(data), {
    status: response.status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}
