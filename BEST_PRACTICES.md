# 🏆 Best Practices - GitHub Copilot Proxy

Руководство по структуре и разработке проекта, основанное на стандартах команды.

---

## 📁 Структура проекта

```
github-copilot-proxy/
│
├── 📄 Документация (в корне для GitHub)
│   ├── README.md                   # Главная документация проекта
│   ├── SETUP.md                    # Детальная инструкция по настройке
│   ├── BEST_PRACTICES.md           # Этот файл - стандарты разработки
│   ├── .env.example                # Шаблон конфигурации
│   ├── .gitignore                  # Защита чувствительных данных
│   └── PROXY_README.md             # Оригинальная документация
│
├── 📦 src/                         # Основной исходный код
│   ├── copilot-proxy.js            # Основной прокси-сервер
│   ├── openclaw-proxy.js           # Альтернативная реализация
│   ├── copilot-token-manager.js    # Менеджмент токенов
│   └── copilot-proxy-additions.js  # Дополнения и расширения
│
├── 🚀 scripts/                     # Bash скрипты и утилиты
│   ├── start-copilot-proxy.sh      # Запуск с автоматизацией
│   ├── force-refresh-copilot.sh    # Обновление токена
│   ├── proxy-control.sh            # Управление процессом
│   ├── check-copilot-status.sh     # Проверка статуса
│   ├── test-proxy.sh               # Тесты прокси
│   └── refresh-copilot-token.sh    # Базовое обновление
│
└── 🔐 Конфигурация (в .gitignore)
    ├── .env                        # Локальная конфигурация ❌ не коммитить
    └── ~/.openclaw/credentials/    # Токены ❌ не коммитить
```

## 📍 Как запускать скрипты

После реструктуризации все скрипты находятся в папке `scripts/`:

```bash
# Из корня проекта
./scripts/start-copilot-proxy.sh
./scripts/check-copilot-status.sh
./scripts/force-refresh-copilot.sh

# Скрипты автоматически находят исходный код в ../src/
```

**Важно:** Скрипты используют `dirname "$0"` для нахождения других файлов, поэтому их можно запускать из любой директории.

---

## 🔒 Безопасность - Критические правила

### ✅ MUST (Обязательно)

1. **🔑 Никогда не коммитить токены и ключи**
   ```bash
   # ❌ НЕПРАВИЛЬНО:
   const TOKEN = "ghp_xxxxxxxxxxxxx";
   
   # ✅ ПРАВИЛЬНО:
   const TOKEN = process.env.GITHUB_TOKEN;
   ```

2. **🛡️ Использовать переменные окружения**
   ```javascript
   // ✅ Правильно
   const tokenPath = path.join(
     process.env.HOME || os.homedir(),
     '.openclaw',
     'credentials',
     'github-copilot.token.json'
   );
   ```

3. **📝 Согласно правилам код-ревью команды:**
   - ❌ Проверять на SQL инъекции (если используется БД)
   - ❌ Не хардкодить пароли/токены
   - ✅ Писать тесты на новый код

### ⚠️ SHOULD NOT (Избегать)

- Логировать чувствительные данные полностью
- Отправлять токены в сообщениях об ошибках
- Оставлять debug информацию с токенами

---

## 📦 Версионирование и коммиты

### Структура коммитов

```bash
# Хороший коммит:
git commit -m "feat: add token auto-refresh mechanism

- Implement automatic token refresh 5 minutes before expiration
- Add isTokenExpiringSoon() validation
- Improve error handling and logging

Fixes #123"

# Плохой коммит:
git commit -m "fix"
```

### Типы коммитов

- `feat:` - новая функция
- `fix:` - исправление багов
- `refactor:` - рефакторинг без изменения функционала
- `docs:` - обновление документации
- `test:` - добавление/изменение тестов
- `chore:` - обновления зависимостей, конфиг
- `security:` - исправления безопасности

---

