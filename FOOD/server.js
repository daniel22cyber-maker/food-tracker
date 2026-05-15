const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 3456;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css',
  '.js':   'application/javascript',
  '.json': 'application/json',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.webp': 'image/webp',
  '.svg':  'image/svg+xml',
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-calls',
};

http.createServer((req, res) => {

  // Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  // ── Proxy route ──────────────────────────────────────────────
  if (req.url === '/api/claude' && req.method === 'POST') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      let parsed;
      try { parsed = JSON.parse(body); } catch {
        res.writeHead(400, CORS); res.end(JSON.stringify({error:'bad json'})); return;
      }

      const { apiKey, payload } = parsed;
      if (!apiKey) {
        res.writeHead(401, CORS); res.end(JSON.stringify({error:'missing api key'})); return;
      }

      const bodyStr = JSON.stringify(payload);
      const opts = {
        hostname: 'api.anthropic.com',
        path:     '/v1/messages',
        method:   'POST',
        headers: {
          'Content-Type':    'application/json',
          'Content-Length':  Buffer.byteLength(bodyStr),
          'x-api-key':       apiKey,
          'anthropic-version': '2023-06-01',
        }
      };

      const pr = https.request(opts, ar => {
        let data = '';
        ar.on('data', c => data += c);
        ar.on('end', () => {
          res.writeHead(ar.statusCode, { ...CORS, 'Content-Type': 'application/json' });
          res.end(data);
        });
      });

      pr.on('error', e => {
        res.writeHead(502, CORS);
        res.end(JSON.stringify({ error: e.message }));
      });

      pr.write(bodyStr);
      pr.end();
    });
    return;
  }

  // ── Static files ─────────────────────────────────────────────
  let urlPath = req.url.split('?')[0];
  if (urlPath === '/' || urlPath === '') urlPath = '/index.html';

  const filePath = path.join(__dirname, urlPath);

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, CORS);
      res.end('Not found: ' + urlPath);
      return;
    }
    const ext  = path.extname(filePath);
    const mime = MIME[ext] || 'text/plain';
    res.writeHead(200, { ...CORS, 'Content-Type': mime });
    res.end(data);
  });

}).listen(PORT, () => {
  console.log(`✅ Nutrition Tracker running → http://localhost:${PORT}`);
  console.log(`   Proxy ready at /api/claude`);
});
