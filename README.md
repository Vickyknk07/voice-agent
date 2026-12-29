# 🎙️ Voice Agent — an AI assistant built entirely on Cloudflare

A hands-free, voice-driven AI assistant. Press a button, speak and it answers out loud,
powered end-to-end by Cloudflare. You talk; it transcribes your speech, thinks with a large
language model, speaks its reply back and remembers the conversation.

---

## What it does

1. You press **Tap to talk** and speak into your microphone.
2. Your speech is transcribed in real time (with automatic end-of-turn detection, so you
   don't have to signal when you're done).
3. **Llama 3.3** reads your words plus the conversation so far and generates a reply.
4. The reply is spoken back to you as audio and also shown on screen.
5. The whole conversation is remembered, so you can refer back to earlier turns
   ("what did I just ask?") and it stays consistent across reconnects.

There's also a text box for typing instead of speaking, handy for quick testing.

---

## How the four required components map

| Required component | How this app provides it |
|---|---|
| **LLM** | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` on Workers AI, called via the AI SDK and streamed. |
| **Coordination / workflow** | A single `VoiceAgent` **Durable Object** (Cloudflare Agents SDK `withVoice` mixin) orchestrates each turn: speech-to-text → LLM → text-to-speech, over one WebSocket. |
| **User input** | **Voice** — browser microphone → Flux speech-to-text on Workers AI. (Plus a text fallback.) |
| **Memory / state** | The agent stores every turn in its own **SQLite** storage, one database per conversation. History is fed back into the model each turn. |

---

## Architecture

```
┌─ Browser (static page served by the Worker) ──────────────┐
│  "Tap to talk" → microphone → audio frames                 │
│  VoiceClient (agents/voice/client): reconnecting WebSocket │
└───────────────────────────┬───────────────────────────────┘
                            │  one WebSocket
                            ▼
┌─ VoiceAgent  (Durable Object, withVoice(Agent) mixin) ─────┐
│  1. WorkersAIFluxSTT      speech → text (turn detection)   │
│  2. onTurn(): Llama 3.3   text + history → streamed reply  │
│  3. WorkersAITTS          text → speech (Deepgram Aura-1)  │
│  • conversation history persisted in the agent's SQLite    │
└────────────────────────────────────────────────────────────┘
         all model calls run on Workers AI (Cloudflare GPUs)
```

This follows Cloudflare's documented voice-agent pattern:
<https://developers.cloudflare.com/agents/agent-class/communication-channels/voice/>

---

## Running it locally

### Prerequisites

- **Node.js** 22.19+, 24.11+ or 26+
- A **Cloudflare account** (free). The AI models run on Cloudflare's GPUs, so even local
  development needs to be signed in i.e. your code runs on your machine and only the model
  calls are sent to Cloudflare. This is Cloudflare's standard local-development model.

### Steps

```sh
# 1. Install dependencies
npm install

# 2. Sign in to Cloudflare (opens a browser once)
npx cf login

# 3. Start the local dev server
npm run dev
```

Then open the printed URL (default <http://localhost:5173/>), **allow microphone access**,
press **Tap to talk** and speak. Press again to end the call. The reply comes back as spoken audio.

> First response may take a few seconds (large model, cold start).