"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import AiMarkdown from "./ai-markdown";

type PublicMsg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
};

type PublicThread = {
  id: string;
  title: string;
  updatedAt: string;
  messages: PublicMsg[];
};

const STORAGE_KEY = "mahesa-public-ai-threads-v1";

const quickQuestions = [
  "Proyek apa saja yang pernah dibuat Raden Mahesa?",
  "Bantu saya rancang ide website / aplikasi",
  "Apa tech stack terbaik untuk web modern?",
];

function createWelcomeMessage(brandName: string): PublicMsg {
  return {
    id: "welcome",
    role: "assistant",
    content: `Halo! Saya Mahesa AI. Kamu bisa tanya apa saja — mulai dari portofolio & proyek ${brandName}, sampai diskusi seputar web development, produk digital, atau ide proyekmu.`,
    createdAt: new Date().toISOString(),
  };
}

function formatShortTime(iso: string): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    const sameDay =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();
    if (sameDay) {
      return date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    }
    return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

export default function PublicAiWidget({ brandName, logoSrc }: { brandName: string; logoSrc: string }) {
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [threads, setThreads] = useState<PublicThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<PublicMsg[]>(() => [createWelcomeMessage(brandName)]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  // Load saved chat history from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as PublicThread[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        setThreads(parsed);
        const latest = parsed[0];
        if (latest && Array.isArray(latest.messages) && latest.messages.length > 0) {
          setActiveThreadId(latest.id);
          setMessages(latest.messages);
        }
      }
    } catch {
      // Ignore malformed localStorage
    }
  }, []);

  // Persist threads to localStorage
  function persistThreads(nextThreads: PublicThread[]) {
    setThreads(nextThreads);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextThreads.slice(0, 25)));
    } catch {
      // Ignore quota errors
    }
  }

  useEffect(() => {
    if (open && !showHistory) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, sending, showHistory]);

  function startNewChat() {
    setActiveThreadId(null);
    setMessages([createWelcomeMessage(brandName)]);
    setShowHistory(false);
    setInput("");
  }

  function openThread(thread: PublicThread) {
    setActiveThreadId(thread.id);
    setMessages(thread.messages.length > 0 ? thread.messages : [createWelcomeMessage(brandName)]);
    setShowHistory(false);
  }

  function deleteThread(threadId: string) {
    const next = threads.filter((t) => t.id !== threadId);
    persistThreads(next);
    if (activeThreadId === threadId) {
      if (next.length > 0) {
        setActiveThreadId(next[0].id);
        setMessages(next[0].messages);
      } else {
        setActiveThreadId(null);
        setMessages([createWelcomeMessage(brandName)]);
      }
    }
  }

  async function ask(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!textOverride) setInput("");
    setShowHistory(false);

    const nowIso = new Date().toISOString();
    const userMsg: PublicMsg = { id: `u-${Date.now()}`, role: "user", content: text, createdAt: nowIso };
    const nextHistory = messages
      .filter((m) => m.id !== "welcome")
      .slice(-8)
      .map(({ role, content }) => ({ role, content }));

    const threadId = activeThreadId ?? `chat-${Date.now()}`;
    const optimisticMessages = [...messages, userMsg];
    setActiveThreadId(threadId);
    setMessages(optimisticMessages);
    setSending(true);

    const upsertThread = (updatedMessages: PublicMsg[]) => {
      const existing = threads.find((t) => t.id === threadId);
      const firstUserText = updatedMessages.find((m) => m.role === "user")?.content ?? text;
      const title = existing?.title || firstUserText.replace(/\s+/g, " ").slice(0, 48) + (firstUserText.length > 48 ? "…" : "");
      const updatedThread: PublicThread = {
        id: threadId,
        title,
        updatedAt: new Date().toISOString(),
        messages: updatedMessages,
      };
      const others = threads.filter((t) => t.id !== threadId);
      persistThreads([updatedThread, ...others]);
    };

    upsertThread(optimisticMessages);

    try {
      const res = await fetch("/api/ai/public", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history: nextHistory }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || "Asisten AI sedang tidak tersedia saat ini.");
      }
      const assistantMsg: PublicMsg = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: data.reply,
        createdAt: new Date().toISOString(),
      };
      const finalMessages = [...optimisticMessages, assistantMsg];
      setMessages(finalMessages);
      upsertThread(finalMessages);
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Maaf, terjadi kendala saat menghubungi AI.";
      const errMsg: PublicMsg = {
        id: `e-${Date.now()}`,
        role: "assistant",
        content: msg,
        createdAt: new Date().toISOString(),
      };
      const finalMessages = [...optimisticMessages, errMsg];
      setMessages(finalMessages);
      upsertThread(finalMessages);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask();
  }

  return (
    <div className="public-ai-root">
      {open && (
        <section className="public-ai-panel" role="dialog" aria-label={`Chat with ${brandName} AI`}>
          <header className="public-ai-header">
            <div className="public-ai-title">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoSrc} alt="" width={28} height={28} />
              <div>
                <strong>Mahesa AI</strong>
                <small>{showHistory ? `Riwayat Chat (${threads.length})` : "Portfolio Assistant"}</small>
              </div>
            </div>
            <div className="public-ai-header-actions">
              <button
                type="button"
                className={`public-ai-icon-btn ${showHistory ? "is-active" : ""}`}
                onClick={() => setShowHistory((v) => !v)}
                title="Riwayat chat"
                aria-label="Toggle chat history"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 8v4l2.5 2.5M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9M4.5 4.5V9H9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {threads.length > 0 && <span className="public-ai-count">{threads.length}</span>}
              </button>
              <button
                type="button"
                className="public-ai-icon-btn"
                onClick={startNewChat}
                title="Chat baru"
                aria-label="Start new chat"
              >
                ＋
              </button>
              <button type="button" className="public-ai-close" onClick={() => setOpen(false)} aria-label="Close AI chat">
                ×
              </button>
            </div>
          </header>

          {showHistory ? (
            <div className="public-ai-history">
              <div className="public-ai-history-head">
                <span>Riwayat Percakapan</span>
                <button type="button" className="public-ai-new-link" onClick={startNewChat}>
                  ＋ Chat baru
                </button>
              </div>
              {threads.length === 0 ? (
                <div className="public-ai-history-empty">
                  Belum ada riwayat chat tersimpan. Mulai percakapan untuk menyimpannya otomatis.
                </div>
              ) : (
                <div className="public-ai-history-list">
                  {threads.map((thread) => {
                    const msgCount = thread.messages.filter((m) => m.id !== "welcome").length;
                    return (
                      <div
                        key={thread.id}
                        className={`public-ai-history-item ${activeThreadId === thread.id ? "is-active" : ""}`}
                      >
                        <button type="button" className="public-ai-history-open" onClick={() => openThread(thread)}>
                          <strong>{thread.title}</strong>
                          <small>
                            {msgCount} pesan · {formatShortTime(thread.updatedAt)}
                          </small>
                        </button>
                        <button
                          type="button"
                          className="public-ai-history-del"
                          onClick={() => deleteThread(thread.id)}
                          aria-label={`Hapus ${thread.title}`}
                          title="Hapus chat"
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="public-ai-messages">
                {messages.map((m) => (
                  <div key={m.id} className={`public-ai-msg ${m.role === "user" ? "is-user" : "is-assistant"}`}>
                    {m.role === "assistant" ? <AiMarkdown content={m.content} /> : m.content}
                  </div>
                ))}
                {sending && <div className="public-ai-msg is-assistant public-ai-typing">Sedang mengetik…</div>}
                <div ref={endRef} />
              </div>

              {messages.length <= 1 && (
                <div className="public-ai-chips">
                  {quickQuestions.map((q) => (
                    <button key={q} type="button" onClick={() => void ask(q)} disabled={sending}>
                      {q}
                    </button>
                  ))}
                </div>
              )}

              <form className="public-ai-form" onSubmit={handleSubmit}>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Tanya soal proyek atau keahlian…"
                  maxLength={500}
                  disabled={sending}
                />
                <button type="submit" disabled={sending || !input.trim()} aria-label="Send message">
                  →
                </button>
              </form>
            </>
          )}
        </section>
      )}

      <button
        type="button"
        className="public-ai-fab"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Open Mahesa AI Assistant"
      >
        <span className="public-ai-fab-dot" aria-hidden="true">✦</span>
        <span>{open ? "Close AI" : "Ask Mahesa AI"}</span>
      </button>
    </div>
  );
}
