const http = require('http');

const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/developers/4/mistakes',
  method: 'GET'
};

const req = http.request(options, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    console.log('GET Status:', res.statusCode);
    console.log('GET Response:', data);
  });
});

req.on('error', (error) => {
  console.error('Error:', error);
});

req.end();
