import { Agent } from "agents";
import { withVoice, WorkersAIFluxSTT, WorkersAITTS } from "agents/voice";
import { createAI } from "agents/models/ai-sdk";
import { streamText } from "ai";

const VoiceAgentBase = withVoice(Agent, {
	// Keep the last 20 turns in the LLM context window; prune SQLite beyond 1000.
	historyLimit: 20,
	maxMessageCount: 1000,
	audioFormat: "mp3",
});

const LLM_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const SYSTEM_PROMPT = `You are a friendly, concise voice assistant.
You are speaking out loud, so keep replies short, natural and easy to listen to —
usually one to three sentences. Avoid markdown, bullet lists, code blocks and URLs,
since they cannot be spoken. If asked who or what you are, say you are a voice agent
built on Cloudflare Workers AI with Llama 3.3. Remember what the user told you earlier
in the conversation and refer back to it when relevant.`;

/**
 * VoiceAgent: a Durable Object that runs the full voice loop.
 *
 *   mic audio ──▶ WorkersAIFluxSTT (speech-to-text, with end-of-turn detection)
 *            ──▶ onTurn(): Llama 3.3 via the AI SDK, with conversation history
 *            ──▶ WorkersAITTS (Deepgram Aura) ──▶ spoken reply back to the browser
 *
 * The `withVoice` mixin owns the pipeline, WebSocket transport and persistence:
 * it stores each turn in the agent's own SQLite (per-instance = per-conversation),
 * so "memory" is automatic and survives reconnects.
 */
export class VoiceAgent extends VoiceAgentBase {
	// Speech-to-text: Flux is conversational with built-in turn detection.
	transcriber = new WorkersAIFluxSTT(this.env.AI);

	// Text-to-speech: Deepgram Aura on Workers AI.
	tts = new WorkersAITTS(this.env.AI);

	// AI SDK provider backed by the Workers AI binding.
	ai = createAI({ binding: this.env.AI });

	/**
	 * Called once per completed user utterance. `context.messages` is the prior
	 * conversation history (the memory); we prepend the system prompt, ask Llama
	 * and return a text stream. Streaming lets the voice mixin's sentence chunker
	 * start speaking the first sentence while the model is still writing.
	 * The mixin persists both turns to SQLite for us.
	 *
	 * @param {string} transcript - what the user just said
	 * @param {{ messages: Array<{ role: string, content: string }>, signal: AbortSignal }} context
	 * @returns {ReadableStream<string>} streamed reply text (a TextSource)
	 */
	async onTurn(transcript, context) {
		const result = streamText({
			model: this.ai(LLM_MODEL),
			system: SYSTEM_PROMPT,
			messages: [
				...context.messages.map((m) => ({
					role: m.role,
					content: m.content,
				})),
				{ role: "user", content: transcript },
			],
			abortSignal: context.signal,
		});

		return result.textStream;
	}
}
