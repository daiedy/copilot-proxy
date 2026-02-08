# 🦞 OpenClaw ↔ GitHub Copilot Proxy

Прокси-сервер для интеграции OpenClaw с GitHub Copilot (Claude, GPT-4, o1).

## 🎯 Проблема, которую решает

OpenClaw отправляет multimodal content format (массивы):
```json
{
  "content": [
    {"type": "text", "text": "Hello"},
    {"type": "text", "text": "World"}
  ]
}
```

GitHub Copilot API ожидает простые строки:
```json
{
  "content": "Hello\nWorld"
}
```

Этот прокси автоматически преобразует формат "на лету".

## ✅ Что работает

- ✅ Прямое подключение к GitHub Copilot API
- ✅ Использует токены из OpenClaw credentials
- ✅ Не требует расширений VS Code
- ✅ Автоматическая трансформация multimodal → string
- ✅ Поддержка всех моделей: Claude Sonnet/Opus/Haiku, GPT-4o, o1
- ✅ Кеширование токенов (обновление каждые 10 минут)

## 🚀 Быстрый старт

### 1. Аутентификация GitHub Copilot

```bash
openclaw models auth login-github-copilot
```

Следуйте инструкциям для авторизации через GitHub.

### 2. Запуск прокси

```bash
./proxy-control.sh start
```

Вы увидите:
```
🚀 Starting proxy server...
✅ Proxy started successfully!
📋 Log file: /tmp/openclaw-proxy.log
🔍 Check logs: tail -f /tmp/openclaw-proxy.log
```

### 3. Настройка OpenClaw

```bash
openclaw config set models.providers.copilot-proxy.baseUrl "http://127.0.0.1:3333/v1"
openclaw gateway restart
```

### 4. Готово! 🎉

Теперь OpenClaw будет использовать GitHub Copilot через прокси.

## 📋 Управление прокси

```bash
./proxy-control.sh start    # Запустить прокси
./proxy-control.sh stop     # Остановить прокси
./proxy-control.sh restart  # Перезапустить прокси
./proxy-control.sh status   # Проверить статус
./proxy-control.sh logs     # Показать логи (live)
```

## 🧪 Тестирование

### Тест с простой строкой

```bash
curl -X POST http://127.0.0.1:3333/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "claude-sonnet-4.5",
    "messages": [{"role": "user", "content": "Say hello"}]
  }'
```

### Тест с multimodal контентом

```bash
curl -X POST http://127.0.0.1:3333/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "claude-sonnet-4.5",
    "messages": [
      {
        "role": "user",
        "content": [
          {"type": "text", "text": "Hello"},
          {"type": "text", "text": "World"}
        ]
      }
    ]
  }'
```

### Список доступных моделей

```bash
curl http://127.0.0.1:3333/v1/models
```

## 📊 Логи

Прокси логирует все запросы:

```
📨 Incoming request
   Model: claude-sonnet-4.5
   Messages: 1
   Content type: object
   Array with 2 parts
→ GitHub Copilot API
  Model: claude-sonnet-4.5 → claude-sonnet-4
  Messages: 1
✓ Response received
```

Посмотреть логи:
```bash
tail -f /tmp/openclaw-proxy.log
```

## 🔧 Конфигурация

### Порт прокси

По умолчанию: `3333`

Изменить в `openclaw-proxy.js`:
```javascript
const PROXY_PORT = 3333; // Измените на нужный
```

### Путь к токенам

```javascript
const OPENCLAW_TOKEN_PATH = path.join(
  os.homedir(), 
  '.openclaw', 
  'credentials', 
  'github-copilot.token.json'
);
```

### Маппинг моделей

```javascript
const MODEL_MAPPING = {
  'claude-sonnet-4.5': 'claude-sonnet-4',
  'claude-opus-4': 'claude-opus-4',
  'gpt-4o': 'gpt-4o',
  'o1': 'o1-preview',
  // ...
};
```

## 🐛 Troubleshooting

### Прокси не запускается

```bash
# Проверьте логи
cat /tmp/openclaw-proxy.log

# Проверьте что порт свободен
lsof -i :3333
```

### Токен не найден

```bash
# Проверьте наличие токена
ls -la ~/.openclaw/credentials/github-copilot.token.json

# Если нет - авторизуйтесь заново
openclaw models auth login-github-copilot
```

### Токен истёк

```bash
# Обновите токен
openclaw models auth login-github-copilot

# Перезапустите прокси
./proxy-control.sh restart
```

### OpenClaw не подключается

```bash
# Проверьте конфигурацию
openclaw config get models.providers.copilot-proxy.baseUrl

# Должно быть: http://127.0.0.1:3333/v1

# Если нет - установите
openclaw config set models.providers.copilot-proxy.baseUrl "http://127.0.0.1:3333/v1"

# Перезапустите gateway
openclaw gateway restart
```

## 📈 Статус

- **Текущая версия**: 1.0
- **Протестировано**: 
  - ✅ Простые строки
  - ✅ Multimodal arrays
  - ✅ Claude Sonnet 4
  - ✅ Токены из OpenClaw credentials
- **Готовность**: Production-ready

## 🤝 Вклад

Нашли баг? Есть идеи? Создавайте Issue или PR!

## 📄 Лицензия

MIT

---

*Made with 🦞 for OpenClaw users*
