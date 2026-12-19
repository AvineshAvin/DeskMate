import { useEffect, useRef, useState } from "react";
import {
  FileText,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  VolumeX,
  X,
} from "lucide-react";
import { AgentXRay } from "./components/AgentXRay";
import { LeftSidebar } from "./components/LeftSidebar";
import { RichCards } from "./components/RichCards";
import { VoiceOrb } from "./components/VoiceOrb";
import {
  ChatMessage,
  EmployeeInfo,
  OrbState,
  PolicyDoc,
  RedactionTag,
  SourcePassage,
  TraceEvent,
} from "./types";

export function App() {
  const [signedInAs, setSignedInAs] = useState("HR Admin");
  const [employees, setEmployees] = useState<EmployeeInfo[]>([]);
  const [policies, setPolicies] = useState<PolicyDoc[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);

  const [traces, setTraces] = useState<TraceEvent[]>([]);
  const [latestRedactions, setLatestRedactions] = useState<RedactionTag[]>([]);

  const [orbState, setOrbState] = useState<OrbState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [activePassage, setActivePassage] = useState<SourcePassage | null>(null);
  const [activePolicy, setActivePolicy] = useState<PolicyDoc | null>(null);
  const [mobileTab, setMobileTab] = useState<"chat" | "controls" | "xray">("chat");

  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const spaceHeldRef = useRef(false);

  useEffect(() => {
    fetch("/api/employees")
      .then((r) => r.json())
      .then((d) => setEmployees(d.employees ?? []))
      .catch(() => {});
    fetch("/api/policies")
      .then((r) => r.json())
      .then((d) => setPolicies(d.documents ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActivePassage(null);
        setActivePolicy(null);
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  // Hold Spacebar to talk when text input is not focused
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const active = document.activeElement;
      if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT")) {
        return;
      }
      if (e.repeat || spaceHeldRef.current) return;
      e.preventDefault();
      spaceHeldRef.current = true;
      void startRecording();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !spaceHeldRef.current) return;
      e.preventDefault();
      spaceHeldRef.current = false;
      stopRecording();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  });

  function stopPlayback() {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      audioElRef.current = null;
    }
    if (orbState === "speaking") setOrbState("idle");
    setAudioLevel(0);
  }

  async function speakText(text: string) {
    try {
      setOrbState("speaking");
      const res = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error("TTS unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioElRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setOrbState("idle");
        setAudioLevel(0);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        setOrbState("idle");
        setVoiceError("Audio playback failed; response shown in text.");
      };
      setAudioLevel(0.55);
      await audio.play();
    } catch {
      setOrbState("idle");
      setAudioLevel(0);
      setVoiceError("TTS failed or offline; showing text response.");
    }
  }

  async function startRecording() {
    setVoiceError(null);
    stopPlayback();
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError("Microphone API unavailable in this browser. Use text input.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setAudioLevel(Math.min(1, avg / 90));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();

      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        analyserRef.current = null;
        await ctx.close();
        setAudioLevel(0);

        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size < 400) {
          setOrbState("idle");
          setVoiceError("No audio captured. Hold Space or click mic and speak clearly.");
          return;
        }
        await transcribeAndSend(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setOrbState("listening");
    } catch {
      setOrbState("idle");
      setVoiceError("Microphone permission denied. You can still type your question below.");
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  }

  async function transcribeAndSend(blob: Blob) {
    setOrbState("thinking");
    try {
      const form = new FormData();
      form.append("audio", blob, "voice.webm");
      const res = await fetch("/api/voice/transcribe", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok || !data.transcript?.trim()) {
        setOrbState("idle");
        setVoiceError(data.error || "Could not hear any speech. Please try again.");
        return;
      }
      await sendMessage(data.transcript, "voice");
    } catch {
      setOrbState("idle");
      setVoiceError("Voice transcription failed. Please type your message.");
    }
  }

  async function sendMessage(textToSend: string, channel: "text" | "voice" = "text") {
    const trimmed = textToSend.trim();
    if (!trimmed || isStreaming) return;

    setVoiceError(null);
    if (channel === "text") setInput("");
    const userMsgId = crypto.randomUUID();
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: trimmed, channel },
    ]);
    setIsStreaming(true);
    setOrbState("thinking");
    setTraces([]);
    setLatestRedactions([]);

    try {
      const resp = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          signed_in_as: signedInAs,
          channel,
        }),
      });
      if (!resp.body) throw new Error("No response stream");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const rawEvent of events) {
          const lines = rawEvent.split("\n");
          let evType = "message";
          let evData = "";
          for (const line of lines) {
            if (line.startsWith("event:")) evType = line.slice(6).trim();
            if (line.startsWith("data:")) evData += line.slice(5).trim();
          }
          if (!evData) continue;
          const parsed = JSON.parse(evData);

          if (evType === "trace") {
            setTraces((prev) => [...prev, parsed as TraceEvent]);
            if (parsed.redactions?.length) {
              setLatestRedactions(parsed.redactions);
            }
          } else if (evType === "final") {
            setMessages((prev) => [
              ...prev.map((m) =>
                m.id === userMsgId
                  ? { ...m, content: parsed.redacted_input || m.content, redactions: parsed.redactions }
                  : m
              ),
              {
                id: crypto.randomUUID(),
                role: "assistant",
                content: parsed.answer,
                blocked: parsed.blocked,
                sources: parsed.sources ?? [],
                cards: parsed.cards ?? [],
                channel,
              },
            ]);
            if (channel === "voice") {
              await speakText(parsed.answer);
            } else {
              setOrbState("idle");
            }
          } else if (evType === "error") {
            setMessages((prev) => [
              ...prev,
              {
                id: crypto.randomUUID(),
                role: "assistant",
                content: `Error: ${parsed.error}`,
                blocked: true,
              },
            ]);
            setOrbState("idle");
          }
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Unable to reach DeskMate API. Ensure services are running.",
          blocked: true,
        },
      ]);
      setOrbState("idle");
    } finally {
      setIsStreaming(false);
    }
  }

  return (
    <div className="mx-auto flex h-screen max-w-[1600px] flex-col p-3 sm:p-4">
      {/* Header */}
      <header className="mb-3 flex items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-violet-600 to-cyan-500 shadow-lg shadow-violet-900/40">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
              DeskMate <span className="font-normal text-slate-400">Mission Control</span>
            </h1>
            <p className="font-mono text-[10px] text-slate-500">
              LANGGRAPH • PGVECTOR RAG • MCP LEAST-PRIVILEGE • PRESIDIO PII
            </p>
          </div>
        </div>

        {/* Mobile View Switcher */}
        <div className="flex gap-1 rounded-xl border border-white/10 bg-slate-900/80 p-1 lg:hidden">
          {(["controls", "chat", "xray"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setMobileTab(tab)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${
                mobileTab === tab ? "bg-violet-600 text-white" : "text-slate-400"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </header>

      {/* 3-Column Mission Control Grid */}
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[280px_minmax(0,1fr)_320px]">
        <div className={`${mobileTab === "controls" ? "block" : "hidden"} min-h-0 lg:block`}>
          <LeftSidebar
            signedInAs={signedInAs}
            onIdentityChange={setSignedInAs}
            employees={employees}
            policies={policies}
            onSelectQuestion={(q) => {
              setMobileTab("chat");
              void sendMessage(q, "text");
            }}
            onSelectPolicy={(doc) => setActivePolicy(doc)}
          />
        </div>

        {/* Centre: Orb + Chat + Composer */}
        <main
          className={`${
            mobileTab === "chat" ? "flex" : "hidden"
          } glass-panel min-h-0 flex-col rounded-2xl p-4 lg:flex`}
        >
          <div className="border-b border-white/10 pb-2">
            <VoiceOrb
              state={orbState}
              audioLevel={audioLevel}
              onClick={() => {
                if (orbState === "listening") stopRecording();
                else if (orbState === "speaking") stopPlayback();
                else void startRecording();
              }}
            />
            {voiceError && (
              <p className="mt-1 text-center text-xs text-amber-300">{voiceError}</p>
            )}
          </div>

          {/* Chat Feed */}
          <div className="flex-1 space-y-4 overflow-y-auto py-4 pr-1">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <p className="bg-gradient-to-r from-violet-300 to-cyan-300 bg-clip-text text-lg font-semibold text-transparent">
                  Ask DeskMate anything HR or IT
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  Policy questions are cited with clickable passages. Employee lookups go through
                  least-privilege MCP tools. Hold <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">Space</kbd> or click the mic to talk.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-gradient-to-r from-violet-600/80 to-indigo-600/80 text-white"
                        : msg.blocked
                          ? "border border-rose-500/40 bg-rose-950/30 text-rose-100"
                          : "border border-white/10 bg-slate-900/75 text-slate-100"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {msg.sources.map((src, idx) => (
                          <button
                            key={`${src.citation}-${idx}`}
                            type="button"
                            onClick={() => setActivePassage(src)}
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] text-cyan-200 transition hover:bg-cyan-500/20"
                          >
                            <FileText className="h-3 w-3" />
                            {src.citation}
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.cards && msg.cards.length > 0 && <RichCards cards={msg.cards} />}
                  </div>
                </div>
              ))
            )}

            {isStreaming && (
              <div className="max-w-[70%] space-y-2 rounded-2xl border border-white/10 bg-slate-900/60 p-4">
                <div className="h-3 w-3/4 animate-pulse rounded bg-slate-700/70" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-slate-700/50" />
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input, "text");
            }}
            className="mt-2 flex items-center gap-2 border-t border-white/10 pt-3"
          >
            <button
              type="button"
              onClick={() => {
                if (orbState === "listening") stopRecording();
                else void startRecording();
              }}
              aria-label={orbState === "listening" ? "Stop recording" : "Start voice recording"}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                orbState === "listening"
                  ? "bg-rose-600 text-white shadow-lg shadow-rose-900/50"
                  : "border border-white/15 bg-slate-900/80 text-cyan-300 hover:border-cyan-400/50"
              }`}
            >
              {orbState === "listening" ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            {orbState === "speaking" && (
              <button
                type="button"
                onClick={stopPlayback}
                aria-label="Stop playback"
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
              >
                <VolumeX className="h-4 w-4" />
                Stop
              </button>
            )}

            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask DeskMate as ${signedInAs}...`}
              className="h-11 flex-1 rounded-xl border border-white/15 bg-slate-950/80 px-4 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />

            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              aria-label="Send message"
              className="flex h-11 items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 text-sm font-medium text-white transition hover:opacity-95 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </main>

        <div className={`${mobileTab === "xray" ? "block" : "hidden"} min-h-0 lg:block`}>
          <AgentXRay traces={traces} redactions={latestRedactions} isRunning={isStreaming} />
        </div>
      </div>

      {/* Citation Passage Modal */}
      {activePassage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePassage.citation}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setActivePassage(null)}
        >
          <div
            className="glass-panel max-w-lg rounded-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="font-mono text-xs font-semibold text-cyan-300">
                {activePassage.citation}
              </span>
              <button
                type="button"
                aria-label="Close citation modal"
                onClick={() => setActivePassage(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1.5 text-sm leading-relaxed text-slate-200">
              {activePassage.content.split("\n").map((line, i) => (
                <p key={i} className={line.trim().startsWith("-") ? "pl-3" : ""}>
                  {line.replace(/\*\*/g, "").replace(/`/g, "")}
                </p>
              ))}
            </div>
            <p className="mt-3 font-mono text-[11px] text-slate-400">
              Cosine similarity: {activePassage.similarity}
            </p>
          </div>
        </div>
      )}

      {/* Policy Document Modal */}
      {activePolicy && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePolicy.document}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setActivePolicy(null)}
        >
          <div
            className="glass-panel max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="text-base font-semibold text-white">{activePolicy.document}</h3>
              <button
                type="button"
                aria-label="Close policy modal"
                onClick={() => setActivePolicy(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4">
              {activePolicy.sections.map((s) => (
                <div key={s.section}>
                  <h4 className="font-mono text-xs font-semibold text-cyan-300">{s.section}</h4>
                  <div className="mt-1 space-y-1 text-sm text-slate-300">
                    {s.content.split("\n").map((line, i) => (
                      <p key={i} className={line.trim().startsWith("-") ? "pl-3" : ""}>
                        {line.replace(/\*\*/g, "").replace(/`/g, "")}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
