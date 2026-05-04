'use strict';
const http = require('http');
const fs   = require('fs');
const path = require('path');

const ROOT         = __dirname;
const PORT_START   = 3000;
const PORT_END     = 3009;
const IDLE_TIMEOUT = 30 * 60 * 1000; // 30 minutes

let idleTimer;
function resetIdleTimer() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    process.stdout.write('\n  No activity for 30 minutes — shutting down.\n\n');
    server.close(() => process.exit(0));
  }, IDLE_TIMEOUT);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.ttf':  'font/ttf',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
};

const server = http.createServer((req, res) => {
  resetIdleTimer();

  let urlPath = req.url.split('?')[0];

  // Keepalive ping from the browser tab
  if (urlPath === '/ping') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (urlPath === '/') urlPath = '/index.html';

  // Prevent path traversal
  const abs = path.normalize(path.join(ROOT, urlPath));
  if (!abs.startsWith(ROOT + path.sep) && abs !== ROOT) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(abs, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found: ' + urlPath);
      return;
    }
    const ext  = path.extname(abs).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(data);
  });
});

function tryListen(port) {
  if (port > PORT_END) {
    // Print a machine-readable failure token the .bat can detect
    process.stdout.write('PORT:NONE\n');
    process.stderr.write(
      'ERROR: All ports ' + PORT_START + '-' + PORT_END + ' are in use. ' +
      'Free one and restart.\n'
    );
    process.exit(1);
  }

  server.once('error', err => {
    if (err.code === 'EADDRINUSE') {
      tryListen(port + 1);
    } else {
      process.stderr.write('Server error: ' + err.message + '\n');
      process.exit(1);
    }
  });

  server.listen(port, '127.0.0.1', () => {
    resetIdleTimer();
    // First line is machine-readable for the .bat
    process.stdout.write('PORT:' + port + '\n');
    process.stdout.write('\n');
    process.stdout.write('  Enigma Simulator running at:\n');
    process.stdout.write('  http://localhost:' + port + '\n');
    if (port !== PORT_START) {
      process.stdout.write('  (port ' + PORT_START + ' was busy — using ' + port + ')\n');
    }
    process.stdout.write('\n');
    process.stdout.write('  Press Ctrl+C to stop.\n');
    process.stdout.write('\n');
  });
}

tryListen(PORT_START);
