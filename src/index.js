import { routeAgentRequest } from "agents";

export { VoiceAgent } from "./agent.js";

export default {
	/**
	 * @param {Request} request
	 * @param {Env} env
	 * @returns {Promise<Response>}
	 */
	async fetch(request, env) {
		// Route /agents/:binding/:name (HTTP + WebSocket) to the VoiceAgent DO.
		// The browser's VoiceClient connects here.
		const routed = await routeAgentRequest(request, env);
		if (routed) {
			return routed;
		}

		// Everything else is served by the static assets (the frontend).
		return env.ASSETS.fetch(request);
	},
};
