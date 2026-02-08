#!/usr/bin/env node

/**
 * GitHub Copilot Device Flow Authentication
 * Gets a Copilot API token and saves it for the proxy
 */

const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

const GITHUB_CLIENT_ID = 'Iv1.b507a08c87ecfe98'; // VS Code Copilot client ID
const TOKEN_PATH = path.join(os.homedir(), '.openclaw', 'credentials', 'github-copilot.token.json');

function httpsPost(hostname, path, data, headers = {}) {
  return new Promise((resolve, reject) => {
    const body = typeof data === 'string' ? data : JSON.stringify(data);
    const options = {
      hostname,
      path,
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        ...headers
      }
    };
    
    const req = https.request(options, (res) => {
      let responseData = '';
      res.on('data', chunk => responseData += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(responseData)); }
        catch { resolve(responseData); }
      });
    });
    
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function httpsGet(hostname, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname,
      path,
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        ...headers
      }
    };
    
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { resolve(data); }
      });
    });
    
    req.on('error', reject);
    req.end();
  });
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log('🔑 GitHub Copilot Device Flow Authentication\n');
  
  // Step 1: Request device code
  console.log('Step 1: Requesting device code...');
  const deviceResponse = await httpsPost('github.com', '/login/device/code', 
    JSON.stringify({ client_id: GITHUB_CLIENT_ID, scope: 'read:user' }),
    { 'Content-Type': 'application/json' }
  );
  
  if (!deviceResponse.device_code) {
    console.error('Failed to get device code:', deviceResponse);
    process.exit(1);
  }
  
  const { device_code, user_code, verification_uri, interval } = deviceResponse;
  
  console.log('\n┌──────────────────────────────────────────╮');
  console.log(`│  Visit: ${verification_uri}`);
  console.log(`│  Code:  ${user_code}`);
  console.log('├──────────────────────────────────────────╯\n');
  console.log('Step 2: Waiting for authorization...');
  
  // Step 2: Poll for token  
  let oauthToken = null;
  const pollInterval = (interval || 5) * 1000;
  const maxAttempts = 60; // 5 minutes max
  
  for (let i = 0; i < maxAttempts; i++) {
    await sleep(pollInterval);
    
    const tokenResponse = await httpsPost('github.com', '/login/oauth/access_token',
      JSON.stringify({
        client_id: GITHUB_CLIENT_ID,
        device_code: device_code,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code'
      })
    );
    
    if (tokenResponse.access_token) {
      oauthToken = tokenResponse.access_token;
      console.log('✓ GitHub OAuth token received!');
      break;
    }
    
    if (tokenResponse.error === 'authorization_pending') {
      process.stdout.write('.');
      continue;
    }
    
    if (tokenResponse.error === 'slow_down') {
      await sleep(5000);
      continue;
    }
    
    if (tokenResponse.error === 'expired_token') {
      console.error('\n✗ Device code expired. Please try again.');
      process.exit(1);
    }
    
    if (tokenResponse.error === 'access_denied') {
      console.error('\n✗ Authorization denied.');
      process.exit(1);
    }
  }
  
  if (!oauthToken) {
    console.error('\n✗ Timeout waiting for authorization.');
    process.exit(1);
  }
  
  // Step 3: Exchange OAuth token for Copilot token
  console.log('\nStep 3: Getting Copilot API token...');
  
  const copilotResponse = await httpsGet('api.github.com', '/copilot_internal/v2/token', {
    'Authorization': `token ${oauthToken}`,
    'User-Agent': 'GithubCopilot/1.245.0',
    'Editor-Version': 'vscode/1.95.0',
    'Editor-Plugin-Version': 'copilot/1.245.0'
  });
  
  if (!copilotResponse.token) {
    console.error('✗ Failed to get Copilot token:', JSON.stringify(copilotResponse));
    process.exit(1);
  }
  
  // Step 4: Save token
  const tokenData = {
    token: copilotResponse.token,
    expiresAt: copilotResponse.expires_at ? copilotResponse.expires_at * 1000 : Date.now() + 30 * 60 * 1000,
    oauthToken: oauthToken,
    createdAt: Date.now()
  };
  
  // Ensure directory exists
  const dir = path.dirname(TOKEN_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokenData, null, 2));
  
  const expiresInMin = Math.floor((tokenData.expiresAt - Date.now()) / 1000 / 60);
  
  console.log('✓ Copilot token saved to:', TOKEN_PATH);
  console.log(`✓ Expires in ${expiresInMin} minutes`);
  console.log('\n🚀 Ready to start proxy!');
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
