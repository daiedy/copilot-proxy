#!/usr/bin/env node

/**
 * GitHub Copilot Proxy Server
 * 
 * Прямое подключение к GitHub Copilot API без расширений VS Code
 * Преобразует multimodal content format от OpenClaw в формат GitHub Copilot
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PROXY_PORT = process.env.PROXY_PORT || 3000;
const OPENCLAW_TOKEN_PATH = path.join(os.homedir(), '.openclaw', 'credentials', 'github-copilot.token.json');
const GITHUB_API_BASE = 'api.githubcopilot.com';

// Auto-refresh: обновлять Copilot токен за 5 минут до истечения
const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;
let refreshTimer = null;
let isRefreshing = false;

/**
 * HTTPS GET helper
 */
function httpsGet(hostname, urlPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname,
      path: urlPath,
      method: 'GET',
      headers: { 'Accept': 'application/json', ...headers }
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

/**
 * Обменивает OAuth токен на свежий Copilot API токен
 */
async function refreshCopilotToken(oauthToken) {
  const copilotResponse = await httpsGet('api.github.com', '/copilot_internal/v2/token', {
    'Authorization': `token ${oauthToken}`,
    'User-Agent': 'GithubCopilot/1.245.0',
    'Editor-Version': 'vscode/1.95.0',
    'Editor-Plugin-Version': 'copilot/1.245.0'
  });
  
  if (!copilotResponse.token) {
    throw new Error('Failed to refresh Copilot token: ' + JSON.stringify(copilotResponse));
  }
  
  return {
    token: copilotResponse.token,
    expiresAt: copilotResponse.expires_at ? copilotResponse.expires_at * 1000 : Date.now() + 30 * 60 * 1000
  };
}

/**
 * Автоматическое обновление токена
 */
async function autoRefreshToken() {
  if (isRefreshing) return;
  isRefreshing = true;
  
  try {
    const tokenData = JSON.parse(fs.readFileSync(OPENCLAW_TOKEN_PATH, 'utf8'));
    
    if (!tokenData.oauthToken) {
      console.log('⚠️  No OAuth token saved — auto-refresh unavailable.');
      console.log('   Re-run: node scripts/get-copilot-token.js');
      isRefreshing = false;
      return;
    }
    
    console.log('🔄 Auto-refreshing Copilot token...');
    const fresh = await refreshCopilotToken(tokenData.oauthToken);
    
    // Обновляем файл, сохраняя oauthToken
    const updated = {
      ...tokenData,
      token: fresh.token,
      expiresAt: fresh.expiresAt,
      refreshedAt: Date.now()
    };
    
    fs.writeFileSync(OPENCLAW_TOKEN_PATH, JSON.stringify(updated, null, 2));
    
    const expiresInMin = Math.floor((fresh.expiresAt - Date.now()) / 1000 / 60);
    console.log(`✓ Token refreshed! Expires in ${expiresInMin} min`);
    
    // Планируем следующее обновление
    scheduleTokenRefresh(fresh.expiresAt);
  } catch (error) {
    console.error('✗ Auto-refresh failed:', error.message);
    // Пробуем снова через 2 минуты
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(autoRefreshToken, 2 * 60 * 1000);
  } finally {
    isRefreshing = false;
  }
}

/**
 * Планирует обновление токена за 5 минут до истечения
 */
function scheduleTokenRefresh(expiresAt) {
  if (refreshTimer) clearTimeout(refreshTimer);
  
  const refreshAt = expiresAt - TOKEN_REFRESH_BUFFER_MS;
  const delayMs = Math.max(refreshAt - Date.now(), 10 * 1000); // минимум 10 сек
  const delayMin = Math.floor(delayMs / 1000 / 60);
  
  console.log(`⏰ Next token refresh in ${delayMin} min`);
  refreshTimer = setTimeout(autoRefreshToken, delayMs);
}

/**
 * Загружает GitHub Copilot токен из OpenClaw credentials
 * Автоматически обновляет если истёк и есть OAuth токен
 */
function getGitHubCopilotToken() {
  try {
    if (!fs.existsSync(OPENCLAW_TOKEN_PATH)) {
      console.error('✗ GitHub Copilot token не найден:', OPENCLAW_TOKEN_PATH);
      console.error('  Запустите: node scripts/get-copilot-token.js');
      return null;
    }
    
    const tokenData = JSON.parse(fs.readFileSync(OPENCLAW_TOKEN_PATH, 'utf8'));
    
    if (!tokenData || !tokenData.token) {
      console.error('✗ Token не найден в файле');
      return null;
    }
    
    // Проверяем срок действия
    if (tokenData.expiresAt && tokenData.expiresAt < Date.now()) {
      if (tokenData.oauthToken) {
        console.log('⏳ Token expired — triggering auto-refresh...');
        autoRefreshToken(); // async, will update file in background
      } else {
        console.error('✗ Token истёк. Запустите: node scripts/get-copilot-token.js');
      }
      return null;
    }
    
    return tokenData.token;
  } catch (error) {
    console.error('✗ Ошибка чтения токена:', error.message);
    return null;
  }
}

/**
 * Model mapping OpenAI/Anthropic to Copilot model IDs
 */
const MODEL_MAPPING = {
  // With copilot-proxy/ prefix
  'copilot-proxy/claude-sonnet-4': 'claude-sonnet-4',
  'copilot-proxy/claude-sonnet-4.5': 'claude-sonnet-4',
  'copilot-proxy/claude-opus-4': 'claude-opus-4',
  'copilot-proxy/claude-opus-4.5': 'claude-opus-4',
  'copilot-proxy/claude-haiku-4': 'claude-haiku-4',
  'copilot-proxy/claude-haiku-4.5': 'claude-haiku-4',
  'copilot-proxy/gpt-4o': 'gpt-4o',
  'copilot-proxy/o1': 'o1-preview',
  // Without prefix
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

/**
 * Нормализует content из multimodal формата в строку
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
  
  if (typeof content === 'object' && content !== null) {
    if (content.text) return content.text;
    if (content.content) return normalizeContent(content.content);
  }
  
  return String(content);
}

/**
 * Преобразует запрос от OpenClaw в формат для Copilot
 */
function transformRequest(body) {
  const transformed = { ...body };
  
  if (transformed.messages) {
    transformed.messages = transformed.messages.map(msg => {
      const transformedMsg = {
        role: msg.role,
        content: normalizeContent(msg.content)
      };
      
      // Сохраняем tool_calls если они есть
      if (msg.tool_calls) {
        transformedMsg.tool_calls = msg.tool_calls.map((tc, index) => ({
          id: tc.id || `call_${Date.now()}_${index}`,
          type: tc.type || 'function',
          function: tc.function
        }));
      }
      
      // Сохраняем tool_call_id для assistant ответов
      if (msg.tool_call_id) {
        transformedMsg.tool_call_id = msg.tool_call_id;
      }
      
      return transformedMsg;
    });
  }
  
  // Сохраняем tools если они есть
  if (body.tools) {
    transformed.tools = body.tools;
  }
  
  // Сохраняем stream параметр
  if (body.stream !== undefined) {
    transformed.stream = body.stream;
  }
  
  return transformed;
}

/**
 * Кеш для токенов
 */
let cachedCopilotToken = null;
let tokenExpiresAt = 0;

async function getValidCopilotToken() {
  const now = Date.now();
  
  // Читаем токен из файла
  let tokenData;
  try {
    tokenData = JSON.parse(fs.readFileSync(OPENCLAW_TOKEN_PATH, 'utf8'));
  } catch (error) {
    throw new Error('No Copilot token file found. Run: node scripts/get-copilot-token.js');
  }
  
  if (!tokenData || !tokenData.token) {
    throw new Error('No Copilot token available');
  }
  
  // Если токен истёк — пробуем обновить прямо сейчас (синхронно ждём)
  if (tokenData.expiresAt && tokenData.expiresAt < now) {
    if (tokenData.oauthToken) {
      console.log('⏳ Token expired — refreshing on-the-fly...');
      try {
        const fresh = await refreshCopilotToken(tokenData.oauthToken);
        const updated = { ...tokenData, token: fresh.token, expiresAt: fresh.expiresAt, refreshedAt: Date.now() };
        fs.writeFileSync(OPENCLAW_TOKEN_PATH, JSON.stringify(updated, null, 2));
        console.log('✓ Token refreshed on-the-fly!');
        scheduleTokenRefresh(fresh.expiresAt);
        return fresh.token;
      } catch (err) {
        throw new Error('Token expired and refresh failed: ' + err.message);
      }
    }
    throw new Error('Copilot token expired. Run: node scripts/get-copilot-token.js');
  }
  
  const remainingMinutes = Math.floor((tokenData.expiresAt - now) / 1000 / 60);
  if (remainingMinutes < 5 && tokenData.oauthToken && !isRefreshing) {
    // Запускаем фоновое обновление
    autoRefreshToken();
  }
  
  return tokenData.token;
}

/**
 * Проксирует запрос к GitHub Copilot API
 */
async function proxyToCopilot(body, res, copilotToken) {
  try {
    const transformedBody = transformRequest(body);
    
    // Маппинг модели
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
      // Проверяем streaming ли это (SSE)
      const isStreaming = transformedBody.stream === true;
      
      if (isStreaming) {
        // Streaming mode - просто проксируем как есть
        console.log('  Streaming mode enabled');
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
        
        proxyRes.on('end', () => {
          console.log('✓ Stream completed');
        });
      } else {
        // Non-streaming mode - собираем JSON
        let data = '';
        
        proxyRes.on('data', (chunk) => {
          data += chunk;
        });
        
        proxyRes.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            
            if (proxyRes.statusCode !== 200) {
              console.error('✗ Copilot API error:', proxyRes.statusCode, data);
              res.writeHead(proxyRes.statusCode, { 'Content-Type': 'application/json' });
              res.end(data);
              return;
            }
            
            console.log('✓ Response received');
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(data);
          } catch (error) {
            console.error('✗ Parse error:', error.message);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Parse error', message: error.message }));
          }
        });
      }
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
 * Основной обработчик запросов
 */
const server = http.createServer((req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  
  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }
  
  // GET /v1/models - возвращаем доступные модели
  if (req.method === 'GET' && req.url === '/v1/models') {
    console.log('→ GET /v1/models');
    
    const models = {
      object: 'list',
      data: Object.keys(MODEL_MAPPING).map(id => ({
        id,
        object: 'model',
        created: Date.now(),
        owned_by: 'github-copilot'
      }))
    };
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(models));
    return;
  }
  
  // POST /v1/chat/completions - прокси к GitHub Copilot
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
        
        // Показываем оригинальный формат первого сообщения
        if (parsedBody.messages?.[0]) {
          const firstMsg = parsedBody.messages[0];
          console.log('   Content type:', typeof firstMsg.content);
          if (Array.isArray(firstMsg.content)) {
            console.log('   Array with', firstMsg.content.length, 'parts');
          }
        }
        
        // Получаем валидный токен
        const copilotToken = await getValidCopilotToken();
        
        console.log('  Token loaded (expires in', 
          Math.floor((JSON.parse(fs.readFileSync(OPENCLAW_TOKEN_PATH, 'utf8')).expiresAt - Date.now()) / 1000 / 60), 
          'min)');
        
        await proxyToCopilot(parsedBody, res, copilotToken);
      } catch (error) {
        console.error('✗ Error:', error.message);
        res.writeHead(error.message.includes('OAuth') ? 401 : 500, { 'Content-Type': 'application/json' });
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
  
  // Все остальное - 404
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
  
  // Проверяем токен при старте и планируем auto-refresh
  try {
    const tokenData = fs.existsSync(OPENCLAW_TOKEN_PATH)
      ? JSON.parse(fs.readFileSync(OPENCLAW_TOKEN_PATH, 'utf8'))
      : null;
    
    if (tokenData && tokenData.token) {
      const expiresInMin = tokenData.expiresAt
        ? Math.floor((tokenData.expiresAt - Date.now()) / 1000 / 60)
        : '?';
      
      console.log('✓ GitHub Copilot token found');
      console.log(`  Expires in: ${expiresInMin} min`);
      console.log(`  Auto-refresh: ${tokenData.oauthToken ? 'ENABLED ✓' : 'DISABLED (no OAuth token)'}`);
      
      if (tokenData.oauthToken && tokenData.expiresAt) {
        if (tokenData.expiresAt < Date.now()) {
          // Токен уже истёк — обновляем сейчас
          autoRefreshToken();
        } else {
          // Планируем обновление заранее
          scheduleTokenRefresh(tokenData.expiresAt);
        }
      }
      
      console.log('\n🚀 Ready to proxy requests!\n');
    } else {
      console.log('⚠️  No GitHub token found');
      console.log('   Run: node scripts/get-copilot-token.js\n');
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
