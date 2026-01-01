import express from "express";
import { Bot, webhookCallback, Context } from "grammy";
import { Letta } from "@letta-ai/letta-client";
import * as dotenv from "dotenv";

dotenv.config();

// Environment validation
const BOT_TOKEN = process.env.BOT_TOKEN;
const LETTA_BASE_URL = process.env.LETTA_BASE_URL;
const LETTA_PASSWORD = process.env.LETTA_PASSWORD;
const PORT = process.env.PORT || 3000;

if (!BOT_TOKEN) throw new Error("BOT_TOKEN is required");
if (!LETTA_BASE_URL) throw new Error("LETTA_BASE_URL is required");
if (!LETTA_PASSWORD) throw new Error("LETTA_PASSWORD is required");

// Initialize Letta client
const lettaClient = new Letta({
  baseURL: LETTA_BASE_URL,
});

// Initialize Telegram bot
const bot = new Bot(BOT_TOKEN);

// Store user agent mappings (in production, use a database)
const userAgents = new Map<number, string>();

// Command: /start
bot.command("start", async (ctx) => {
  await ctx.reply(
    `🤖 Welcome to Letta AI Bot!\n\n` +
    `I'm powered by Letta agents that remember our conversations.\n\n` +
    `Commands:\n` +
    `/start - Show this message\n` +
    `/newagent - Create a new agent for yourself\n` +
    `/status - Check your agent status\n` +
    `/help - Show help\n\n` +
    `Just send me a message to chat!`
  );
});

// Command: /newagent
bot.command("newagent", async (ctx) => {
  try {
    await ctx.reply("🔨 Creating your personal Letta agent...");
    
    const userId = ctx.from?.id;
    if (!userId) {
      await ctx.reply("❌ Error: Could not identify user");
      return;
    }

    const userName = ctx.from?.first_name || "User";
    
    // Create agent
    const agent = await lettaClient.agents.create({
      name: `telegram-user-${userId}`,
      memory_blocks: [
        {
          label: "persona",
          value: "I am a helpful AI assistant on Telegram. I have persistent memory and can remember our conversations.",
        },
        {
          label: "human",
          value: `Telegram user: ${userName}\nUser ID: ${userId}`,
        },
      ],
      model: "openai/gpt-4o-mini",
      embedding: "openai/text-embedding-3-small",
    });

    userAgents.set(userId, agent.id);
    
    await ctx.reply(
      `✅ Agent created successfully!\n\n` +
      `Agent ID: ${agent.id}\n` +
      `Name: ${agent.name}\n\n` +
      `You can now chat with me and I'll remember our conversations!`
    );
  } catch (error: any) {
    console.error("Error creating agent:", error);
    await ctx.reply(
      `❌ Failed to create agent: ${error.message}\n\n` +
      `Please make sure the Letta server is configured with API keys.`
    );
  }
});

// Command: /status
bot.command("status", async (ctx) => {
  const userId = ctx.from?.id;
  if (!userId) {
    await ctx.reply("❌ Error: Could not identify user");
    return;
  }

  const agentId = userAgents.get(userId);
  if (!agentId) {
    await ctx.reply(
      "❌ You don't have an agent yet.\n\n" +
      "Use /newagent to create one!"
    );
    return;
  }

  try {
    const agent = await lettaClient.agents.retrieve(agentId);
    await ctx.reply(
      `✅ Agent Status\n\n` +
      `Agent ID: ${agent.id}\n` +
      `Name: ${agent.name}\n` +
      `Model: ${agent.model}\n` +
      `Created: ${agent.created_at}`
    );
  } catch (error: any) {
    await ctx.reply(`❌ Error retrieving agent: ${error.message}`);
  }
});

// Command: /help
bot.command("help", async (ctx) => {
  await ctx.reply(
    `📚 Letta AI Bot Help\n\n` +
    `This bot uses Letta agents with persistent memory.\n\n` +
    `Commands:\n` +
    `/start - Welcome message\n` +
    `/newagent - Create a new agent\n` +
    `/status - Check agent status\n` +
    `/help - This message\n\n` +
    `Just send any message to chat with your agent!`
  );
});

// Handle text messages
bot.on("message:text", async (ctx) => {
  const userId = ctx.from?.id;
  if (!userId) {
    await ctx.reply("❌ Error: Could not identify user");
    return;
  }

  const agentId = userAgents.get(userId);
  if (!agentId) {
    await ctx.reply(
      "❌ You don't have an agent yet.\n\n" +
      "Use /newagent to create one first!"
    );
    return;
  }

  try {
    // Show typing indicator
    await ctx.replyWithChatAction("typing");

    // Send message to Letta agent
    const response = await lettaClient.agents.messages.create(agentId, {
      messages: [{
        role: "user",
        content: ctx.message.text,
      }],
    });

    // Extract assistant message
    let assistantMessage = "";
    for (const msg of response.messages) {
      if (msg.message_type === "assistant_message") {
        assistantMessage = Array.isArray(msg.content)
          ? msg.content.map(c => c.text).join("")
          : msg.content || "";
        break;
      }
    }

    if (assistantMessage) {
      await ctx.reply(assistantMessage);
    } else {
      await ctx.reply("🤔 I received your message but didn't generate a response.");
    }
  } catch (error: any) {
    console.error("Error sending message:", error);
    await ctx.reply(`❌ Error: ${error.message}`);
  }
});

// Error handling
bot.catch((err) => {
  console.error("Bot error:", err);
});

// Create Express server for webhooks
const app = express();
app.use(express.json());

// Health check
app.get("/", (req, res) => {
  res.json({ 
    status: "ok", 
    message: "Telegram Letta Bot is running!",
    letta_url: LETTA_BASE_URL 
  });
});

// Webhook endpoint
app.post(`/webhook/${BOT_TOKEN}`, webhookCallback(bot, "express"));

// Start server
app.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`🔗 Letta URL: ${LETTA_BASE_URL}`);
  
  // Set webhook if URL is provided
  if (process.env.WEBHOOK_URL) {
    try {
      await bot.api.setWebhook(`${process.env.WEBHOOK_URL}/webhook/${BOT_TOKEN}`);
      console.log("✅ Webhook set successfully!");
    } catch (error) {
      console.error("❌ Failed to set webhook:", error);
    }
  } else {
    console.log("ℹ️  No WEBHOOK_URL set, skipping webhook setup");
  }
});

// Graceful shutdown
process.once("SIGINT", () => bot.stop());
process.once("SIGTERM", () => bot.stop());
