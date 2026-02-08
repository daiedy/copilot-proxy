#!/bin/bash

# Test script for OpenClaw Proxy

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "🧪 Testing OpenClaw Proxy Server"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if proxy is running
if ! "$SCRIPT_DIR/proxy-control.sh" status > /dev/null 2>&1; then
  echo "❌ Proxy is not running!"
  echo "   Run: $SCRIPT_DIR/proxy-control.sh start"
  exit 1
fi

echo "✓ Proxy is running"
echo ""

# Test 1: Simple request (non-streaming)
echo "Test 1: Simple request (non-streaming)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
RESPONSE=$(curl -s -X POST http://127.0.0.1:3333/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "copilot-proxy/claude-sonnet-4.5",
    "messages": [{"role": "user", "content": "Say hi in one word"}]
  }' | jq -r '.choices[0].message.content // .error.message // "ERROR"')

if [[ "$RESPONSE" == "ERROR" ]] || [[ "$RESPONSE" == "" ]]; then
  echo "❌ Failed"
  exit 1
else
  echo "✓ Response: $RESPONSE"
fi
echo ""

# Test 2: Multimodal content
echo "Test 2: Multimodal content"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
RESPONSE=$(curl -s -X POST http://127.0.0.1:3333/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "copilot-proxy/claude-sonnet-4.5",
    "messages": [
      {
        "role": "user",
        "content": [
          {"type": "text", "text": "Say"},
          {"type": "text", "text": "hello"}
        ]
      }
    ]
  }' | jq -r '.choices[0].message.content // .error.message // "ERROR"')

if [[ "$RESPONSE" == "ERROR" ]] || [[ "$RESPONSE" == "" ]]; then
  echo "❌ Failed"
  exit 1
else
  echo "✓ Response: $RESPONSE"
fi
echo ""

# Test 3: Streaming
echo "Test 3: Streaming"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
STREAM_TEST=$(curl -s -N -X POST http://127.0.0.1:3333/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "copilot-proxy/claude-sonnet-4.5",
    "messages": [{"role": "user", "content": "Hi"}],
    "stream": true
  }' 2>/dev/null | head -1)

if [[ "$STREAM_TEST" =~ ^data:.*choices.* ]]; then
  echo "✓ Streaming works"
else
  echo "❌ Streaming failed"
  exit 1
fi
echo ""

# Test 4: List models
echo "Test 4: List models"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
MODELS=$(curl -s http://127.0.0.1:3333/v1/models | jq -r '.data[0].id // "ERROR"')

if [[ "$MODELS" == "ERROR" ]] || [[ "$MODELS" == "" ]]; then
  echo "❌ Failed"
  exit 1
else
  echo "✓ Models endpoint works"
  echo "  First model: $MODELS"
fi
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ All tests passed!"
echo ""
echo "Next steps:"
echo "  1. OpenClaw is already configured to use the proxy"
echo "  2. Try: openclaw tui"
echo "  3. Model: copilot-proxy/claude-sonnet-4.5"
