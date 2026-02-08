# 🦞 GitHub Copilot Proxy

Полнофункциональный прокси-сервер для GitHub Copilot с автоматическим управлением токенами, поддержкой OpenAI-совместимого API и встроенными утилитами мониторинга.

> **Что это?** Локальный прокси, который позволяет использовать GitHub Copilot API напрямую без VS Code, с автоматическим обновлением токенов и поддержкой множество моделей.

---

## 🎯 Возможности

- ✅ **Прямой доступ к Copilot API** - без необходимости в VS Code
- 🔄 **Автоматическое обновление токенов** - не нужно вручную обновлять
- 🤖 **OpenAI-совместимый API** - используй стандартные OpenAI библиотеки
- 📊 **Встроенный мониторинг** - проверка статуса в один клик
- 🔐 **Безопасное хранение** - все токены в защищенном месте
- 🎛️ **Гибкая конфигурация** - легко настраивается через переменные окружения

---

## 🚀 Быстрый старт (5 минут)

### Шаг 1️⃣: Убедитесь, что Node.js установлен

```bash
node --version  # Должно быть 16+ версия
```

### Шаг 2️⃣: Авторизуйтесь в OpenClaw

```bash
openclaw models auth login-github-copilot
```

Это создаст токен в `~/.openclaw/credentials/github-copilot.token.json`

### Шаг 3️⃣: Запустите прокси

```bash
cd ~/github-copilot-proxy
./scripts/start-copilot-proxy.sh
```

Готово! Прокси работает на `http://127.0.0.1:3333`

---

## 💡 Основные команды

| Команда | Что делает |
|---------|-----------|
| `./scripts/start-copilot-proxy.sh` | Запуск прокси с проверкой токена |
| `./scripts/check-copilot-status.sh` | Проверка статуса прокси и токена |
| `./scripts/force-refresh-copilot.sh` | Обновить токен прямо сейчас |
| `./scripts/test-proxy.sh` | Запустить тестовый запрос |
| `./scripts/proxy-control.sh start` | Альтернативный запуск |
| `./scripts/proxy-control.sh stop` | Остановить прокси |

---

## 📝 Примеры использования

### Пример 1: Получить список доступных моделей

```bash
curl -X GET http://127.0.0.1:3333/v1/models \
  -H "Authorization: Bearer your_token"
```

**Ответ:**
```json
{
  "object": "list",
  "data": [
    {"id": "gpt-4o", "object": "model"},
    {"id": "claude-sonnet-4", "object": "model"},
    {"id": "gpt-3.5-turbo", "object": "model"}
  ]
}
```

### Пример 2: Отправить сообщение (Chat Completions)

```bash
curl -X POST http://127.0.0.1:3333/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your_token" \
  -d '{
    "model": "gpt-4o",
    "messages": [
      {"role": "user", "content": "Привет! Как дела?"}
    ],
    "max_tokens": 100
  }'
```

**Ответ:**
```json
{
  "id": "chatcmpl-123",
  "object": "chat.completion",
  "created": 1707470400,
  "model": "gpt-4o",
  "choices": [
    {
      "message": {
        "role": "assistant",
        "content": "Привет! Все хорошо, спасибо за вопрос!"
      },
      "finish_reason": "stop"
    }
  ]
}
```

### Пример 3: Использование в Python

```python
import requests

# Настройка
API_URL = "http://127.0.0.1:3333"
HEADERS = {
    "Authorization": "Bearer your_token",
    "Content-Type": "application/json"
}

# Запрос
response = requests.post(
    f"{API_URL}/v1/chat/completions",
    headers=HEADERS,
    json={
        "model": "gpt-4o",
        "messages": [
            {"role": "user", "content": "Напиши hello world на Python"}
        ]
    }
)

# Результат
print(response.json()["choices"][0]["message"]["content"])
```

---

## ⚙️ Полная конфигурация

### Переменные окружения

```bash
# Основные параметры
PROXY_PORT=3333                    # На каком порту слушать
PROXY_HOST=127.0.0.1               # IP адрес

# Пути (обычно не нужно менять)
OPENCLAW_TOKEN_PATH=$HOME/.openclaw/credentials/github-copilot.token.json
TOKEN_REFRESH_BUFFER_MINUTES=5     # Обновлять за 5 минут до expiration
TOKEN_CHECK_INTERVAL_MINUTES=10    # Проверять каждые 10 минут

# Логирование
LOG_DIR=$HOME/.openclaw/workspace
LOG_LEVEL=info                     # error, warn, info, debug
```

### Создание файла .env

1. Скопируй шаблон:
```bash
cp .env.example .env
```

