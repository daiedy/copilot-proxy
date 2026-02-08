#!/usr/bin/env node

/**
 * GitHub Copilot Proxy Server
 * Direct connection to GitHub Copilot API without VS Code extension
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PROXY_PORT = 3333;
const OPENCLAW_TOKEN_PATH = path.join(os.homedir(), '.openclaw', 'credentials', 'github-copilot.token.json');
const GITHUB_API_BASE = 'api.githubcopilot.com';

// Token refresh buffer - refresh 5 minutes before expiration
const TOKEN_REFRESH_BUFFER = 5 * 60 * 1000;

// Model mapping
const MODEL_MAPPING = {
  'claude-sonnet-4': 'claude-sonnet-4',
  'claude-sonnet-4.5': 'claude-sonnet-4',
  'claude-opus-4': 'claude-opus-4',
  'claude-opus-4.5': 'claude-opus-4',
  'claude-haiku-4': 'claude-haiku-4',
  'claude-haiku-4.5': 'claude-haiku-4',
  'gpt-4o': 'gpt-4o',
  'gpt-4': 'gpt-4o',
  'gpt-3.5-turbo': 'gpt-3.5-turbo',
  'o1': 'o1-preview',
  'o1-preview': 'o1-preview',
  'o1-mini': 'o1-mini'
};

// Token cache
let cachedCopilotToken = null;
let tokenExpiresAt = 0;
let isRefreshingToken = false;

/**
 * Refresh token using OpenClaw CLI (non-interactive)
 */
async function refreshTokenViaCLI() {
  const { execSync } = require('child_process');
  
  try {
    console.log('🔄 Auto-refreshing token via OpenClaw...');
    // OpenClaw should have refresh capability
    execSync('openclaw models auth refresh github-copilot 2>/dev/null', { 
      timeout: 30000,
      stdio: 'pipe'
    });
    console.log('✓ Token refreshed via OpenClaw');
    return true;
  } catch (error) {
    // Refresh command may not exist or fail silently
    return false;
  }
}

/**
 * Load Copilot token from OpenClaw credentials
 * Token is already a Copilot API token (not OAuth), ready to use directly
 */
function getOpenClawCopilotToken() {
  try {
    if (!fs.existsSync(OPENCLAW_TOKEN_PATH)) {
      console.error('✗ OpenClaw Copilot token not found:', OPENCLAW_TOKEN_PATH);
      console.error('  Run: openclaw models auth login-github-copilot');
      return null;
    }
    
    const tokenData = JSON.parse(fs.readFileSync(OPENCLAW_TOKEN_PATH, 'utf8'));
    
    if (!tokenData.token) {
      console.error('✗ Token not found in credentials file');
      return null;
    }
    
    // Check if token is expired
    const now = Date.now();
    if (tokenData.expiresAt && now >= tokenData.expiresAt - TOKEN_REFRESH_BUFFER) {
      console.log('⚠️  Token expires soon or expired');
      return { token: tokenData.token, expiresAt: tokenData.expiresAt, expired: true };
    }
    
    // Return token and expiration info
    return {
      token: tokenData.token,
      expiresAt: tokenData.expiresAt || (now + 30 * 60 * 1000),
      expired: false
    };
  } catch (error) {
    console.error('✗ Token read error:', error.message);
    return null;
  }
}

/**
 * Get valid Copilot token (with caching and auto-refresh from OpenClaw credentials)
 */
async function getValidCopilotToken() {
  const now = Date.now();
  
  // Check if cached token is still valid
  if (cachedCopilotToken && now < tokenExpiresAt - TOKEN_REFRESH_BUFFER) {
    return cachedCopilotToken;
  }
  
  console.log('🔄 Loading Copilot token from OpenClaw...');
  let tokenInfo = getOpenClawCopilotToken();
  
  // Try to refresh if expired and not already refreshing
  if ((!tokenInfo || tokenInfo.expired) && !isRefreshingToken) {
    isRefreshingToken = true;
    const refreshed = await refreshTokenViaCLI();
    isRefreshingToken = false;
    
    if (refreshed) {
      tokenInfo = getOpenClawCopilotToken();
    }
  }
  
  if (!tokenInfo || tokenInfo.expired) {
    throw new Error('Token expired. Run: openclaw models auth login-github-copilot');
  }
  
  cachedCopilotToken = tokenInfo.token;
  tokenExpiresAt = tokenInfo.expiresAt;
  
  const expiresIn = Math.round((tokenExpiresAt - now) / 60000);
  console.log(`✓ Token loaded (expires in ${expiresIn} min)`);
  
  return cachedCopilotToken;
}

/**
 * Normalize multimodal content to string
 */
