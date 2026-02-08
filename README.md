# 🦞 GitHub Copilot Proxy

Собственный прокси-сервер для GitHub Copilot с автоматическим обновлением токенов через OpenClaw.

## 📁 Структура проекта

```
github-copilot-proxy/
├── README.md                    # Этот файл
├── PROXY_README.md              # Оригинальная документация
├── copilot-proxy.js             # Основной прокси сервер
├── openclaw-proxy.js            # Альтернативная версия прокси
├── copilot-token-manager.js     # Система автообновления токенов
├── copilot-proxy-additions.js   # Дополнения для горячей перезагрузки
├── start-copilot-proxy.sh       # Скрипт запуска с проверкой токенов
├── force-refresh-copilot.sh     # Принудительное обновление токена
├── check-copilot-status.sh      # Проверка статуса прокси и токенов
├── refresh-copilot-token.sh     # Базовый скрипт обновления токена
├── proxy-control.sh             # Управление прокси сервером
└── test-proxy.sh                # Тестирование прокси
```

## 🚀 Быстрый старт

### 1. Запуск прокси с автообновлением токенов:
\`\`\`bash
cd ~/github-copilot-proxy
./start-copilot-proxy.sh
\`\`\`

### 2. Проверка статуса:
\`\`\`bash
./check-copilot-status.sh
\`\`\`

### 3. Принудительное обновление токена:
\`\`\`bash
./force-refresh-copilot.sh
\`\`\`

## 🔧 Конфигурация

- **Порт**: 3333 (http://127.0.0.1:3333)
- **Токены**: ~/.openclaw/credentials/github-copilot.token.json
- **Логи**: ~/.openclaw/workspace/copilot-proxy*.log

## 📊 API Endpoints

- \`GET /v1/models\` - Список доступных моделей
- \`POST /v1/chat/completions\` - Chat completions (совместимо с OpenAI API)
- \`POST /reload-token\` - Горячая перезагрузка токена

## 🔄 Автообновление токенов

Система автоматически:
- ✅ Проверяет срок действия токенов каждые 15 минут
- ✅ Обновляет токены за 10 минут до истечения
- ✅ Уведомляет прокси о новых токенах без перезапуска
- ✅ Логирует все операции

## 🎛 Управление через OpenClaw

Настроены cron-задачи в OpenClaw:
- **Автопроверка токенов**: каждые 15 минут
- **Общая проверка статуса**: каждые 6 часов

## 🛠 Модели

Поддерживаемые модели:
- Claude: \`claude-sonnet-4\`, \`claude-sonnet-4.5\`, \`claude-opus-4\`, \`claude-haiku-4\`
- GPT: \`gpt-4o\`, \`gpt-4\`, \`gpt-3.5-turbo\`
- O1: \`o1\`, \`o1-preview\`, \`o1-mini\`

## 🐛 Отладка

### Проверить процессы:
\`\`\`bash
ps aux | grep copilot-proxy
\`\`\`

### Посмотреть логи:
\`\`\`bash
tail -f ~/.openclaw/workspace/copilot-proxy*.log
\`\`\`

### Перезапустить прокси:
\`\`\`bash
./proxy-control.sh restart
\`\`\`

## 🔗 Интеграция с OpenClaw

Прокси интегрирован в OpenClaw конфигурацию:
- Провайдер: \`copilot-proxy\`
- Base URL: \`http://127.0.0.1:3333/v1\`
- Модели автоматически доступны в OpenClaw

---

🎉 **Готово к использованию!** Прокси автоматически обновляет токены и работает без участия человека.