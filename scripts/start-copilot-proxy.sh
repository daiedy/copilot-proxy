#!/bin/bash

# Скрипт запуска GitHub Copilot Proxy с автообновлением токенов

SCRIPT_DIR="$(dirname "$0")"
PROXY_SCRIPT="$SCRIPT_DIR/../src/copilot-proxy.js"
TOKEN_MANAGER="$SCRIPT_DIR/../src/copilot-token-manager.js"
LOG_FILE="$HOME/.openclaw/workspace/copilot-proxy-startup.log"

log() {
    echo "$(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$LOG_FILE"
}

# Проверяем и обновляем токен перед запуском
log "🔍 Проверка токена перед запуском прокси..."
if node "$TOKEN_MANAGER"; then
    log "✅ Токен готов к использованию"
else
    log "⚠️  Проблемы с токеном, но запускаем прокси"
fi

# Запускаем прокси
log "🚀 Запуск GitHub Copilot Proxy..."
exec node "$PROXY_SCRIPT"