const API_URL = 'http://localhost:5000/api'; // Default port based on typical express setups

async function login(email, password) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  return data.token;
}

async function runTest() {
  console.log('Logging in talents...');
  const token1 = await login('alice@taskpipeline.com', 'talent123');
  const token2 = await login('bob@taskpipeline.com', 'talent123');

  if (!token1 || !token2) {
    console.error('Failed to login. Please ensure the server is running and the database is seeded.');
    return;
  }

  // Find an open task
  console.log('Fetching available tasks...');
  const res = await fetch(`${API_URL}/talent/tasks/available`, {
    headers: { Authorization: `Bearer ${token1}` }
  });
  
  if (!res.ok) {
    console.error('Failed to fetch tasks. Is the server running?');
    return;
  }
  
  const tasks = await res.json();
  
  if (tasks.length === 0) {
    console.log('No open tasks found. Run `npm run seed` first to generate some tasks.');
    return;
  }

  const taskId = tasks[0]._id;
  console.log(`Testing race condition on Task ID: ${taskId}`);

  console.log('Sending two claim requests simultaneously...');
  
  // Create two simultaneous requests
  const req1 = fetch(`${API_URL}/talent/tasks/${taskId}/claim`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token1}` }
  }).then(async r => ({ talent: 'Alice', status: r.status, body: await r.json() }));

  const req2 = fetch(`${API_URL}/talent/tasks/${taskId}/claim`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token2}` }
  }).then(async r => ({ talent: 'Bob', status: r.status, body: await r.json() }));

  // Fire requests exactly at the same time
  const results = await Promise.all([req1, req2]);
  
  console.log('\n--- Results ---');
  results.forEach(res => {
    console.log(`${res.talent} (Status ${res.status}):`, res.body.message || 'Success! Task claimed.');
  });
  
  const successCount = results.filter(r => r.status === 200).length;
  if (successCount === 1) {
    console.log('\n✅ Test Passed: Only one user was able to claim the task.');
  } else {
    console.log(`\n❌ Test Failed: ${successCount} users were able to claim the task.`);
  }
}

runTest();
