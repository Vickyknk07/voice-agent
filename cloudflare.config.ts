import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/index.js" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "voice-agent",
		compatibilityDate: "2026-12-17",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint,
		observability: {
			enabled: true,
			logs: { enabled: true },
			traces: { enabled: true, headSamplingRate: 0.05 },
			issues: { enabled: true },
		},
		assets: {
			// Serve index.html for unmatched routes.
			notFoundHandling: "single-page-application",
		},
		env: {
			// Workers AI binding → env.AI (STT, LLM, TTS all run through this).
			AI: bindings.ai({ dev: { remote: true } }),
			// Static frontend served via env.ASSETS.fetch().
			ASSETS: bindings.assets(),
			// The VoiceAgent Durable Object (the agent instance per conversation).
			VoiceAgent: bindings.durableObject({
				worker: "voice-agent",
				exportName: "VoiceAgent",
			}),
		},
		exports: {
			// Declare the Agent class lifecycle with SQLite storage (the memory).
			VoiceAgent: exports.durableObject({ storage: "sqlite" }),
		},
	},
});