2. Отредактируй по своим нужнам:
```bash
nano .env
```

3. Используй новые значения:
```bash
source .env
./start-copilot-proxy.sh
```

---

## 🔐 Безопасность

### 🛑 Критические правила

1. **❌ НИКОГДА** не коммитяй `.env` файл
2. **❌ НИКОГДА** не логируй полные токены
3. **❌ НИКОГДА** не отправляй токены в сообщениях об ошибках
4. **✅ ВСЕГДА** используй переменные окружения
5. **✅ ВСЕГДА** проверяй `git status` перед коммитом

### Автоматическая защита

Файл `.gitignore` автоматически защищает:
- ✅ Все `.env` файлы
- ✅ Все токены и ключи
- ✅ Логи с чувствительными данными
- ✅ Local конфигурации

---

## 🐛 Решение проблем

### Проблема: "Port 3333 is already in use"

```bash
# Найди процесс, который занимает порт
lsof -i :3333

# Убей процесс
kill -9 <PID>

# Или используй другой порт
PROXY_PORT=3334 ./start-copilot-proxy.sh
```

### Проблема: "Token not found"

```bash
# Авторизуйся заново
openclaw models auth login-github-copilot

# Проверь, что файл создан
ls -la ~/.openclaw/credentials/github-copilot.token.json

# Если файл не создан, проверь OpenClaw
openclaw --version
```

### Проблема: "Connection refused"

Убедитесь, что:
1. ✅ Прокси запущен (`./check-copilot-status.sh`)
2. ✅ Вы используете правильный адрес `http://127.0.0.1:3333`
3. ✅ Нет firewall'а, блокирующего порт
4. ✅ Токен не истек (`./force-refresh-copilot.sh`)

### Проблема: "Token expired"

```bash
# Обновить токен
./force-refresh-copilot.sh

# Или автоматически при запуске
./start-copilot-proxy.sh
```

---

## 📁 Структура проекта

```
github-copilot-proxy/
│
├── 📄 Документация (в корне)
│   ├── README.md              ← Ты здесь
│   ├── SETUP.md               ← Детальная инструкция
│   ├── BEST_PRACTICES.md      ← Стандарты разработки
│   ├── .gitignore             ← Защита от утечек
│   ├── .env.example           ← Шаблон конфигурации
│   └── PROXY_README.md        ← Оригинальная документация
│
├── 📦 src/                    ← Основной исходный код
│   ├── copilot-proxy.js       ← Основной прокси-сервер
│   ├── openclaw-proxy.js      ← Альтернативная реализация
│   ├── copilot-token-manager.js ← Управление токенами
│   └── copilot-proxy-additions.js ← Расширения
│
└── 🚀 scripts/                ← Утилиты и скрипты
    ├── start-copilot-proxy.sh ← Запуск с автопроверкой
    ├── force-refresh-copilot.sh ← Обновление токена
    ├── proxy-control.sh       ← Управление процессом
    ├── check-copilot-status.sh ← Проверка статуса
    ├── test-proxy.sh          ← Тестирование
    └── refresh-copilot-token.sh ← Базовое обновление
```

---

## 📚 Дополнительная информация

- **Детальная инструкция:** См. [SETUP.md](./SETUP.md)
- **Стандарты разработки:** См. [BEST_PRACTICES.md](./BEST_PRACTICES.md)
- **Поддерживаемые модели:** `gpt-4o`, `gpt-4`, `claude-sonnet-4`, `claude-opus-4`, и др.
- **API Совместимость:** OpenAI-compatible (можешь использовать стандартные клиенты)

---

## 🎓 Обучение и поддержка

### Первый запуск?
1. Начни с [SETUP.md](./SETUP.md) для пошаговой инструкции
2. Запусти `./scripts/check-copilot-status.sh` для проверки
3. Попробуй примеры выше

### Что-то не работает?
1. Проверь раздел "🐛 Решение проблем" выше
2. Посмотри логи: `tail -f ~/.openclaw/workspace/copilot-proxy*.log`
3. Запусти `./scripts/force-refresh-copilot.sh` для обновления токена

### Хочешь развивать проект?
- Читай [BEST_PRACTICES.md](./BEST_PRACTICES.md) для стандартов
- Все коммиты должны быть понятными и описанными

---

## 📞 Контакты и обсуждение

- 💬 Обсуждение в команде: Slack/Discord
- 🐛 Найден баг? Создай Issue
- 💡 Идея для улучшения? Создай Discussion

---

**Version:** 1.0  
**Last Updated:** February 8, 2026  
**License:** MIT (или согласно вашей лицензии)  
**Status:** ✅ Production Ready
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