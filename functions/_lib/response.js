const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store'
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}

function ok(data, extraHeaders = {}) {
  return json({ ok: true, data }, 200, extraHeaders);
}

function fail(message, status = 400, code = 'BAD_REQUEST', extra = {}) {
  return json({ ok: false, code, message, ...extra }, status);
}

function methods(req, allowed) {
  if (!allowed.includes(req.method)) {
    return fail('Method not allowed', 405, 'METHOD_NOT_ALLOWED', {
      allowed
    });
  }
  return null;
}

function corsHeaders(req) {
  const origin = req.headers.get('Origin') || '';
  const allowed = ['https://hjymanage.pages.dev', 'https://hjymanage.com', 'http://localhost:8788', 'http://localhost:3000'];
  const use = allowed.includes(origin) ? origin : '*';
  return {
    'Access-Control-Allow-Origin': use,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
}

function handleOptions(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }
  return null;
}

module.exports = { json, ok, fail, methods, corsHeaders, handleOptions };