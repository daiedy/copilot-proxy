#!/bin/bash

# Скрипт автообновления GitHub Copilot токена
LOG_FILE="$HOME/.openclaw/workspace/copilot-token-refresh.log"

log() {
    echo "$(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$LOG_FILE"
}

refresh_copilot_token() {
    log "🔄 Начинаем обновление Copilot токена..."
    
    # Проверяем, авторизован ли GitHub CLI
    if ! gh auth status > /dev/null 2>&1; then
        log "❌ GitHub CLI не авторизован. Запустите: gh auth login"
        return 1
    fi
    
    # Обновляем токен (GitHub CLI автоматически обновляет токены)
    if gh auth refresh > /dev/null 2>&1; then
        log "✅ Токен успешно обновлен"
        
        # Перезапускаем прокси (если нужно)
        # Здесь должна быть логика перезапуска вашего прокси
        # Например: pkill -f "ваш-прокси" && ./start-proxy.sh
        
        return 0
    else
        log "❌ Ошибка при обновлении токена"
        return 1
    fi
}

# Выполняем обновление
refresh_copilot_token