// Добавьте этот код в ваш copilot-proxy.js после создания сервера

// Горячая перезагрузка токена по сигналу USR1
process.on('SIGUSR1', async () => {
  console.log('🔄 Получен сигнал перезагрузки токена...');
  try {
    // Сбрасываем кеш токена
    cachedCopilotToken = null;
    tokenExpiresAt = 0;
    
    // Перезагружаем токен
    const newToken = await getValidCopilotToken();
    console.log('✅ Токен успешно перезагружен');
  } catch (error) {
    console.error('❌ Ошибка перезагрузки токена:', error.message);
  }
});

// Также можно добавить HTTP эндпоинт для перезагрузки токена
if (req.method === 'POST' && req.url === '/reload-token') {
  console.log('→ POST /reload-token');
  try {
    // Сбрасываем кеш токена
    cachedCopilotToken = null;
    tokenExpiresAt = 0;
    
    // Перезагружаем токен
    await getValidCopilotToken();
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, message: 'Token reloaded' }));
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: error.message }));
  }
  return;
}