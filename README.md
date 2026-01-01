# Telegram Letta Bot

Grammy-based Telegram bot integrated with self-hosted Letta agents.

## Features

- 🤖 Persistent AI agents with memory
- 💬 Stateful conversations
- 🔐 Secure Letta integration
- ☁️ Railway deployment ready

## Commands

- `/start` - Welcome message
- `/newagent` - Create personal Letta agent
- `/status` - Check agent status
- `/help` - Show help

## Setup

1. Create bot with @BotFather on Telegram
2. Copy bot token
3. Set environment variables:

```bash
BOT_TOKEN=your_token
LETTA_BASE_URL=https://your-letta-instance.railway.app
LETTA_PASSWORD=your_password
WEBHOOK_URL=https://your-bot.railway.app
```

4. Deploy to Railway or run locally

## Local Development

```bash
npm install
npm run dev
```

## Production

```bash
npm run build
npm start
```

## Environment Variables

See `.env.example` for required variables.
