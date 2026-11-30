"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { DragEvent, FormEvent, KeyboardEvent } from "react";
import AiMarkdown from "@/app/ai-markdown";
import {
  downloadAtsCvWord,
  downloadGeneratedFile,
  openAtsCvPrintPdf,
  type AtsCvData,
  type DownloadableFileData,
} from "@/lib/cv-export";
import type { AiModelOption, CmsPatch } from "@/lib/gemini";
import type { PortfolioContent } from "@/src/content";

const MODEL_STORAGE_KEY = "mahesa-admin-ai-model-v2";
const FALLBACK_MODELS: AiModelOption[] = [
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash · Cepat & Stabil (Recommended)", tier: "flash" },
  { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite · Ringan & Hemat Kuota", tier: "lite" },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro · Reasoning & Coding (Billing)", tier: "pro" },
];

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
  usedModel?: string;
  cmsPatch?: CmsPatch | null;
  patchSummary?: string[];
  atsCv?: AtsCvData | null;
  downloadFile?: DownloadableFileData | null;
  applied?: boolean;
  cvSaved?: boolean;
};

const ATS_CV_PROMPT =
  "Buatkan CV ATS profesional yang sangat jelas, tajam, terstruktur (metode STAR), dan siap dikirim ke HRD/perusahaan sesuai seluruh data portofolio saya (profil, pengalaman, proyek, ventures, skills, pendidikan, dan sertifikat) agar HRD langsung memahami kompetensi saya tanpa perlu bertanya ulang. Sertakan dalam format siap unduh PDF & Word.";

