#!/bin/bash

# Принудительное обновление GitHub Copilot токена

echo "🔄 Принудительное обновление GitHub Copilot токена..."

# Запускаем обновление
if openclaw models auth login-github-copilot --yes; then
    echo "✅ Токен успешно обновлен"
    
    # Уведомляем прокси о новом токене
    if curl -s -X POST http://127.0.0.1:3333/reload-token > /dev/null; then
        echo "📡 Прокси уведомлен о новом токене"
    else
        echo "⚠️  Не удалось уведомить прокси (возможно не запущен)"
    fi
    
    # Показываем статус
    echo ""
    echo "📊 Новый статус токена:"
    node "$(dirname "$0")/../src/copilot-token-manager.js"
    
else
    echo "❌ Ошибка обновления токена"
    exit 1
fi