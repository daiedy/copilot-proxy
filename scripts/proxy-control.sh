#!/bin/bash

# OpenClaw Proxy Control Script
# Управление прокси-сервером для GitHub Copilot

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROXY_SCRIPT="$SCRIPT_DIR/../src/openclaw-proxy.js"
LOG_FILE="/tmp/openclaw-proxy.log"
PID_FILE="/tmp/openclaw-proxy.pid"

case "$1" in
  start)
    if [ -f "$PID_FILE" ]; then
      PID=$(cat "$PID_FILE")
      if ps -p "$PID" > /dev/null 2>&1; then
        echo "❌ Proxy is already running (PID: $PID)"
        exit 1
      fi
    fi
    
    echo "🚀 Starting proxy server..."
    node "$PROXY_SCRIPT" > "$LOG_FILE" 2>&1 &
    echo $! > "$PID_FILE"
    sleep 1
    
    if ps -p $(cat "$PID_FILE") > /dev/null 2>&1; then
      echo "✅ Proxy started successfully!"
      echo "📋 Log file: $LOG_FILE"
      echo "🔍 Check logs: tail -f $LOG_FILE"
    else
      echo "❌ Failed to start proxy. Check logs:"
      cat "$LOG_FILE"
      rm -f "$PID_FILE"
      exit 1
    fi
    ;;
    
  stop)
    if [ ! -f "$PID_FILE" ]; then
      echo "❌ Proxy is not running (no PID file)"
      exit 1
    fi
    
    PID=$(cat "$PID_FILE")
    if ! ps -p "$PID" > /dev/null 2>&1; then
      echo "❌ Proxy is not running (stale PID file)"
      rm -f "$PID_FILE"
      exit 1
    fi
    
    echo "🛑 Stopping proxy server..."
    kill "$PID"
    sleep 1
    
    if ps -p "$PID" > /dev/null 2>&1; then
      echo "⚠️  Process didn't stop gracefully, forcing..."
      kill -9 "$PID"
    fi
    
    rm -f "$PID_FILE"
    echo "✅ Proxy stopped"
    ;;
    
  restart)
    $0 stop
    sleep 1
    $0 start
    ;;
    
  status)
    if [ -f "$PID_FILE" ]; then
      PID=$(cat "$PID_FILE")
      if ps -p "$PID" > /dev/null 2>&1; then
        echo "✅ Proxy is running (PID: $PID)"
        echo "📊 Memory usage: $(ps -o rss= -p $PID | awk '{print $1/1024 " MB"}')"
        exit 0
      else
        echo "❌ Proxy is not running (stale PID file)"
        exit 1
      fi
    else
      echo "❌ Proxy is not running"
      exit 1
    fi
    ;;
    
  logs)
    if [ -f "$LOG_FILE" ]; then
      tail -f "$LOG_FILE"
    else
      echo "❌ No log file found"
      exit 1
    fi
    ;;
    
  *)
    echo "Usage: $0 {start|stop|restart|status|logs}"
    echo ""
    echo "Commands:"
    echo "  start    - Start the proxy server"
    echo "  stop     - Stop the proxy server"
    echo "  restart  - Restart the proxy server"
    echo "  status   - Check if proxy is running"
    echo "  logs     - Show live logs"
    exit 1
    ;;
esac
