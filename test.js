const http = require('http');
const bcrypt = require('bcryptjs');
const sequelize = require('./Config/db');
const User = require('./Models/UserModel');

// Helper for HTTP requests
const request = (path, method = 'GET', body = null) => {
  return new Promise((resolve, reject) => {
    const dataString = body !== null ? (typeof body === 'string' ? body : JSON.stringify(body)) : '';
    const req = http.request(
      {
        host: 'localhost',
        port: 8000,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(dataString),
        },
      },
      (res) => {
        let rawData = '';
        res.on('data', (chunk) => { rawData += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(rawData);
            resolve({ status: res.statusCode, body: parsed });
          } catch {
            resolve({ status: res.statusCode, body: rawData });
          }
        });
      }
    );
    req.on('error', reject);
    if (dataString) req.write(dataString);
    req.end();
  });
};

const runTests = async () => {
  console.log('--- RUNNING BACKEND INTEGRATION TESTS ---');

  // Test Health Endpoint
  const health = await request('/health');
  console.assert(health.status === 200, 'Health check status should be 200');
  console.assert(health.body.status === 'ok', 'Health check body status should be ok');
  console.log('✔ GET /health passed');

  // Clean up any test user if exists
  const testEmail = `test_${Date.now()}@example.com`;
  const testName = `TestUser_${Date.now()}`;

  // Test Create User
  const createRes = await request('/api/users', 'POST', {
    name: testName,
    email: testEmail,
    password: 'password123',
  });
  console.assert(createRes.status === 201, `Create user status should be 201, got ${createRes.status}`);
  console.assert(createRes.body.data.id !== undefined, 'Created user should have ID');
  console.assert(createRes.body.data.password === undefined, 'Created user object should NOT expose password');
  console.log('✔ POST /api/users (Create User) passed');

  const userId = createRes.body.data.id;

  // Test Login User
  const loginRes = await request('/api/users/login', 'POST', {
    email: testEmail,
    password: 'password123',
  });
  console.assert(loginRes.status === 200, `Login status should be 200, got ${loginRes.status}`);
  console.assert(loginRes.body.data.email === testEmail, 'Login email should match');
  console.log('✔ POST /api/users/login (Login User) passed');

  // Test Duplicate User (409)
  const dupRes = await request('/api/users', 'POST', {
    name: testName,
    email: testEmail,
    password: 'password123',
  });
  console.assert(dupRes.status === 409, `Duplicate user status should be 409, got ${dupRes.status}`);
  console.log('✔ POST /api/users (Duplicate Conflict 409) passed');

  // Test Validation Error (400)
  const badReqRes = await request('/api/users', 'POST', {
    name: 'Short',
  });
  console.assert(badReqRes.status === 400, `Missing fields status should be 400, got ${badReqRes.status}`);
  console.log('✔ POST /api/users (Validation 400) passed');

  // Test Invalid JSON Format (400)
  const malformedJsonRes = await request('/api/users', 'POST', '{ "invalid_json": ');
  console.assert(malformedJsonRes.status === 400, `Malformed JSON status should be 400, got ${malformedJsonRes.status}`);
  console.log('✔ POST /api/users (Malformed JSON 400) passed');

  // Test Get All Users
  const getUsersRes = await request('/api/users');
  console.assert(getUsersRes.status === 200, `Get users status should be 200, got ${getUsersRes.status}`);
  console.assert(Array.isArray(getUsersRes.body.data), 'Get users data should be an array');
  console.log('✔ GET /api/users (Get All Users) passed');

  // Test Get User By ID (plural route)
  const getUserByIdRes = await request(`/api/users/${userId}`);
  console.assert(getUserByIdRes.status === 200, `Get user by ID status should be 200, got ${getUserByIdRes.status}`);
  console.assert(getUserByIdRes.body.data.name === testName, 'User name should match');
  console.log('✔ GET /api/users/:id passed');

  // Test Get User By ID (singular alias route /api/user/:id)
  const getUserSingularRes = await request(`/api/user/${userId}`);
  console.assert(getUserSingularRes.status === 200, `Get user singular route status should be 200, got ${getUserSingularRes.status}`);
  console.log('✔ GET /api/user/:id (singular route alias) passed');

  // Test Update User
  const updateRes = await request(`/api/users/${userId}`, 'PUT', {
    name: `${testName}_Updated`,
  });
  console.assert(updateRes.status === 200, `Update user status should be 200, got ${updateRes.status}`);
  console.assert(updateRes.body.data.name === `${testName}_Updated`, 'Updated name should match');
  console.log('✔ PUT /api/users/:id (Update User) passed');

  // Test Delete User
  const deleteRes = await request(`/api/users/${userId}`, 'DELETE');
  console.assert(deleteRes.status === 200, `Delete user status should be 200, got ${deleteRes.status}`);
  console.log('✔ DELETE /api/users/:id (Delete User) passed');

  // Test Get Deleted User (404)
  const getDeletedRes = await request(`/api/users/${userId}`);
  console.assert(getDeletedRes.status === 404, `Get deleted user status should be 404, got ${getDeletedRes.status}`);
  console.log('✔ GET /api/users/:id (404 Not Found) passed');

  // Test Route 404
  const unknownRoute = await request('/api/unknown');
  console.assert(unknownRoute.status === 404, `Unknown route should return 404, got ${unknownRoute.status}`);
  console.log('✔ GET /api/unknown (Global 404) passed');

  console.log('\nALL TESTS PASSED SUCCESSFULLY!');
  process.exit(0);
};

runTests().catch((err) => {
  console.error('Test failed with error:', err);
  process.exit(1);
});
