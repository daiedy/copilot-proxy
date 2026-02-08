#!/bin/bash

# Проверка статуса GitHub Copilot
echo "🤖 Проверяем статус GitHub Copilot..."

# Проверяем доступность прокси
if curl -s http://127.0.0.1:3333/v1/models > /dev/null; then
    echo "✅ Copilot Proxy работает"
    
    # Проверяем количество доступных моделей
    MODEL_COUNT=$(curl -s http://127.0.0.1:3333/v1/models | jq '.data | length' 2>/dev/null)
    echo "📊 Доступно моделей: $MODEL_COUNT"
    
    # Пробуем сделать тестовый запрос
    if curl -s http://127.0.0.1:3333/v1/chat/completions \
        -H "Content-Type: application/json" \
        -d '{"model":"claude-sonnet-4.5","messages":[{"role":"user","content":"ping"}],"max_tokens":3}' \
        | jq '.choices[0].message.content' > /dev/null 2>&1; then
        echo "✅ Тестовый запрос успешен"
    else
        echo "❌ Ошибка тестового запроса"
        exit 1
    fi
else
    echo "❌ Copilot Proxy недоступен на порту 3333"
    echo "🔧 Убедитесь что VS Code запущен и расширение VS Code Copilot Proxy активно"
    exit 1
fi

echo "🎉 Все работает корректно!"