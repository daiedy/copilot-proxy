#!/usr/bin/env node

/**
 * Улучшенная система автообновления токенов для GitHub Copilot Proxy
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, exec } = require('child_process');

const OPENCLAW_TOKEN_PATH = path.join(os.homedir(), '.openclaw', 'credentials', 'github-copilot.token.json');
const LOG_FILE = path.join(os.homedir(), '.openclaw', 'workspace', 'copilot-proxy.log');

// Логирование
function log(message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}`;
    console.log(logMessage);
    
    try {
        fs.appendFileSync(LOG_FILE, logMessage + '\n');
    } catch (error) {
        // Ignore log write errors
    }
}

/**
 * Проверить, истекает ли токен в ближайшие 10 минут
 */
function isTokenExpiringSoon() {
    try {
        if (!fs.existsSync(OPENCLAW_TOKEN_PATH)) {
            log('❌ Файл токена не найден');
            return true;
        }
        
        const tokenData = JSON.parse(fs.readFileSync(OPENCLAW_TOKEN_PATH, 'utf8'));
        const now = Date.now();
        const expiresAt = tokenData.expiresAt;
        
        if (!expiresAt) {
            log('⚠️  Токен не имеет срока истечения');
            return false;
        }
        
        const timeUntilExpiry = expiresAt - now;
        const minutesUntilExpiry = Math.round(timeUntilExpiry / 60000);
        
        log(`ℹ️  Токен истекает через ${minutesUntilExpiry} минут`);
        
        // Обновляем если токен истекает в течение 10 минут
        return timeUntilExpiry < (10 * 60 * 1000);
        
    } catch (error) {
        log(`❌ Ошибка проверки токена: ${error.message}`);
        return true;
    }
}

/**
 * Обновить токен через OpenClaw
 */
async function refreshToken() {
    return new Promise((resolve) => {
        log('🔄 Запускаем обновление токена GitHub Copilot...');
        
        // Используем интерактивную команду в неинтерактивном режиме
        const child = exec('openclaw models auth login-github-copilot --yes', 
            { timeout: 60000 }, 
            (error, stdout, stderr) => {
                if (error) {
                    log(`❌ Ошибка обновления токена: ${error.message}`);
                    log(`❌ stderr: ${stderr}`);
                    resolve(false);
                    return;
                }
                
                log('✅ Токен успешно обновлен');
                log(`📝 stdout: ${stdout}`);
                resolve(true);
            }
        );
        
        // Завершаем процесс через 60 секунд если не ответил
        setTimeout(() => {
            child.kill('SIGTERM');
            log('⏰ Timeout обновления токена');
            resolve(false);
        }, 60000);
    });
}

/**
 * Основная функция проверки и обновления
 */
async function checkAndRefreshToken() {
    log('🔍 Проверяем статус токена GitHub Copilot...');
    
    if (isTokenExpiringSoon()) {
        log('⚠️  Токен истекает скоро, запускаем обновление...');
        
        const success = await refreshToken();
        if (success) {
            log('✅ Автообновление токена завершено успешно');
            
            // Отправляем сигнал прокси-серверу для перезагрузки токена
            try {
                // Ищем процесс прокси
                const processes = execSync('pgrep -f copilot-proxy.js', { encoding: 'utf8' }).trim().split('\n');
                if (processes[0]) {
                    execSync(`kill -USR1 ${processes[0]}`);
                    log('📡 Отправлен сигнал перезагрузки токена прокси-серверу');
                }
            } catch (error) {
                log(`⚠️  Не удалось уведомить прокси-сервер: ${error.message}`);
            }
            
            return true;
        } else {
            log('❌ Автообновление токена не удалось');
            return false;
        }
    } else {
        log('✅ Токен еще действителен');
        return true;
    }
}

// Запускаем если скрипт вызван напрямую
if (require.main === module) {
    checkAndRefreshToken()
        .then(success => {
            process.exit(success ? 0 : 1);
        })
        .catch(error => {
            log(`❌ Критическая ошибка: ${error.message}`);
            process.exit(1);
        });
}

module.exports = { checkAndRefreshToken, isTokenExpiringSoon, refreshToken };