function normalizeContent(content) {
  if (typeof content === 'string') {
    return content;
  }
  
  if (Array.isArray(content)) {
    return content
      .map(part => {
        if (typeof part === 'string') return part;
        if (typeof part === 'object' && part.type === 'text') return part.text;
        if (typeof part === 'object' && part.text) return part.text;
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  
  return String(content);
}

/**
 * Generate a unique tool call ID if missing
 */
function generateToolCallId() {
  return 'call_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

/**
 * Transform request from OpenClaw to GitHub Copilot format
 * Preserves tool_calls, tool_call_id, and other message fields
 */
function transformRequest(body) {
  const transformed = { ...body };
  
  if (transformed.messages) {
    transformed.messages = transformed.messages.map(msg => {
      const transformedMsg = {
        role: msg.role,
        content: normalizeContent(msg.content)
      };
      
      // Preserve tool_calls (assistant messages that call tools)
      if (msg.tool_calls) {
        transformedMsg.tool_calls = msg.tool_calls.map(tc => {
          // Ensure each tool call has an ID
          if (!tc.id) {
            console.log('⚠️  Adding missing tool_call ID');
            tc.id = generateToolCallId();
          }
          return tc;
        });
        // Assistant messages with tool_calls should have null content
        if (!transformedMsg.content) {
          transformedMsg.content = null;
        }
      }
      
      // Preserve tool_call_id (tool response messages)
      if (msg.tool_call_id) {
        transformedMsg.tool_call_id = msg.tool_call_id;
      }
      
      // Preserve name (for function/tool responses)
      if (msg.name) {
        transformedMsg.name = msg.name;
      }
      
      // Preserve function_call (legacy format)
      if (msg.function_call) {
        transformedMsg.function_call = msg.function_call;
      }
      
      return transformedMsg;
    });
  }
  
  return transformed;
}

/**
 * Proxy request to GitHub Copilot API
 */
async function proxyToCopilot(body, res, copilotToken) {
  try {
    const transformedBody = transformRequest(body);
    
    // Map model
    const originalModel = transformedBody.model || 'gpt-4o';
    const copilotModel = MODEL_MAPPING[originalModel] || 'gpt-4o';
    transformedBody.model = copilotModel;
    
    const bodyString = JSON.stringify(transformedBody);
    
    const options = {
      hostname: GITHUB_API_BASE,
      path: '/chat/completions',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${copilotToken}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(bodyString),
        'User-Agent': 'OpenClaw-Proxy/1.0',
        'Editor-Version': 'vscode/1.95.0',
        'Editor-Plugin-Version': 'copilot/1.245.0',
        'Openai-Organization': 'github-copilot',
        'Openai-Intent': 'conversation-panel'
      }
    };
    
    console.log('→ GitHub Copilot API');
    console.log('  Model:', originalModel, '→', copilotModel);
    console.log('  Messages:', transformedBody.messages?.length || 0);
    
    const proxyReq = https.request(options, (proxyRes) => {
      let data = '';
      
      proxyRes.on('data', (chunk) => {
        data += chunk;
      });
      
      proxyRes.on('end', () => {
        if (proxyRes.statusCode !== 200) {
          console.error('✗ Copilot API error:', proxyRes.statusCode);
          console.error('  Response:', data.substring(0, 200));
        } else {
          console.log('✓ Response received');
        }
        
        res.writeHead(proxyRes.statusCode, { 'Content-Type': 'application/json' });
        res.end(data);
      });
    });
    
    proxyReq.on('error', (error) => {
      console.error('✗ Request error:', error.message);
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Bad Gateway', message: error.message }));
    });
    
    proxyReq.write(bodyString);
    proxyReq.end();
  } catch (error) {
    console.error('✗ Proxy error:', error.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Internal error', message: error.message }));
  }
}

/**
 * Main request handler
 */
const server = http.createServer(async (req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  
  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }
  
  // GET /v1/models
  if (req.method === 'GET' && req.url === '/v1/models') {
    console.log('→ GET /v1/models');
    
    const models = {
      object: 'list',
      data: Object.keys(MODEL_MAPPING).map(id => ({
        id,
        object: 'model',
        created: Math.floor(Date.now() / 1000),
        owned_by: 'github-copilot'
      }))
    };
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(models));
    return;
  }
  
  // POST /v1/chat/completions
  if (req.method === 'POST' && req.url.startsWith('/v1/chat/completions')) {
    let body = '';
    
    req.on('data', chunk => {
      body += chunk.toString();
    });
    
    req.on('end', async () => {
      try {
        const parsedBody = JSON.parse(body);
        console.log('\n📨 Incoming request');
        console.log('   Model:', parsedBody.model);
        console.log('   Messages:', parsedBody.messages?.length || 0);
        
        if (parsedBody.messages?.[0]) {
          const firstMsg = parsedBody.messages[0];
          console.log('   Content type:', typeof firstMsg.content);
          if (Array.isArray(firstMsg.content)) {
            console.log('   Array with', firstMsg.content.length, 'parts');
          }
        }
        
        const copilotToken = await getValidCopilotToken();
        await proxyToCopilot(parsedBody, res, copilotToken);
      } catch (error) {
        console.error('✗ Error:', error.message);
        const statusCode = error.message.includes('OAuth') ? 401 : 500;
        res.writeHead(statusCode, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: error.message }));
      }
    });
    
    req.on('error', (error) => {
      console.error('✗ Request error:', error.message);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal Server Error' }));
    });
    
    return;
  }
  
  // Not found
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not Found' }));
});

server.listen(PROXY_PORT, '127.0.0.1', async () => {
  console.log('🦞 GitHub Copilot Proxy Server');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`   Listening: http://127.0.0.1:${PROXY_PORT}`);
  console.log(`   Target:    GitHub Copilot API`);
  console.log('');
  console.log('   Uses OpenClaw credentials');
  console.log('   No VS Code extension required!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  // Check token on startup
  try {
    const tokenInfo = getOpenClawCopilotToken();
    if (tokenInfo) {
      const expiresIn = Math.round((tokenInfo.expiresAt - Date.now()) / 60000);
      console.log(`✓ OpenClaw token found (expires in ${expiresIn} min)`);
      await getValidCopilotToken();
      console.log('\n🚀 Ready to proxy requests!\n');
    } else {
      console.log('⚠️  No GitHub token found');
      console.log('   Run: openclaw models auth login-github-copilot\n');
    }
  } catch (error) {
    console.error('✗ Token validation failed:', error.message);
    console.log('   Server running but authentication may fail\n');
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`✗ Port ${PROXY_PORT} is already in use`);
    console.error('  Stop the existing process or choose a different port');
  } else {
    console.error('✗ Server error:', error.message);
  }
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n👋 Shutting down proxy server...');
  server.close(() => {
    console.log('✓ Server closed');
    process.exit(0);
  });
});
