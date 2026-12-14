'use strict';
const http = require('http');
const handler = require('./api/index');
const PORT = process.env.PORT || 7000;
http.createServer((req, res) => handler(req, res)).listen(PORT, () => {
  console.log('http://127.0.0.1:' + PORT + '/manifest.json');
});