const starterPrompts = [
  "Buat CV ATS profesional siap kirim HRD (PDF & Word) sesuai data portofolio saya",
  "Generate ulang copy Hero, About & SEO agar lebih profesional dan tajam",
  "Tambahkan 1 project baru (judul, role, deskripsi, stack, outcome) untuk portofolio saya",
  "Export daftar seluruh proyek & skills saya ke file Excel (CSV) siap unduh",
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatChatDate(iso: string): string {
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

export default function AiAssistant({
  projects,
  onApplyPatch,
}: {
  projects: PortfolioContent["projects"];
  onApplyPatch: (patch: CmsPatch) => Promise<boolean>;
}) {
  const fileInputId = useId();
  const [configured, setConfigured] = useState(true);
  const [models, setModels] = useState<AiModelOption[]>(FALLBACK_MODELS);
  const [selectedModel, setSelectedModel] = useState<string>(FALLBACK_MODELS[0].id);
  const [enableWebTools, setEnableWebTools] = useState<boolean>(true);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string>("");
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [input, setInput] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(MODEL_STORAGE_KEY);
    if (saved) setSelectedModel(saved);
    void loadConversations();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => {
      const proj = conv.projectId ? projects.find((p) => p.id === conv.projectId) : null;
      return conv.title.toLowerCase().includes(q) || (proj?.title.toLowerCase().includes(q) ?? false);
    });
  }, [conversations, projects, searchQuery]);

  async function loadConversations() {
    setLoadingList(true);
    try {
      const res = await fetch("/api/admin/ai/conversations");
      const data = (await res.json()) as {
        configured?: boolean;
        models?: AiModelOption[];
        conversations?: ConversationSummary[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Gagal memuat riwayat chat.");
      setConfigured(data.configured !== false);
      if (Array.isArray(data.models) && data.models.length > 0) {
        setModels(data.models);
        setSelectedModel((current) => {
          if (data.models!.some((m) => m.id === current)) return current;
          return data.models![0].id;
        });
      }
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
    setAttachedFiles([]);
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

  function addFiles(incoming: FileList | File[]) {
    setError("");
    const next = [...attachedFiles];
    for (const file of Array.from(incoming)) {
      if (next.length >= 3) {
        setError("Maksimal 3 file lampiran per pesan.");
        break;
      }
      if (file.size > 8 * 1024 * 1024) {
        setError(`File "${file.name}" terlalu besar (maksimal 8 MB).`);
        continue;
      }
      if (!next.some((f) => f.name === file.name && f.size === file.size)) {
        next.push(file);
      }
    }
    setAttachedFiles(next);
  }

  function removeFile(index: number) {
    setAttachedFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (!dragActive) setDragActive(true);
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDragActive(false);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragActive(false);
    if (event.dataTransfer.files?.length) {
      addFiles(event.dataTransfer.files);
    }
  }

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    const filesToSend = textOverride ? [] : attachedFiles;
    if ((!text && filesToSend.length === 0) || sending) return;

    setError("");
    setSending(true);
    if (!textOverride) {
      setInput("");
      setAttachedFiles([]);
    }

    const optimisticContent =
      filesToSend.length > 0
        ? `${text ? `${text}\n\n` : ""}[Lampiran: ${filesToSend.map((f) => f.name).join(", ")}]`
        : text;

    const optimisticUser: MessageItem = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: optimisticContent,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      let res: Response;
      if (filesToSend.length > 0) {
        const body = new FormData();
        if (activeId) body.append("conversationId", activeId);
        if (projectId) body.append("projectId", projectId);
        if (selectedModel) body.append("model", selectedModel);
        body.append("enableWebTools", String(enableWebTools));
        body.append("message", text);
        for (const file of filesToSend) {
          body.append("files", file);
        }
        res = await fetch("/api/admin/ai/chat", { method: "POST", body });
      } else {
        res = await fetch("/api/admin/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: activeId,
            projectId: projectId || null,
            model: selectedModel || null,
            enableWebTools,
            message: text,
          }),
        });
      }

      const data = (await res.json()) as {
        conversationId?: string;
        title?: string;
        projectId?: string | null;
        usedModel?: string;
        userMessage?: MessageItem;
        assistantMessage?: MessageItem;
        cmsPatch?: CmsPatch | null;
        patchSummary?: string[];
        atsCv?: AtsCvData | null;
        downloadFile?: DownloadableFileData | null;
        error?: string;
      };
      if (!res.ok || !data.assistantMessage || !data.conversationId) {
        throw new Error(data.error || "Gagal mendapatkan jawaban dari Gemini.");
      }

      const enrichedAssistant: MessageItem = {
        ...data.assistantMessage,
        usedModel: data.usedModel,
        cmsPatch: data.cmsPatch ?? null,
        patchSummary: data.patchSummary ?? [],
        atsCv: data.atsCv ?? null,
        downloadFile: data.downloadFile ?? null,
        applied: false,
        cvSaved: false,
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
            title: data.title ?? existing?.title ?? (text || filesToSend[0]?.name || "Chat baru").slice(0, 50),
            projectId: data.projectId ?? (projectId || null),
            updatedAt: new Date().toISOString(),
            messageCount: (existing?.messageCount ?? 0) + 2,
          },
          ...rest,
        ];
      });
    } catch (caught) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      if (!textOverride && filesToSend.length > 0) {
        setAttachedFiles(filesToSend);
      }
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

  async function handleSaveAtsCv(messageId: string, atsCv: AtsCvData) {
    setError("");
    const ok = await onApplyPatch({ atsCv });
    if (ok) {
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, cvSaved: true } : m)));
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

          <label className="cms-field" style={{ marginTop: 12 }}>
            <span>AI Model</span>
            <select
              value={selectedModel}
              onChange={(e) => {
                setSelectedModel(e.target.value);
                window.localStorage.setItem(MODEL_STORAGE_KEY, e.target.value);
              }}
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          <label className="cms-ai-web-toggle">
            <input
              type="checkbox"
              checked={enableWebTools}
              onChange={(e) => setEnableWebTools(e.target.checked)}
            />
            <span>Akses Link &amp; Web Search</span>
          </label>

          <label className="cms-field" style={{ marginTop: 10 }}>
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

          <div className="cms-ai-thread-label">RIWAYAT CHAT ({conversations.length})</div>
          {conversations.length > 3 && (
            <input
              type="search"
              className="cms-ai-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari riwayat chat…"
              aria-label="Cari riwayat chat"
            />
          )}
          <div className="cms-ai-thread-list">
            {loadingList ? (
              <div className="cms-ai-muted">Memuat riwayat…</div>
            ) : filteredConversations.length === 0 ? (
              <div className="cms-ai-muted">
                {searchQuery ? "Tidak ada riwayat chat yang cocok." : "Belum ada riwayat chat. Mulai pertanyaan pertamamu di sebelah kanan."}
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const proj = conv.projectId ? projects.find((p) => p.id === conv.projectId) : null;
                return (
                  <div key={conv.id} className={`cms-ai-thread-item ${activeId === conv.id ? "is-active" : ""}`}>
                    <button type="button" className="cms-ai-thread-open" onClick={() => void openConversation(conv.id)}>
                      <strong>{conv.title}</strong>
                      <small>
                        {proj ? proj.title : "General"} · {conv.messageCount} pesan · {formatChatDate(conv.updatedAt)}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="cms-ai-thread-del"
                      onClick={() => void deleteConversation(conv.id)}
                      title="Hapus chat"
                      aria-label={`Hapus ${conv.title}`}
                    >
                      ×
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        <section
          className={`cms-card cms-ai-main ${dragActive ? "is-drag-active" : ""}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="cms-ai-header">
            <div>
              <span className="cms-eyebrow">PRIVATE PROJECT CO-PILOT · GEMINI</span>
              <h2>{activeProject ? `Focus: ${activeProject.title}` : "Mahesa AI Assistant"}</h2>
            </div>
            <div className="cms-ai-header-badges">
              <button
                type="button"
                className="cms-outline-button cms-ai-cv-trigger"
                disabled={sending}
                onClick={() => void sendMessage(ATS_CV_PROMPT)}
              >
                ✦ Buat CV ATS
              </button>
              <a href="/cv" target="_blank" rel="noreferrer" className="cms-outline-button cms-ai-cv-trigger">
                Lihat / Unduh CV ↗
              </a>
              <span className="cms-ai-context-pill">{selectedModel}</span>
              {enableWebTools && <span className="cms-ai-web-pill">Web &amp; Link ON</span>}
            </div>
          </div>

          <div className="cms-ai-messages">
            {loadingThread ? (
              <div className="cms-ai-empty">Memuat percakapan…</div>
            ) : messages.length === 0 ? (
              <div className="cms-ai-empty">
                <h3>Ada proyek atau file yang ingin dibahas?</h3>
                <p>
                  Tanyakan soal arsitektur, debugging, copywriting CMS, atau upload gambar, PDF, maupun file kode untuk langsung dianalisis. Semua riwayat tersimpan otomatis.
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
                  <span className="cms-ai-bubble-role">
                    {msg.role === "user" ? "You" : `Mahesa AI Agent${msg.usedModel ? ` · ${msg.usedModel}` : ""}`}
                  </span>
                  <div className="cms-ai-bubble-text">
                    {msg.role === "assistant" ? <AiMarkdown content={msg.content} /> : msg.content}
                  </div>
                  {msg.atsCv && (
                    <div className="cms-ai-export-card">
                      <div className="cms-ai-patch-info">
                        <strong>CV ATS Profesional Siap Diunduh</strong>
                        <span>
                          {msg.atsCv.fullName} · {msg.atsCv.experience.length} Experience · {msg.atsCv.projects.length} Projects ·{" "}
                          {msg.atsCv.skills.length} Skill Groups
                        </span>
                      </div>
                      <div className="cms-ai-export-actions">
                        <button
                          type="button"
                          className="cms-primary-button cms-export-btn"
                          onClick={() => openAtsCvPrintPdf(msg.atsCv!)}
                        >
                          Download PDF (ATS)
                        </button>
                        <button
                          type="button"
                          className="cms-outline-button cms-export-btn"
                          onClick={() => downloadAtsCvWord(msg.atsCv!)}
                        >
                          Download Word (.doc)
                        </button>
                        <button
                          type="button"
                          className="cms-outline-button cms-export-btn"
                          disabled={msg.cvSaved}
                          onClick={() => void handleSaveAtsCv(msg.id, msg.atsCv!)}
                        >
                          {msg.cvSaved ? "Tersimpan di Web ✓" : "Pasang ke Tombol CV Web"}
                        </button>
                      </div>
                    </div>
                  )}
                  {msg.downloadFile && (
                    <div className="cms-ai-export-card">
                      <div className="cms-ai-patch-info">
                        <strong>{msg.downloadFile.title}</strong>
                        <span>
                          Format: {msg.downloadFile.format.toUpperCase()} · {msg.downloadFile.filename}
                        </span>
                      </div>
                      <div className="cms-ai-export-actions">
                        <button
                          type="button"
                          className="cms-primary-button cms-export-btn"
                          onClick={() => downloadGeneratedFile(msg.downloadFile!)}
                        >
                          Download .{msg.downloadFile.format}
                        </button>
                      </div>
                    </div>
                  )}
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
                <span className="cms-ai-bubble-role">Mahesa AI Agent</span>
                <div className="cms-ai-bubble-text">Sedang berpikir…</div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form className="cms-ai-composer-wrap" onSubmit={handleSubmit}>
            {attachedFiles.length > 0 && (
              <div className="cms-ai-attachments">
                {attachedFiles.map((file, idx) => (
                  <span key={`${file.name}-${file.size}`} className="cms-ai-attachment-chip">
                    <span className="cms-ai-attachment-name">{file.name}</span>
                    <small>{formatBytes(file.size)}</small>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      aria-label={`Hapus lampiran ${file.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="cms-ai-composer">
              <label
                htmlFor={fileInputId}
                className="cms-ai-attach-btn"
                title="Upload gambar, PDF, atau file teks/kode (maks 3 file, 8 MB)"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </label>
              <input
                id={fileInputId}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.txt,.md,.csv,.json,.ts,.tsx,.js,.jsx,.html,.css,.sql,.xml,.yaml,.yml,.py,.go,.php,.java"
                style={{ display: "none" }}
                disabled={sending}
                onChange={(event) => {
                  if (event.target.files?.length) addFiles(event.target.files);
                  event.target.value = "";
                }}
              />
              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Tulis pertanyaan atau lampirkan file (gambar/PDF/kode)… (Enter untuk kirim)"
                disabled={sending}
              />
              <button
                type="submit"
                className="cms-primary-button"
                disabled={sending || (!input.trim() && attachedFiles.length === 0)}
              >
                {sending ? "Sending…" : "Send →"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
