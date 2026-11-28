"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

type PublicMsg = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const quickQuestions = [
  "Proyek apa saja yang pernah dibuat Raden Mahesa?",
  "Bantu saya rancang ide website / aplikasi",
  "Apa tech stack terbaik untuk web modern?",
];

export default function PublicAiWidget({ brandName, logoSrc }: { brandName: string; logoSrc: string }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<PublicMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `Halo! Saya Mahesa AI. Kamu bisa tanya apa saja — mulai dari portofolio & proyek ${brandName}, sampai diskusi seputar web development, produk digital, atau ide proyekmu.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open, sending]);

  async function ask(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!textOverride) setInput("");

    const userMsg: PublicMsg = { id: `u-${Date.now()}`, role: "user", content: text };
    const nextHistory = messages.filter((m) => m.id !== "welcome").slice(-6).map(({ role, content }) => ({ role, content }));
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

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
      setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: "assistant", content: data.reply! }]);
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Maaf, terjadi kendala saat menghubungi AI.";
      setMessages((prev) => [...prev, { id: `e-${Date.now()}`, role: "assistant", content: msg }]);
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
                <small>Portfolio Assistant</small>
              </div>
            </div>
            <button type="button" className="public-ai-close" onClick={() => setOpen(false)} aria-label="Close AI chat">
              ×
            </button>
          </header>

          <div className="public-ai-messages">
            {messages.map((m) => (
              <div key={m.id} className={`public-ai-msg ${m.role === "user" ? "is-user" : "is-assistant"}`}>
                {m.content}
              </div>
            ))}
            {sending && <div className="public-ai-msg is-assistant">Mengetik…</div>}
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
