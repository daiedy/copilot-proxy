# 🔧 Setup Guide

## Prerequisites

- Node.js 16+ 
- OpenClaw CLI installed and configured
- GitHub Copilot license

## Installation

1. **Clone the repository:**
```bash
git clone <repository-url>
cd github-copilot-proxy
```

2. **Install dependencies (if needed):**
```bash
npm install
```

3. **Configure OpenClaw:**
```bash
openclaw models auth login-github-copilot
```

This will create credentials at: `~/.openclaw/credentials/github-copilot.token.json`

4. **Verify token:**
```bash
./scripts/check-copilot-status.sh
```

## Configuration

Create a `.env` file in the project root (optional):
```bash
cp .env.example .env
# Edit .env with your settings
```

## Running the Proxy

### Start with auto-token refresh:
```bash
./scripts/start-copilot-proxy.sh
```

### Manual token refresh:
```bash
./scripts/force-refresh-copilot.sh
```

### Verify proxy status:
```bash
./check-copilot-status.sh
```

## Usage

The proxy runs on `http://127.0.0.1:3333` and provides OpenAI-compatible API:

```bash
curl -X GET http://127.0.0.1:3333/v1/models \
  -H "Authorization: Bearer YOUR_TOKEN"

curl -X POST http://127.0.0.1:3333/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "model": "gpt-4o",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

## Troubleshooting

- **Token not found:** Run `openclaw models auth login-github-copilot`
- **Port already in use:** Change `PROXY_PORT` in `.env`
- **Check logs:** View logs in `~/.openclaw/workspace/copilot-proxy*.log`

## Important Security Notes

⚠️ **DO NOT commit:**
- `.env` files with actual credentials
- Token files
- Local configuration with sensitive data

The repository includes `.gitignore` to prevent accidental commits.
