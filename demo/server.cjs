'use strict';
const http = require('node:http');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

async function start(port = 0) {
  // Every source path is fixed. The VM shares the trusted code used in the tests.
  const program = ['qa/mock.js', 'qa/release-mock.js', 'src/Code.gs', 'demo/seed.js']
    .map(read).join('\n');
  const { sample, endpoints, html } = vm.runInNewContext(program, {
    require, Buffer, URL, TextEncoder, template: read('src/Index.html')
  });
  const page = html.replace('<head>', '<head><script src="/bridge.js"></script>')
    .replace('Sign in to your dental clinic workspace.',
      'Local demo · Synthetic data only. Use the credentials shown in your terminal.');
  const bridge = read('demo/bridge.js');
  let host, origin;
  const server = http.createServer(async (req, res) => {
    function send(status, body, type = 'application/json') {
      res.writeHead(status, {
        'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
        'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'"
      });
      res.end(body);
    }
    if (req.headers.host !== host) return send(403, '{}');
    if (req.method === 'GET' && req.url.split('?')[0] === '/') return send(200, page, 'text/html');
    if (req.method === 'GET' && req.url === '/bridge.js') return send(200, bridge, 'text/javascript');
    if (req.method !== 'POST' || req.url !== '/rpc') return send(404, '{}');
    if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') {
      return send(403, '{}');
    }
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        if ((size += chunk.length) > 3 * 1024 * 1024) return send(413, '{}');
        chunks.push(chunk);
      }
      const {method, args} = JSON.parse(Buffer.concat(chunks).toString());
      if (typeof method !== 'string' || !Object.hasOwn(endpoints,method) ||
          !Array.isArray(args) || args.length > 3) return send(400, '{}');
      const result = endpoints[method](...args);
      if (method === 'clinicLogin') result.deviceUrl = origin + '/';
      return send(200, JSON.stringify(result ?? null));
    } catch (error) {
      return send(400, JSON.stringify({error: String(error.message).slice(0,180)}));
    }
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  host = '127.0.0.1:' + server.address().port;
  origin = 'http://' + host;
  return {server, origin, sample};
}
module.exports = {start};
if (require.main === module) {
  start().then(({origin, sample}) => {
    console.log('Local demo only. Open ' + origin + '/');
    console.log('Temporary demo logins. Never enter real data or reuse these passwords.');
    for (const [role, password] of Object.entries(sample)) console.log(role, password);
    console.log('Press Ctrl+C to discard the data and credentials.');
  }).catch(() => { console.error('Could not start the local demo. Check the Node version and local ports.'); process.exitCode = 1; });
}

