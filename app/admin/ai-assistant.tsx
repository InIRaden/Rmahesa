"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import type { CmsPatch } from "@/lib/gemini";
import type { PortfolioContent } from "@/src/content";

type ConversationSummary = {
  id: string;
  title: string;
  projectId: string | null;
  updatedAt: string;
  messageCount: number;
};

type MessageItem = {
  id: string;
  role: string;
  content: string;
  createdAt: string;
  cmsPatch?: CmsPatch | null;
  patchSummary?: string[];
  applied?: boolean;
};

const starterPrompts = [
  "Generate ulang copy Hero, About & SEO agar lebih profesional dan tajam",
  "Tambahkan 1 project baru (judul, role, deskripsi, stack, outcome) untuk portofolio saya",
  "Rapikan & perbarui daftar Skills agar lebih kuat untuk posisi Software Engineer",
  "Bantu pecah roadmap & arsitektur untuk proyek yang sedang saya kerjakan",
];

export default function AiAssistant({
  projects,
  onApplyPatch,
}: {
  projects: PortfolioContent["projects"];
  onApplyPatch: (patch: CmsPatch) => Promise<boolean>;
}) {
  const [configured, setConfigured] = useState(true);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string>("");
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [input, setInput] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void loadConversations();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function loadConversations() {
    setLoadingList(true);
    try {
      const res = await fetch("/api/admin/ai/conversations");
      const data = (await res.json()) as {
        configured?: boolean;
        conversations?: ConversationSummary[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Gagal memuat riwayat chat.");
      setConfigured(data.configured !== false);
      setConversations(data.conversations ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memuat riwayat chat.");
    } finally {
      setLoadingList(false);
    }
  }

  async function openConversation(id: string) {
    setActiveId(id);
    setError("");
    setLoadingThread(true);
    try {
      const res = await fetch(`/api/admin/ai/conversations/${encodeURIComponent(id)}`);
      const data = (await res.json()) as {
        conversation?: { id: string; projectId: string | null; messages: MessageItem[] };
        error?: string;
      };
      if (!res.ok || !data.conversation) throw new Error(data.error || "Gagal membuka percakapan.");
      setProjectId(data.conversation.projectId ?? "");
      setMessages(data.conversation.messages);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal membuka percakapan.");
    } finally {
      setLoadingThread(false);
    }
  }

  function startNewChat() {
    setActiveId(null);
    setMessages([]);
    setError("");
  }

  async function deleteConversation(id: string) {
    if (!window.confirm("Hapus riwayat percakapan ini dari database?")) return;
    try {
      await fetch(`/api/admin/ai/conversations/${encodeURIComponent(id)}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((item) => item.id !== id));
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
    } catch {
      setError("Gagal menghapus percakapan.");
    }
  }

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setError("");
    setSending(true);
    if (!textOverride) setInput("");

    const optimisticUser: MessageItem = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await fetch("/api/admin/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeId,
          projectId: projectId || null,
          message: text,
        }),
      });
      const data = (await res.json()) as {
        conversationId?: string;
        title?: string;
        projectId?: string | null;
        userMessage?: MessageItem;
        assistantMessage?: MessageItem;
        cmsPatch?: CmsPatch | null;
        patchSummary?: string[];
        error?: string;
      };
      if (!res.ok || !data.assistantMessage || !data.conversationId) {
        throw new Error(data.error || "Gagal mendapatkan jawaban dari Gemini.");
      }

      const enrichedAssistant: MessageItem = {
        ...data.assistantMessage,
        cmsPatch: data.cmsPatch ?? null,
        patchSummary: data.patchSummary ?? [],
        applied: false,
      };

      setActiveId(data.conversationId);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        data.userMessage ?? optimisticUser,
        enrichedAssistant,
      ]);

      setConversations((prev) => {
        const rest = prev.filter((c) => c.id !== data.conversationId);
        const existing = prev.find((c) => c.id === data.conversationId);
        return [
          {
            id: data.conversationId!,
            title: data.title ?? existing?.title ?? text.slice(0, 50),
            projectId: data.projectId ?? (projectId || null),
            updatedAt: new Date().toISOString(),
            messageCount: (existing?.messageCount ?? 0) + 2,
          },
          ...rest,
        ];
      });
    } catch (caught) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setError(caught instanceof Error ? caught.message : "Gagal menghubungi AI.");
    } finally {
      setSending(false);
    }
  }

  async function handleApply(messageId: string, patch: CmsPatch) {
    setError("");
    const ok = await onApplyPatch(patch);
    if (ok) {
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, applied: true } : m)));
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }

  const activeProject = projects.find((p) => p.id === projectId);

  return (
    <div className="cms-ai-wrap">
      {!configured && (
        <div className="cms-toast is-error" role="status">
          <span>
            <strong>GEMINI_API_KEY belum diisi di .env.</strong> Dapatkan API key gratis di{" "}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
              Google AI Studio
            </a>
            , tempelkan ke <code>.env</code>, lalu restart server agar AI aktif.
          </span>
        </div>
      )}

      {error && (
        <div className="cms-toast is-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}

      <div className="cms-ai-layout">
        <aside className="cms-card cms-ai-sidebar">
          <button type="button" className="cms-primary-button cms-ai-new-btn" onClick={startNewChat}>
            ＋ New chat
          </button>

          <label className="cms-field" style={{ marginTop: 14 }}>
            <span>Focus project context</span>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">General (all portfolio context)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.number} · {p.title}
                </option>
              ))}
            </select>
          </label>

          <div className="cms-ai-thread-label">SAVED CHATS ({conversations.length})</div>
          <div className="cms-ai-thread-list">
            {loadingList ? (
              <div className="cms-ai-muted">Loading history…</div>
            ) : conversations.length === 0 ? (
              <div className="cms-ai-muted">Belum ada riwayat chat. Mulai pertanyaan pertamamu di sebelah kanan.</div>
            ) : (
              conversations.map((conv) => {
                const proj = conv.projectId ? projects.find((p) => p.id === conv.projectId) : null;
                return (
                  <div key={conv.id} className={`cms-ai-thread-item ${activeId === conv.id ? "is-active" : ""}`}>
                    <button type="button" className="cms-ai-thread-open" onClick={() => void openConversation(conv.id)}>
                      <strong>{conv.title}</strong>
                      <small>{proj ? proj.title : "General"} · {conv.messageCount} msgs</small>
                    </button>
                    <button
                      type="button"
                      className="cms-ai-thread-del"
                      onClick={() => void deleteConversation(conv.id)}
                      title="Delete chat"
                      aria-label={`Delete ${conv.title}`}
                    >
                      ×
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        <section className="cms-card cms-ai-main">
          <div className="cms-ai-header">
            <div>
              <span className="cms-eyebrow">PRIVATE PROJECT CO-PILOT · GEMINI</span>
              <h2>{activeProject ? `Focus: ${activeProject.title}` : "Mahesa AI Assistant"}</h2>
            </div>
            {activeProject && <span className="cms-ai-context-pill">{activeProject.stack.slice(0, 3).join(" · ")}</span>}
          </div>

          <div className="cms-ai-messages">
            {loadingThread ? (
              <div className="cms-ai-empty">Memuat percakapan…</div>
            ) : messages.length === 0 ? (
              <div className="cms-ai-empty">
                <h3>Ada proyek yang sedang dikerjakan?</h3>
                <p>
                  Tanyakan soal arsitektur, debugging, pemecahan task, atau copywriting proyek. Riwayat chat otomatis tersimpan di Neon PostgreSQL.
                </p>
                <div className="cms-ai-starters">
                  {starterPrompts.map((prompt) => (
                    <button key={prompt} type="button" onClick={() => void sendMessage(prompt)} disabled={sending}>
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className={`cms-ai-bubble ${msg.role === "user" ? "is-user" : "is-assistant"}`}>
                  <span className="cms-ai-bubble-role">{msg.role === "user" ? "You" : "Mahesa AI Agent"}</span>
                  <div className="cms-ai-bubble-text">{msg.content}</div>
                  {msg.cmsPatch && msg.patchSummary && msg.patchSummary.length > 0 && (
                    <div className="cms-ai-patch-card">
                      <div className="cms-ai-patch-info">
                        <strong>CMS Update Ready</strong>
                        <span>{msg.patchSummary.join(" · ")}</span>
                      </div>
                      <button
                        type="button"
                        className="cms-primary-button"
                        disabled={msg.applied}
                        onClick={() => void handleApply(msg.id, msg.cmsPatch!)}
                      >
                        {msg.applied ? "Applied & Saved ✓" : "Apply to CMS Draft ✓"}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
            {sending && (
              <div className="cms-ai-bubble is-assistant">
                <span className="cms-ai-bubble-role">Mahesa AI</span>
                <div className="cms-ai-bubble-text">Sedang berpikir…</div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form className="cms-ai-composer" onSubmit={handleSubmit}>
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Tulis pertanyaan tentang proyek, kode, arsitektur, atau ide… (Enter untuk kirim)"
              disabled={sending}
            />
            <button type="submit" className="cms-primary-button" disabled={sending || !input.trim()}>
              {sending ? "Sending…" : "Send →"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
