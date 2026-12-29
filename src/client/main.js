import { VoiceClient } from "agents/voice/client";

// One VoiceClient, bound to the "VoiceAgent" DO class. The `name` is the
// conversation/session id — same name reconnects to the same memory.
const SESSION = localStorage.getItem("voice-session") ?? crypto.randomUUID();
localStorage.setItem("voice-session", SESSION);

const client = new VoiceClient({
	agent: "voice-agent", // binding name, matches the DO
	name: SESSION,
});

const callBtn = document.getElementById("call");
const orbLabel = document.getElementById("orb-label");
const statusEl = document.getElementById("status");
const transcriptEl = document.getElementById("transcript");
const textForm = document.getElementById("text-form");
const textInput = document.getElementById("text-input");

let inCall = false;

const STATUS_LABEL = {
	idle: "idle",
	listening: "listening…",
	thinking: "thinking…",
	speaking: "speaking…",
};

function renderTranscript(messages) {
	transcriptEl.replaceChildren(
		...messages.map((m) => {
			const row = document.createElement("div");
			row.className = `msg ${m.role}`;
			row.textContent = m.text;
			return row;
		}),
	);
	transcriptEl.scrollTop = transcriptEl.scrollHeight;
}

client.addEventListener("statuschange", (status) => {
	statusEl.textContent = STATUS_LABEL[status] ?? String(status);
	callBtn.dataset.state = String(status);
});

client.addEventListener("transcriptchange", renderTranscript);

client.addEventListener("interimtranscript", (interim) => {
	statusEl.textContent = interim ? `“${interim}”` : STATUS_LABEL.listening;
});

client.addEventListener("audiolevelchange", (level) => {
	// Pulse the orb with the mic level while listening.
	callBtn.style.setProperty("--level", String(Math.min(1, level * 4)));
});

client.addEventListener("error", (err) => {
	if (err) {
		statusEl.textContent = `error: ${err}`;
	}
});

// The client is not connected until connect() opens the WebSocket. Gate the
// Tap-to-talk button on that so a tap can't race ahead of the connection.
callBtn.disabled = true;
client.addEventListener("connectionchange", (connected) => {
	callBtn.disabled = !connected;
	if (!connected) {
		statusEl.textContent = "connecting…";
	} else if (!inCall) {
		statusEl.textContent = "ready";
	}
});

async function toggleCall() {
	if (inCall) {
		client.endCall();
		inCall = false;
		orbLabel.textContent = "Tap to talk";
		callBtn.classList.remove("active");
		return;
	}
	try {
		await client.startCall(); // prompts for mic, opens the WS, starts STT
		inCall = true;
		orbLabel.textContent = "End call";
		callBtn.classList.add("active");
	} catch (error) {
		statusEl.textContent = `mic error: ${error?.message ?? String(error)}`;
	}
}

callBtn.addEventListener("click", () => {
	void toggleCall();
});

// Text-only path: works without a mic and skips STT. The agent
// still answers via onTurn; TTS plays only if a call is active.
textForm.addEventListener("submit", (event) => {
	event.preventDefault();
	const text = textInput.value.trim();
	if (!text) {
		return;
	}
	client.sendText(text);
	textInput.value = "";
});

// Open the WebSocket to the agent. startCall() can only run once this
// completes (connectionchange → connected), which enables the button.
statusEl.textContent = "connecting…";
client.connect();