## 🧪 Тестирование

### Типы тестов, которые должны быть:

1. **Unit тесты** - для функций типа `isTokenExpiringSoon()`
2. **Integration тесты** - для API endpoints
3. **Manual тесты** - перед релизом (используй `test-proxy.sh`)

```bash
# Запуск тестов
npm test

# Проверка прокси
./test-proxy.sh

# Проверка статуса
./check-copilot-status.sh
```

---

## 👥 Работа с Git согласно правилам команды

### Локальные операции (GitKraken MCP)

```bash
# Добавить файлы
git add <files>

# Коммит с описанием
git commit -m "type: description"

# Проверить статус
git status
```

### Сохранение решений в Team Memory

Если ты решил важную проблему или нашел оптимальный способ что-то сделать:

```
1. Задокументируй решение в README или BEST_PRACTICES.md
2. Сделай коммит с пометкой "docs:" или "refactor:"
3. Сохрани в командную память (если это важно для всей команды)
```

---

## 📊 Логирование

### Как правильно логировать

```javascript
// ✅ Хорошо - информативно и безопасно
function getToken() {
  if (!fs.existsSync(OPENCLAW_TOKEN_PATH)) {
    console.error('✗ OpenClaw token not found at:', OPENCLAW_TOKEN_PATH);
    return null;
  }
  
  const tokenData = JSON.parse(fs.readFileSync(OPENCLAW_TOKEN_PATH, 'utf8'));
  console.log('✓ Token loaded successfully, expires at:', tokenData.expiresAt);
  return tokenData.token;
}

// ❌ Плохо - логирует чувствительные данные
console.log('Token loaded:', tokenData); // НЕ ДЕЛАЙ ТАК!
```

### Уровни логирования

```
✓ console.log()    - успешные операции
⚠️  console.warn()  - предупреждения
❌ console.error() - ошибки
```

---

## 🚀 Деплой и релиз

### Перед релизом проверить

- [ ] Все тесты проходат (`npm test`)
- [ ] Нет чувствительных данных в коде
- [ ] `.gitignore` правильно настроен
- [ ] README актуален
- [ ] Версия обновлена в `package.json` (если есть)

### Версионирование (Semantic Versioning)

```
MAJOR.MINOR.PATCH
1.2.3

- MAJOR: несовместимые изменения API
- MINOR: новые функции (обратно совместимо)
- PATCH: исправления багов
```

---

## 🔄 Обновление документации

При изменении функционала:

1. Обновить README.md - краткое описание
2. Обновить SETUP.md - инструкции
3. Добавить комментарии в код
4. Обновить BEST_PRACTICES.md - если это касается процесса

```markdown
# Документ содержит:
- 📋 Актуальные инструкции
- 🔍 Примеры использования
- ⚠️ Важные предупреждения
- 💡 Tips и tricks
```

---

## 🛠️ Разработка новых функций

### Чек-лист для новой функции

```
1. Создать ветку: git checkout -b feature/my-feature
2. Написать код с комментариями
3. Написать тесты
4. Обновить документацию
5. Сделать коммит: git commit -m "feat: description"
6. Создать PR с описанием
7. Пройти ревью
8. Мержить в main
```

---

## 📚 Полезные ссылки

- [Правила кода команды](./BEST_PRACTICES.md)
- [Инструкция по настройке](./SETUP.md)
- [Главная документация](./README.md)
- [OpenClaw документация](https://openclaw.io)
- [GitHub Copilot API](https://docs.github.com/en/copilot)

---

## 💬 Вопросы и обсуждение

Если возникли вопросы:

1. Проверь документацию (README, SETUP, BEST_PRACTICES)
2. Посмотри на примеры в существующем коде
3. Обсуди с командой в Slack/Discord
4. Обнови документацию на основе найденного решения

---

**Last updated:** February 8, 2026  
**Maintained by:** Development Team  
**Version:** 1.0
