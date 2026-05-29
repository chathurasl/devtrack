const http = require('http');

const postData = JSON.stringify({
  description: 'test',
  deduction: 5,
  date: '2026-04-22'
});

const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/mistakes/3',
  method: 'PUT',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    console.log('PUT Status:', res.statusCode);
    console.log('PUT Response:', data);
  });
});

req.on('error', (error) => {
  console.error('Error:', error);
});

req.write(postData);
req.end();
